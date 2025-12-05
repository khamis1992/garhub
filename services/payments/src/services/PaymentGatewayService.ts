import { logger } from '../config/logger';
import { getConfig } from '../config/config';
import axios from 'axios';

const config = getConfig();

export interface PaymentGatewayRequest {
  amount: number;
  currency: string;
  description?: string;
  customerEmail?: string;
  customerName?: string;
  paymentMethodToken?: string;
  cardData?: {
    number: string;
    expiryMonth: string;
    expiryYear: string;
    cvv: string;
    cardholderName: string;
  };
  metadata?: Record<string, any>;
  returnUrl?: string;
  cancelUrl?: string;
}

export interface PaymentGatewayResponse {
  success: boolean;
  transactionId?: string;
  gatewayTransactionId?: string;
  status: string;
  message?: string;
  gatewayResponse: Record<string, any>;
  requiresAction?: boolean;
  actionUrl?: string;
  paymentUrl?: string;
  nextAction?: {
    type: string;
    data: Record<string, any>;
  };
}

export interface RefundRequest {
  transactionId: string;
  amount?: number;
  reason?: string;
  metadata?: Record<string, any>;
}

export interface RefundResponse {
  success: boolean;
  refundId?: string;
  status: string;
  message?: string;
  gatewayResponse: Record<string, any>;
}

export abstract class PaymentGatewayService {
  protected config: any;
  protected name: string;

  constructor(name: string, config: any) {
    this.name = name;
    this.config = config;
  }

  abstract processPayment(request: PaymentGatewayRequest): Promise<PaymentGatewayResponse>;
  abstract capturePayment(transactionId: string): Promise<PaymentGatewayResponse>;
  abstract refundPayment(request: RefundRequest): Promise<RefundResponse>;
  abstract voidPayment(transactionId: string): Promise<PaymentGatewayResponse>;
  abstract getPaymentDetails(transactionId: string): Promise<any>;
  abstract createPaymentMethod(token: string, customerData?: any): Promise<any>;
  abstract validateWebhook(payload: any, signature?: string): boolean;
}

export class MoyasarService extends PaymentGatewayService {
  constructor() {
    super('moyasar', config.paymentGateways.moyasar);
  }

  async processPayment(request: PaymentGatewayRequest): Promise<PaymentGatewayResponse> {
    try {
      logger.info('Processing Moyasar payment', { amount: request.amount, currency: request.currency });

      const paymentData: any = {
        amount: Math.round(request.amount * 100), // Convert to cents
        currency: request.currency.toLowerCase(),
        description: request.description || 'Payment for automotive parts',
        callback_url: `${process.env.BASE_URL}/api/payments/webhook/moyasar`,
        metadata: request.metadata || {},
      };

      if (request.paymentMethodToken) {
        paymentData.source = {
          type: 'token',
          token: request.paymentMethodToken,
        };
      } else if (request.cardData) {
        paymentData.source = {
          type: 'creditcard',
          name: request.cardData.cardholderName,
          number: request.cardData.number,
          cvc: request.cardData.cvv,
          month: request.cardData.expiryMonth,
          year: request.cardData.expiryYear,
        };
      }

      if (request.returnUrl) {
        paymentData.redirect_url = request.returnUrl;
      }

      const response = await axios.post(`${this.getApiUrl()}/v1/payments`, paymentData, {
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
          'Content-Type': 'application/json',
        },
      });

      const payment = response.data;

      return {
        success: true,
        transactionId: payment.id,
        gatewayTransactionId: payment.id,
        status: this.mapMoyasarStatus(payment.status),
        message: payment.message,
        gatewayResponse: payment,
        paymentUrl: payment.source?.transaction_url,
      };

    } catch (error: any) {
      logger.error('Moyasar payment failed', { error: error.message, response: error.response?.data });

      return {
        success: false,
        status: 'failed',
        message: error.response?.data?.message || 'Payment processing failed',
        gatewayResponse: error.response?.data || {},
      };
    }
  }

  async capturePayment(transactionId: string): Promise<PaymentGatewayResponse> {
    try {
      logger.info('Capturing Moyasar payment', { transactionId });

      const response = await axios.post(`${this.getApiUrl()}/v1/payments/${transactionId}/capture`, {}, {
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
          'Content-Type': 'application/json',
        },
      });

      const payment = response.data;

      return {
        success: true,
        transactionId: payment.id,
        gatewayTransactionId: payment.id,
        status: this.mapMoyasarStatus(payment.status),
        gatewayResponse: payment,
      };

    } catch (error: any) {
      logger.error('Moyasar capture failed', { error: error.message, transactionId });

      return {
        success: false,
        status: 'failed',
        message: error.response?.data?.message || 'Payment capture failed',
        gatewayResponse: error.response?.data || {},
      };
    }
  }

  async refundPayment(request: RefundRequest): Promise<RefundResponse> {
    try {
      logger.info('Processing Moyasar refund', { transactionId: request.transactionId, amount: request.amount });

      const refundData: any = {
        reason: request.reason || 'Customer requested refund',
      };

      if (request.amount) {
        refundData.amount = Math.round(request.amount * 100);
      }

      const response = await axios.post(
        `${this.getApiUrl()}/v1/payments/${request.transactionId}/refund`,
        refundData,
        {
          headers: {
            'Authorization': `Bearer ${this.config.secretKey}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const refund = response.data;

      return {
        success: true,
        refundId: refund.id,
        status: refund.status,
        gatewayResponse: refund,
      };

    } catch (error: any) {
      logger.error('Moyasar refund failed', { error: error.message, transactionId: request.transactionId });

      return {
        success: false,
        status: 'failed',
        message: error.response?.data?.message || 'Refund processing failed',
        gatewayResponse: error.response?.data || {},
      };
    }
  }

  async voidPayment(transactionId: string): Promise<PaymentGatewayResponse> {
    try {
      logger.info('Voiding Moyasar payment', { transactionId });

      const response = await axios.post(`${this.getApiUrl()}/v1/payments/${transactionId}/void`, {}, {
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
          'Content-Type': 'application/json',
        },
      });

      const payment = response.data;

      return {
        success: true,
        transactionId: payment.id,
        gatewayTransactionId: payment.id,
        status: this.mapMoyasarStatus(payment.status),
        gatewayResponse: payment,
      };

    } catch (error: any) {
      logger.error('Moyasar void failed', { error: error.message, transactionId });

      return {
        success: false,
        status: 'failed',
        message: error.response?.data?.message || 'Payment void failed',
        gatewayResponse: error.response?.data || {},
      };
    }
  }

  async getPaymentDetails(transactionId: string): Promise<any> {
    try {
      const response = await axios.get(`${this.getApiUrl()}/v1/payments/${transactionId}`, {
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
        },
      });

      return response.data;

    } catch (error: any) {
      logger.error('Failed to get Moyasar payment details', { error: error.message, transactionId });
      throw error;
    }
  }

  async createPaymentMethod(token: string, customerData?: any): Promise<any> {
    try {
      logger.info('Creating Moyasar payment method', { token });

      const response = await axios.post(`${this.getApiUrl()}/v1/tokens`, {
        source: {
          type: 'token',
          token: token,
        },
      }, {
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
          'Content-Type': 'application/json',
        },
      });

      return response.data;

    } catch (error: any) {
      logger.error('Failed to create Moyasar payment method', { error: error.message });
      throw error;
    }
  }

  validateWebhook(payload: any, signature?: string): boolean {
    // Implement Moyasar webhook signature verification
    // This would use their specific signature verification method
    return true; // Placeholder
  }

  private getApiUrl(): string {
    return this.config.environment === 'live' ? 'https://api.moyasar.com' : 'https://api.moyasar.com/v1';
  }

  private mapMoyasarStatus(status: string): string {
    const statusMap: Record<string, string> = {
      'initiated': 'pending',
      'authorized': 'authorized',
      'captured': 'captured',
      'paid': 'captured',
      'failed': 'failed',
      'refunded': 'refunded',
      'partially_refunded': 'partially_refunded',
      'voided': 'cancelled',
    };

    return statusMap[status] || 'unknown';
  }
}

export class TapService extends PaymentGatewayService {
  constructor() {
    super('tap', config.paymentGateways.tap);
  }

  async processPayment(request: PaymentGatewayRequest): Promise<PaymentGatewayResponse> {
    try {
      logger.info('Processing Tap payment', { amount: request.amount, currency: request.currency });

      const paymentData: any = {
        amount: request.amount,
        currency: request.currency,
        description: request.description || 'Payment for automotive parts',
        source: {
          id: request.paymentMethodToken,
        },
        post: {
          url: `${process.env.BASE_URL}/api/payments/webhook/tap`,
        },
        redirect: {
          url: request.returnUrl || `${process.env.BASE_URL}/payment/success`,
        },
        metadata: request.metadata || {},
      };

      if (request.cardData) {
        // Create card token first
        const cardToken = await this.createCardToken(request.cardData);
        paymentData.source.id = cardToken.id;
      }

      const response = await axios.post(`${this.getApiUrl()}/charges`, paymentData, {
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
          'Content-Type': 'application/json',
        },
      });

      const charge = response.data;

      return {
        success: true,
        transactionId: charge.id,
        gatewayTransactionId: charge.id,
        status: this.mapTapStatus(charge.status),
        gatewayResponse: charge,
        requiresAction: charge.status === 'INITIATED',
        paymentUrl: charge.transaction?.url,
      };

    } catch (error: any) {
      logger.error('Tap payment failed', { error: error.message, response: error.response?.data });

      return {
        success: false,
        status: 'failed',
        message: error.response?.data?.message || 'Payment processing failed',
        gatewayResponse: error.response?.data || {},
      };
    }
  }

  async capturePayment(transactionId: string): Promise<PaymentGatewayResponse> {
    // For Tap, payments are automatically captured
    return this.getPaymentStatus(transactionId);
  }

  async refundPayment(request: RefundRequest): Promise<RefundResponse> {
    try {
      logger.info('Processing Tap refund', { transactionId: request.transactionId, amount: request.amount });

      const refundData: any = {
        charge_id: request.transactionId,
        reason: request.reason || 'Customer requested refund',
      };

      if (request.amount) {
        refundData.amount = request.amount;
      }

      const response = await axios.post(`${this.getApiUrl()}/refunds`, refundData, {
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
          'Content-Type': 'application/json',
        },
      });

      const refund = response.data;

      return {
        success: true,
        refundId: refund.id,
        status: refund.status,
        gatewayResponse: refund,
      };

    } catch (error: any) {
      logger.error('Tap refund failed', { error: error.message, transactionId: request.transactionId });

      return {
        success: false,
        status: 'failed',
        message: error.response?.data?.message || 'Refund processing failed',
        gatewayResponse: error.response?.data || {},
      };
    }
  }

  async voidPayment(transactionId: string): Promise<PaymentGatewayResponse> {
    // Tap uses void via refund with full amount
    const paymentDetails = await this.getPaymentDetails(transactionId);
    if (paymentDetails.amount) {
      return this.refundPayment({
        transactionId,
        amount: paymentDetails.amount,
        reason: 'Payment void'
      }) as any;
    }

    throw new Error('Unable to void payment - insufficient information');
  }

  async getPaymentDetails(transactionId: string): Promise<any> {
    try {
      const response = await axios.get(`${this.getApiUrl()}/charges/${transactionId}`, {
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
        },
      });

      return response.data;

    } catch (error: any) {
      logger.error('Failed to get Tap payment details', { error: error.message, transactionId });
      throw error;
    }
  }

  async getPaymentStatus(transactionId: string): Promise<PaymentGatewayResponse> {
    try {
      const charge = await this.getPaymentDetails(transactionId);

      return {
        success: ['CAPTURED', 'AUTHORIZED'].includes(charge.status),
        transactionId: charge.id,
        gatewayTransactionId: charge.id,
        status: this.mapTapStatus(charge.status),
        gatewayResponse: charge,
      };

    } catch (error) {
      return {
        success: false,
        status: 'failed',
        gatewayResponse: {},
      };
    }
  }

  async createPaymentMethod(token: string, customerData?: any): Promise<any> {
    try {
      logger.info('Creating Tap payment method', { token });

      const response = await axios.get(`${this.getApiUrl()}/tokens/${token}`, {
        headers: {
          'Authorization': `Bearer ${this.config.secretKey}`,
        },
      });

      return response.data;

    } catch (error: any) {
      logger.error('Failed to create Tap payment method', { error: error.message });
      throw error;
    }
  }

  validateWebhook(payload: any, signature?: string): boolean {
    // Implement Tap webhook signature verification
    return true; // Placeholder
  }

  private async createCardToken(cardData: any): Promise<any> {
    const response = await axios.post(`${this.getApiUrl()}/tokens`, {
      card: {
        number: cardData.number,
        exp_month: cardData.expiryMonth,
        exp_year: cardData.expiryYear,
        cvc: cardData.cvv,
        name: cardData.cardholderName,
      },
    }, {
      headers: {
        'Authorization': `Bearer ${this.config.secretKey}`,
        'Content-Type': 'application/json',
      },
    });

    return response.data;
  }

  private getApiUrl(): string {
    return this.config.environment === 'live' ? 'https://api.tap.company/v2' : 'https://api.tap.company/v2';
  }

  private mapTapStatus(status: string): string {
    const statusMap: Record<string, string> = {
      'INITIATED': 'pending',
      'AUTHORIZED': 'authorized',
      'CAPTURED': 'captured',
      'DECLINED': 'failed',
      'VOIDED': 'cancelled',
      'REFUNDED': 'refunded',
      'PARTIALLY_REFUNDED': 'partially_refunded',
    };

    return statusMap[status] || 'unknown';
  }
}

export class StripeService extends PaymentGatewayService {
  constructor() {
    super('stripe', config.paymentGateways.stripe);
  }

  async processPayment(request: PaymentGatewayRequest): Promise<PaymentGatewayResponse> {
    // This would integrate with the Stripe SDK
    logger.info('Processing Stripe payment (placeholder)', { amount: request.amount, currency: request.currency });

    return {
      success: false,
      status: 'pending',
      message: 'Stripe integration not yet implemented',
      gatewayResponse: {},
    };
  }

  async capturePayment(transactionId: string): Promise<PaymentGatewayResponse> {
    logger.info('Capturing Stripe payment (placeholder)', { transactionId });

    return {
      success: false,
      status: 'pending',
      message: 'Stripe integration not yet implemented',
      gatewayResponse: {},
    };
  }

  async refundPayment(request: RefundRequest): Promise<RefundResponse> {
    logger.info('Processing Stripe refund (placeholder)', { transactionId: request.transactionId, amount: request.amount });

    return {
      success: false,
      status: 'failed',
      message: 'Stripe integration not yet implemented',
      gatewayResponse: {},
    };
  }

  async voidPayment(transactionId: string): Promise<PaymentGatewayResponse> {
    logger.info('Voiding Stripe payment (placeholder)', { transactionId });

    return {
      success: false,
      status: 'pending',
      message: 'Stripe integration not yet implemented',
      gatewayResponse: {},
    };
  }

  async getPaymentDetails(transactionId: string): Promise<any> {
    logger.info('Getting Stripe payment details (placeholder)', { transactionId });
    return null;
  }

  async createPaymentMethod(token: string, customerData?: any): Promise<any> {
    logger.info('Creating Stripe payment method (placeholder)', { token });
    return null;
  }

  validateWebhook(payload: any, signature?: string): boolean {
    // Implement Stripe webhook signature verification
    return true; // Placeholder
  }
}