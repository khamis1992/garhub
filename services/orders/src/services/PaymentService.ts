import { PaymentModel, Payment, CreatePaymentRequest, RefundRequest } from '../models/Payment';
import { PAYMENT_GATEWAYS, getPaymentMethod } from '../config/payment-gateways';
import { PCI_COMPLIANCE_CONFIG, FRAUD_RULES } from '../config/pci-compliance';
import { NotificationService } from './NotificationService';
import { logger } from '../config/logger';
import { EventEmitter } from 'events';
import crypto from 'crypto';

export interface PaymentProcessingOptions {
  require3DSecure?: boolean;
  fraudDetection?: boolean;
  sendNotifications?: boolean;
}

export class PaymentService extends EventEmitter {
  constructor(
    private paymentModel: PaymentModel,
    private notificationService: NotificationService
  ) {
    super();
  }

  async processPayment(
    data: CreatePaymentRequest,
    options: PaymentProcessingOptions = {}
  ): Promise<Payment> {
    const {
      require3DSecure = true,
      fraudDetection = true,
      sendNotifications = true
    } = options;

    const client = await (this.paymentModel as any).db.connect();

    try {
      await client.query('BEGIN');

      logger.info('Starting payment processing', {
        orderId: data.orderId,
        amount: data.amount,
        currency: data.currency,
        gateway: data.gateway,
        paymentMethod: data.paymentMethod
      });

      // Validate payment method and gateway
      await this.validatePaymentMethod(data);

      // Perform fraud detection if required
      if (fraudDetection) {
        await this.performFraudDetection(data);
      }

      // Create payment record
      const payment = await this.paymentModel.createPayment(data);

      // Process payment with gateway
      const gatewayResult = await this.processPaymentWithGateway(payment, data, options);

      // Update payment status based on gateway result
      await this.paymentModel.updatePaymentStatus(
        payment.id,
        gatewayResult.status,
        gatewayResult.gatewayResponse,
        gatewayResult.transactionId,
        gatewayResult.gatewayTransactionId
      );

      // Update order payment status if applicable
      if (payment.orderId && gatewayResult.status === 'captured') {
        await this.updateOrderPaymentStatus(payment.orderId, 'captured', gatewayResult.transactionId);
      }

      // Send notifications if required
      if (sendNotifications) {
        await this.sendPaymentNotifications(payment, gatewayResult);
      }

      await client.query('COMMIT');

      // Emit payment processed event
      this.emit('payment-processed', { payment, gatewayResult });

      logger.info('Payment processed successfully', {
        paymentId: payment.id,
        paymentReference: payment.paymentReference,
        status: gatewayResult.status,
        transactionId: gatewayResult.transactionId
      });

      // Return updated payment
      return await this.paymentModel.getPaymentById(payment.id)!;

    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Error processing payment', { error: error.message, data });
      this.emit('payment-processing-failed', { data, error });
      throw error;
    } finally {
      client.release();
    }
  }

  async processRefund(data: RefundRequest): Promise<void> {
    try {
      logger.info('Processing refund', {
        paymentId: data.paymentId,
        amount: data.amount,
        reason: data.reason
      });

      const payment = await this.paymentModel.getPaymentById(data.paymentId);
      if (!payment) {
        throw new Error('Payment not found');
      }

      // Check if payment can be refunded
      if (payment.status !== 'captured') {
        throw new Error('Only captured payments can be refunded');
      }

      // Process refund with gateway
      const gatewayResult = await this.processRefundWithGateway(payment, data);

      // Update payment record
      await this.paymentModel.processRefund({
        paymentId: data.paymentId,
        amount: data.amount,
        reason: data.reason,
        metadata: data.metadata
      });

      // Update order status if fully refunded
      const updatedPayment = await this.paymentModel.getPaymentById(data.paymentId);
      if (updatedPayment && updatedPayment.status === 'refunded' && payment.orderId) {
        await this.updateOrderPaymentStatus(payment.orderId, 'refunded');
      }

      // Send notifications
      await this.sendRefundNotifications(payment, data, gatewayResult);

      // Emit refund processed event
      this.emit('refund-processed', { payment, refundData: data, gatewayResult });

      logger.info('Refund processed successfully', {
        paymentId: data.paymentId,
        amount: data.amount,
        refundReference: gatewayResult.refundReference
      });

    } catch (error) {
      logger.error('Error processing refund', { error: error.message, data });
      this.emit('refund-processing-failed', { data, error });
      throw error;
    }
  }

  async handleWebhook(gateway: string, payload: any, signature?: string): Promise<void> {
    try {
      logger.info('Processing webhook', { gateway, hasSignature: !!signature });

      // Verify webhook signature
      if (signature && !this.verifyWebhookSignature(gateway, payload, signature)) {
        throw new Error('Invalid webhook signature');
      }

      // Parse webhook data
      const webhookData = this.parseWebhookData(gateway, payload);

      // Process based on event type
      switch (webhookData.eventType) {
        case 'payment.succeeded':
        case 'payment.captured':
          await this.handlePaymentSuccess(webhookData);
          break;
        case 'payment.failed':
          await this.handlePaymentFailure(webhookData);
          break;
        case 'payment.refunded':
          await this.handlePaymentRefund(webhookData);
          break;
        case 'chargeback.created':
        case 'dispute.created':
          await this.handleChargeback(webhookData);
          break;
        default:
          logger.warn('Unhandled webhook event type', { gateway, eventType: webhookData.eventType });
      }

    } catch (error) {
      logger.error('Error processing webhook', { error: error.message, gateway });
      throw error;
    }
  }

  async getPaymentById(paymentId: string): Promise<Payment | null> {
    return this.paymentModel.getPaymentById(paymentId);
  }

  async getPaymentByReference(paymentReference: string): Promise<Payment | null> {
    return this.paymentModel.getPaymentByReference(paymentReference);
  }

  async getPaymentsByOrder(orderId: string): Promise<Payment[]> {
    return this.paymentModel.getPaymentsByOrder(orderId);
  }

  async getPaymentsByUser(
    userId: string,
    options: {
      status?: string;
      gateway?: string;
      limit?: number;
      offset?: number;
      startDate?: Date;
      endDate?: Date;
    } = {}
  ): Promise<{ payments: Payment[]; total: number }> {
    return this.paymentModel.getPaymentsByUser(userId, options);
  }

  async savePaymentMethodToken(
    userId: string,
    gateway: string,
    token: string,
    cardData?: {
      last4?: string;
      expiryMonth?: string;
      expiryYear?: string;
      cardType?: string;
      cardholderName?: string;
      billingAddress?: Record<string, any>;
    },
    isDefault: boolean = false
  ): Promise<any> {
    try {
      logger.info('Saving payment method token', {
        userId,
        gateway,
        last4: cardData?.last4,
        isDefault
      });

      const paymentMethodToken = await this.paymentModel.savePaymentMethodToken(
        userId,
        gateway as any,
        token,
        cardData,
        isDefault
      );

      this.emit('payment-method-token-saved', { userId, gateway, token: paymentMethodToken });

      return paymentMethodToken;

    } catch (error) {
      logger.error('Error saving payment method token', { error: error.message, userId, gateway });
      throw error;
    }
  }

  async getPaymentMethodTokens(userId: string, gateway?: string): Promise<any[]> {
    return this.paymentModel.getPaymentMethodTokens(userId, gateway as any);
  }

  async getPaymentAnalytics(
    userId?: string,
    options: {
      startDate: Date;
      endDate: Date;
    }
  ): Promise<any> {
    return this.paymentModel.getPaymentAnalytics({
      userId,
      ...options
    });
  }

  private async validatePaymentMethod(data: CreatePaymentRequest): Promise<void> {
    const paymentMethod = getPaymentMethod(`${data.gateway}_${data.paymentMethod}`);
    if (!paymentMethod) {
      throw new Error(`Invalid payment method: ${data.gateway}_${data.paymentMethod}`);
    }

    if (!paymentMethod.enabled) {
      throw new Error(`Payment method is disabled: ${paymentMethod.displayName}`);
    }

    if (!paymentMethod.supportedCurrencies.includes(data.currency)) {
      throw new Error(`Currency ${data.currency} not supported by ${paymentMethod.displayName}`);
    }

    if (paymentMethod.limits.min && data.amount < paymentMethod.limits.min) {
      throw new Error(`Amount ${data.amount} is below minimum ${paymentMethod.limits.min}`);
    }

    if (paymentMethod.limits.max && data.amount > paymentMethod.limits.max) {
      throw new Error(`Amount ${data.amount} exceeds maximum ${paymentMethod.limits.max}`);
    }

    // Validate card data if provided
    if (data.cardData) {
      this.validateCardData(data.cardData);
    }
  }

  private validateCardData(cardData: {
    number: string;
    expiryMonth: string;
    expiryYear: string;
    cvv: string;
    cardholderName: string;
  }): void {
    // Validate card number
    const cleanNumber = cardData.number.replace(/\s/g, '');
    if (!/^\d+$/.test(cleanNumber) || cleanNumber.length < 13 || cleanNumber.length > 19) {
      throw new Error('Invalid card number');
    }

    // Validate Luhn algorithm
    let sum = 0;
    let isEven = false;
    for (let i = cleanNumber.length - 1; i >= 0; i--) {
      let digit = parseInt(cleanNumber[i]);
      if (isEven) {
        digit *= 2;
        if (digit > 9) {
          digit -= 9;
        }
      }
      sum += digit;
      isEven = !isEven;
    }

    if (sum % 10 !== 0) {
      throw new Error('Invalid card number (failed Luhn check)');
    }

    // Validate expiry
    const month = parseInt(cardData.expiryMonth);
    const year = parseInt(cardData.expiryYear);
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    if (month < 1 || month > 12) {
      throw new Error('Invalid expiry month');
    }

    if (year < currentYear || (year === currentYear && month < currentMonth)) {
      throw new Error('Card has expired');
    }

    // Validate CVV
    if (!/^\d{3,4}$/.test(cardData.cvv)) {
      throw new Error('Invalid CVV');
    }

    // Validate cardholder name
    if (!cardData.cardholderName || cardData.cardholderName.trim().length < 2) {
      throw new Error('Invalid cardholder name');
    }
  }

  private async performFraudDetection(data: CreatePaymentRequest): Promise<void> {
    // Implement fraud detection rules
    const fraudScore = await this.calculateFraudScore(data);

    logger.info('Fraud detection completed', {
      orderId: data.orderId,
      amount: data.amount,
      fraudScore,
      threshold: 0.7
    });

    if (fraudScore > 0.7) {
      throw new Error('Transaction flagged for potential fraud');
    }
  }

  private async calculateFraudScore(data: CreatePaymentRequest): Promise<number> {
    let score = 0;

    // Amount-based scoring
    if (data.amount > FRAUD_RULES.amount.largeValueThreshold) {
      score += 0.2;
    }

    // Velocity checking (would need to implement actual velocity checks)
    // score += await this.checkVelocity(data.customerData?.email);

    // Geographic checking (would need to implement IP-based checks)
    // score += await this.checkGeographicLocation(data.customerData?.email);

    return Math.min(score, 1);
  }

  private async processPaymentWithGateway(
    payment: Payment,
    data: CreatePaymentRequest,
    options: PaymentProcessingOptions
  ): Promise<any> {
    const gateway = data.gateway;
    const paymentMethod = data.paymentMethod;

    switch (gateway) {
      case 'moyasar':
        return this.processMoyasarPayment(payment, data, options);
      case 'tap':
        return this.processTapPayment(payment, data, options);
      case 'stripe':
        return this.processStripePayment(payment, data, options);
      case 'manual':
        return this.processManualPayment(payment, data, options);
      default:
        throw new Error(`Unsupported gateway: ${gateway}`);
    }
  }

  private async processMoyasarPayment(
    payment: Payment,
    data: CreatePaymentRequest,
    options: PaymentProcessingOptions
  ): Promise<any> {
    // Placeholder for Moyasar payment processing
    logger.info('Processing Moyasar payment', { paymentId: payment.id });

    // In real implementation, this would use the Moyasar SDK
    return {
      status: 'captured',
      transactionId: `moyasar_${Date.now()}`,
      gatewayTransactionId: `moyasar_txn_${Date.now()}`,
      gatewayResponse: {
        gateway: 'moyasar',
        processed: true
      }
    };
  }

  private async processTapPayment(
    payment: Payment,
    data: CreatePaymentRequest,
    options: PaymentProcessingOptions
  ): Promise<any> {
    // Placeholder for Tap payment processing
    logger.info('Processing Tap payment', { paymentId: payment.id });

    // In real implementation, this would use the Tap SDK
    return {
      status: 'captured',
      transactionId: `tap_${Date.now()}`,
      gatewayTransactionId: `tap_txn_${Date.now()}`,
      gatewayResponse: {
        gateway: 'tap',
        processed: true
      }
    };
  }

  private async processStripePayment(
    payment: Payment,
    data: CreatePaymentRequest,
    options: PaymentProcessingOptions
  ): Promise<any> {
    // Placeholder for Stripe payment processing
    logger.info('Processing Stripe payment', { paymentId: payment.id });

    // In real implementation, this would use the Stripe SDK
    return {
      status: 'captured',
      transactionId: `stripe_${Date.now()}`,
      gatewayTransactionId: `stripe_txn_${Date.now()}`,
      gatewayResponse: {
        gateway: 'stripe',
        processed: true
      }
    };
  }

  private async processManualPayment(
    payment: Payment,
    data: CreatePaymentRequest,
    options: PaymentProcessingOptions
  ): Promise<any> {
    logger.info('Processing manual payment', { paymentId: payment.id, method: data.paymentMethod });

    return {
      status: 'authorized',
      transactionId: `manual_${Date.now()}`,
      gatewayTransactionId: null,
      gatewayResponse: {
        gateway: 'manual',
        paymentMethod: data.paymentMethod,
        requiresManualProcessing: true
      }
    };
  }

  private async processRefundWithGateway(
    payment: Payment,
    data: RefundRequest
  ): Promise<any> {
    if (payment.gateway === 'manual') {
      return {
        status: 'refunded',
        refundReference: `manual_refund_${Date.now()}`
      };
    }

    // For other gateways, integrate with their refund APIs
    logger.info('Processing refund with gateway', {
      gateway: payment.gateway,
      paymentId: payment.id,
      amount: data.amount
    });

    return {
      status: 'refunded',
      refundReference: `${payment.gateway}_refund_${Date.now()}`
    };
  }

  private async updateOrderPaymentStatus(
    orderId: string,
    paymentStatus: string,
    transactionId?: string
  ): Promise<void> {
    // Update order payment status in the database
    await (this.paymentModel as any).db.query(
      'UPDATE orders SET payment_status = $1, updated_at = NOW() WHERE id = $2',
      [paymentStatus, orderId]
    );

    logger.info('Order payment status updated', {
      orderId,
      paymentStatus,
      transactionId
    });
  }

  private async sendPaymentNotifications(
    payment: Payment,
    gatewayResult: any
  ): Promise<void> {
    await this.notificationService.sendPaymentConfirmation(payment, gatewayResult);
  }

  private async sendRefundNotifications(
    payment: Payment,
    refundData: RefundRequest,
    gatewayResult: any
  ): Promise<void> {
    await this.notificationService.sendRefundConfirmation(payment, refundData, gatewayResult);
  }

  private verifyWebhookSignature(gateway: string, payload: any, signature: string): boolean {
    // Implement webhook signature verification for each gateway
    switch (gateway) {
      case 'moyasar':
        return this.verifyMoyasarSignature(payload, signature);
      case 'tap':
        return this.verifyTapSignature(payload, signature);
      case 'stripe':
        return this.verifyStripeSignature(payload, signature);
      default:
        return true; // No verification for unsupported gateways
    }
  }

  private verifyMoyasarSignature(payload: any, signature: string): boolean {
    // Implement Moyasar signature verification
    return true; // Placeholder
  }

  private verifyTapSignature(payload: any, signature: string): boolean {
    // Implement Tap signature verification
    return true; // Placeholder
  }

  private verifyStripeSignature(payload: any, signature: string): boolean {
    // Implement Stripe signature verification
    return true; // Placeholder
  }

  private parseWebhookData(gateway: string, payload: any): any {
    // Parse webhook data based on gateway format
    return {
      gateway,
      eventType: payload.type || payload.event_type || 'unknown',
      paymentId: payload.data?.payment_id || payload.data?.id,
      orderId: payload.data?.order_id,
      amount: payload.data?.amount,
      currency: payload.data?.currency,
      status: payload.data?.status,
      metadata: payload.data?.metadata || {}
    };
  }

  private async handlePaymentSuccess(webhookData: any): Promise<void> {
    if (webhookData.paymentId) {
      await this.paymentModel.updatePaymentStatus(
        webhookData.paymentId,
        'captured',
        webhookData,
        webhookData.metadata?.transaction_id,
        webhookData.metadata?.gateway_transaction_id
      );

      if (webhookData.orderId) {
        await this.updateOrderPaymentStatus(webhookData.orderId, 'captured');
      }

      this.emit('payment-success-webhook', webhookData);
    }
  }

  private async handlePaymentFailure(webhookData: any): Promise<void> {
    if (webhookData.paymentId) {
      await this.paymentModel.updatePaymentStatus(
        webhookData.paymentId,
        'failed',
        webhookData
      );

      this.emit('payment-failure-webhook', webhookData);
    }
  }

  private async handlePaymentRefund(webhookData: any): Promise<void> {
    if (webhookData.paymentId) {
      await this.paymentModel.processRefund({
        paymentId: webhookData.paymentId,
        amount: webhookData.amount,
        reason: 'Refund processed via webhook'
      });

      this.emit('payment-refund-webhook', webhookData);
    }
  }

  private async handleChargeback(webhookData: any): Promise<void> {
    if (webhookData.paymentId) {
      await (this.paymentModel as any).db.query(
        'UPDATE payments SET chargeback_amount = $1, chargeback_reason = $2, chargeback_status = $3 WHERE id = $4',
        [webhookData.amount, webhookData.reason, 'pending', webhookData.paymentId]
      );

      this.emit('chargeback-webhook', webhookData);
    }
  }
}