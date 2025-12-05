import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../config/logger';
import { PCI_COMPLIANCE_CONFIG } from '../config/pci-compliance';
import crypto from 'crypto';

export interface Payment {
  id: string;
  orderId?: string;
  invoiceId?: string;
  paymentReference: string;
  transactionId?: string;
  gatewayTransactionId?: string;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  gateway: PaymentGateway;
  status: PaymentStatus;
  gatewayResponse: Record<string, any>;
  processedAt?: Date;
  processorId?: string;
  refundAmount?: number;
  refundReason?: string;
  refundReference?: string;
  chargebackAmount?: number;
  chargebackReason?: string;
  chargebackStatus?: ChargebackStatus;
  metadata: Record<string, any>;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type PaymentMethod = 'credit_card' | 'debit_card' | 'apple_pay' | 'google_pay' | 'stc_pay' | 'knet' | 'bank_transfer' | 'cash_on_delivery';
export type PaymentGateway = 'moyasar' | 'tap' | 'stripe' | 'manual';
export type PaymentStatus = 'pending' | 'processing' | 'authorized' | 'captured' | 'failed' | 'refunded' | 'partially_refunded' | 'cancelled' | 'chargeback';
export type ChargebackStatus = 'none' | 'pending' | 'resolved' | 'lost';

export interface PaymentMethodToken {
  id: string;
  userId: string;
  gateway: PaymentGateway;
  token: string;
  last4?: string;
  expiryMonth?: string;
  expiryYear?: string;
  cardType?: string;
  cardholderName?: string;
  billingAddress?: Record<string, any>;
  isDefault: boolean;
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreatePaymentRequest {
  orderId?: string;
  invoiceId?: string;
  amount: number;
  currency: string;
  paymentMethod: PaymentMethod;
  gateway: PaymentGateway;
  paymentMethodToken?: string;
  cardData?: {
    number: string;
    expiryMonth: string;
    expiryYear: string;
    cvv: string;
    cardholderName: string;
    billingAddress?: Record<string, any>;
  };
  customerData?: {
    email: string;
    name: string;
    phone?: string;
  };
  metadata?: Record<string, any>;
  notes?: string;
}

export interface RefundRequest {
  paymentId: string;
  amount?: number;
  reason: string;
  refundMethod?: PaymentMethod;
  metadata?: Record<string, any>;
}

export interface PaymentAnalytics {
  totalRevenue: number;
  totalTransactions: number;
  successfulTransactions: number;
  failedTransactions: number;
  refundRate: number;
  averageTransactionValue: number;
  paymentMethodBreakdown: Record<PaymentMethod, {
    count: number;
    amount: number;
    successRate: number;
  }>;
  gatewayPerformance: Record<PaymentGateway, {
    count: number;
    amount: number;
    successRate: number;
    averageProcessingTime: number;
  }>;
  currencyBreakdown: Record<string, {
    count: number;
    amount: number;
  }>;
}

export class PaymentModel {
  constructor(private db: Pool) {}

  async createPayment(data: CreatePaymentRequest, paymentReference?: string): Promise<Payment> {
    const client = await this.db.connect();

    try {
      await client.query('BEGIN');

      const reference = paymentReference || await this.generatePaymentReference();

      // For PCI compliance, ensure sensitive data is masked in logs
      const maskedData = {
        ...data,
        cardData: data.cardData ? {
          number: this.maskCardNumber(data.cardData.number),
          expiryMonth: data.cardData.expiryMonth,
          expiryYear: data.cardData.expiryYear,
          cvv: '***',
          cardholderName: data.cardData.cardholderName,
        } : undefined,
      };

      const query = `
        INSERT INTO payments (
          id, order_id, invoice_id, payment_reference, transaction_id,
          gateway_transaction_id, amount, currency, payment_method, gateway,
          status, gateway_response, metadata, notes
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9, $10,
          $11, $12, $13, $14
        )
        RETURNING *
      `;

      const paymentId = uuidv4();

      const result = await client.query(query, [
        paymentId,
        data.orderId || null,
        data.invoiceId || null,
        reference,
        null, // Transaction ID will be set after gateway processing
        null, // Gateway transaction ID will be set after gateway processing
        data.amount,
        data.currency,
        data.paymentMethod,
        data.gateway,
        'pending' as PaymentStatus,
        {}, // Gateway response will be populated after processing
        data.metadata || {},
        data.notes || null
      ]);

      const payment = result.rows[0] as Payment;

      await client.query('COMMIT');

      logger.info('Payment created successfully', {
        paymentId,
        paymentReference: reference,
        orderId: data.orderId,
        amount: data.amount,
        currency: data.currency,
        maskedData: maskedData
      });

      return payment;

    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Error creating payment', { error: error.message, reference: paymentReference });
      throw error;
    } finally {
      client.release();
    }
  }

  async updatePaymentStatus(
    paymentId: string,
    status: PaymentStatus,
    gatewayResponse?: Record<string, any>,
    transactionId?: string,
    gatewayTransactionId?: string
  ): Promise<void> {
    const query = `
      UPDATE payments
      SET status = $1, gateway_response = $2, transaction_id = $3,
          gateway_transaction_id = $4, processed_at = CASE
            WHEN $1 IN ('authorized', 'captured') THEN NOW()
            ELSE processed_at
          END,
          updated_at = NOW()
      WHERE id = $5
    `;

    await this.db.query(query, [
      status,
      gatewayResponse || {},
      transactionId || null,
      gatewayTransactionId || null,
      paymentId
    ]);

    logger.info('Payment status updated', {
      paymentId,
      status,
      transactionId,
      gatewayTransactionId
    });
  }

  async getPaymentById(paymentId: string): Promise<Payment | null> {
    const query = 'SELECT * FROM payments WHERE id = $1';
    const result = await this.db.query(query, [paymentId]);
    return result.rows[0] || null;
  }

  async getPaymentByReference(paymentReference: string): Promise<Payment | null> {
    const query = 'SELECT * FROM payments WHERE payment_reference = $1';
    const result = await this.db.query(query, [paymentReference]);
    return result.rows[0] || null;
  }

  async getPaymentsByOrder(orderId: string): Promise<Payment[]> {
    const query = `
      SELECT * FROM payments
      WHERE order_id = $1
      ORDER BY created_at DESC
    `;
    const result = await this.db.query(query, [orderId]);
    return result.rows as Payment[];
  }

  async getPaymentsByInvoice(invoiceId: string): Promise<Payment[]> {
    const query = `
      SELECT * FROM payments
      WHERE invoice_id = $1
      ORDER BY created_at DESC
    `;
    const result = await this.db.query(query, [invoiceId]);
    return result.rows as Payment[];
  }

  async getPaymentsByUser(
    userId: string,
    options: {
      status?: PaymentStatus;
      gateway?: PaymentGateway;
      limit?: number;
      offset?: number;
      startDate?: Date;
      endDate?: Date;
    } = {}
  ): Promise<{ payments: Payment[]; total: number }> {
    const {
      status,
      gateway,
      limit = 50,
      offset = 0,
      startDate,
      endDate
    } = options;

    let whereClause = `
      WHERE p.id IN (
        SELECT payment_id FROM payments
        WHERE order_id IN (SELECT id FROM orders WHERE user_id = $1)
        OR invoice_id IN (SELECT id FROM invoices WHERE user_id = $1)
      )
    `;
    const params: any[] = [userId];
    let paramIndex = 2;

    if (status) {
      whereClause += ` AND status = $${paramIndex++}`;
      params.push(status);
    }

    if (gateway) {
      whereClause += ` AND gateway = $${paramIndex++}`;
      params.push(gateway);
    }

    if (startDate) {
      whereClause += ` AND created_at >= $${paramIndex++}`;
      params.push(startDate);
    }

    if (endDate) {
      whereClause += ` AND created_at <= $${paramIndex++}`;
      params.push(endDate);
    }

    // Get total count
    const countQuery = `SELECT COUNT(*) FROM payments p ${whereClause}`;
    const countResult = await this.db.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    // Get payments
    const query = `
      SELECT * FROM payments p
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    params.push(limit, offset);

    const result = await this.db.query(query, params);

    return {
      payments: result.rows as Payment[],
      total
    };
  }

  async processRefund(data: RefundRequest): Promise<void> {
    const client = await this.db.connect();

    try {
      await client.query('BEGIN');

      // Get payment details
      const payment = await this.getPaymentById(data.paymentId);
      if (!payment) {
        throw new Error('Payment not found');
      }

      if (payment.status !== 'captured') {
        throw new Error('Only captured payments can be refunded');
      }

      const refundAmount = data.amount || payment.amount;
      const remainingAmount = payment.amount - (payment.refundAmount || 0);

      if (refundAmount > remainingAmount) {
        throw new Error('Refund amount exceeds remaining amount');
      }

      // Update payment with refund information
      const newRefundAmount = (payment.refundAmount || 0) + refundAmount;
      const newStatus = newRefundAmount >= payment.amount ? 'refunded' : 'partially_refunded';

      const refundReference = await this.generatePaymentReference('REF');

      await client.query(`
        UPDATE payments
        SET refund_amount = $1, refund_reason = $2, refund_reference = $3,
            status = $4, updated_at = NOW()
        WHERE id = $5
      `, [
        newRefundAmount,
        data.reason,
        refundReference,
        newStatus,
        data.paymentId
      ]);

      await client.query('COMMIT');

      logger.info('Refund processed successfully', {
        paymentId: data.paymentId,
        refundAmount,
        refundReference,
        reason: data.reason
      });

    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Error processing refund', { error: error.message, data });
      throw error;
    } finally {
      client.release();
    }
  }

  async savePaymentMethodToken(
    userId: string,
    gateway: PaymentGateway,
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
  ): Promise<PaymentMethodToken> {
    const client = await this.db.connect();

    try {
      await client.query('BEGIN');

      // If setting as default, unset other defaults for this user and gateway
      if (isDefault) {
        await client.query(
          'UPDATE payment_method_tokens SET is_default = false WHERE user_id = $1 AND gateway = $2',
          [userId, gateway]
        );
      }

      const query = `
        INSERT INTO payment_method_tokens (
          id, user_id, gateway, token, last4, expiry_month, expiry_year,
          card_type, cardholder_name, billing_address, is_default, metadata
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
        RETURNING *
      `;

      const result = await client.query(query, [
        uuidv4(),
        userId,
        gateway,
        await this.encryptToken(token),
        cardData?.last4 || null,
        cardData?.expiryMonth || null,
        cardData?.expiryYear || null,
        cardData?.cardType || null,
        cardData?.cardholderName || null,
        cardData?.billingAddress || null,
        isDefault,
        {}
      ]);

      const tokenRecord = result.rows[0] as PaymentMethodToken;

      await client.query('COMMIT');

      logger.info('Payment method token saved', {
        userId,
        gateway,
        last4: cardData?.last4,
        isDefault
      });

      return tokenRecord;

    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Error saving payment method token', { error: error.message, userId, gateway });
      throw error;
    } finally {
      client.release();
    }
  }

  async getPaymentMethodTokens(userId: string, gateway?: PaymentGateway): Promise<PaymentMethodToken[]> {
    let query = 'SELECT * FROM payment_method_tokens WHERE user_id = $1';
    const params: any[] = [userId];

    if (gateway) {
      query += ' AND gateway = $2';
      params.push(gateway);
    }

    query += ' ORDER BY is_default DESC, created_at DESC';

    const result = await this.db.query(query, params);

    // Decrypt tokens for use
    const tokens = result.rows as PaymentMethodToken[];
    for (const token of tokens) {
      token.token = await this.decryptToken(token.token);
    }

    return tokens;
  }

  async getPaymentAnalytics(
    options: {
      startDate: Date;
      endDate: Date;
      userId?: string;
    }
  ): Promise<PaymentAnalytics> {
    const { startDate, endDate, userId } = options;

    let whereClause = 'WHERE created_at >= $1 AND created_at <= $2';
    const params: any[] = [startDate, endDate];

    if (userId) {
      whereClause += `
        AND (order_id IN (SELECT id FROM orders WHERE user_id = $${params.length + 1})
        OR invoice_id IN (SELECT id FROM invoices WHERE user_id = $${params.length + 1}))
      `;
      params.push(userId);
    }

    // Get overall analytics
    const overallQuery = `
      SELECT
        COUNT(*) as total_transactions,
        COUNT(*) FILTER (WHERE status IN ('captured', 'refunded', 'partially_refunded')) as successful_transactions,
        COUNT(*) FILTER (WHERE status = 'failed') as failed_transactions,
        COALESCE(SUM(amount), 0) as total_revenue,
        COALESCE(AVG(amount), 0) as average_transaction_value
      FROM payments
      ${whereClause}
    `;

    const overallResult = await this.db.query(overallQuery, params);
    const overall = overallResult.rows[0];

    // Get payment method breakdown
    const methodQuery = `
      SELECT
        payment_method,
        COUNT(*) as count,
        COALESCE(SUM(amount), 0) as amount,
        COUNT(*) FILTER (WHERE status IN ('captured', 'refunded', 'partially_refunded'))::float / COUNT(*) as success_rate
      FROM payments
      ${whereClause}
      GROUP BY payment_method
    `;

    const methodResult = await this.db.query(methodQuery, params);
    const paymentMethodBreakdown: Record<PaymentMethod, any> = {} as any;

    methodResult.rows.forEach((row: any) => {
      paymentMethodBreakdown[row.payment_method] = {
        count: parseInt(row.count),
        amount: parseFloat(row.amount),
        successRate: parseFloat(row.success_rate)
      };
    });

    // Get gateway performance
    const gatewayQuery = `
      SELECT
        gateway,
        COUNT(*) as count,
        COALESCE(SUM(amount), 0) as amount,
        COUNT(*) FILTER (WHERE status IN ('captured', 'refunded', 'partially_refunded'))::float / COUNT(*) as success_rate,
        COALESCE(AVG(EXTRACT(EPOCH FROM (processed_at - created_at))), 0) as avg_processing_time
      FROM payments
      ${whereClause}
      GROUP BY gateway
    `;

    const gatewayResult = await this.db.query(gatewayQuery, params);
    const gatewayPerformance: Record<PaymentGateway, any> = {} as any;

    gatewayResult.rows.forEach((row: any) => {
      gatewayPerformance[row.gateway] = {
        count: parseInt(row.count),
        amount: parseFloat(row.amount),
        successRate: parseFloat(row.success_rate),
        averageProcessingTime: parseFloat(row.avg_processing_time)
      };
    });

    // Get currency breakdown
    const currencyQuery = `
      SELECT
        currency,
        COUNT(*) as count,
        COALESCE(SUM(amount), 0) as amount
      FROM payments
      ${whereClause}
      GROUP BY currency
    `;

    const currencyResult = await this.db.query(currencyQuery, params);
    const currencyBreakdown: Record<string, any> = {};

    currencyResult.rows.forEach((row: any) => {
      currencyBreakdown[row.currency] = {
        count: parseInt(row.count),
        amount: parseFloat(row.amount)
      };
    });

    return {
      totalRevenue: parseFloat(overall.total_revenue),
      totalTransactions: parseInt(overall.total_transactions),
      successfulTransactions: parseInt(overall.successful_transactions),
      failedTransactions: parseInt(overall.failed_transactions),
      refundRate: this.calculateRefundRate(startDate, endDate, userId),
      averageTransactionValue: parseFloat(overall.average_transaction_value),
      paymentMethodBreakdown,
      gatewayPerformance,
      currencyBreakdown
    };
  }

  private async generatePaymentReference(prefix: string = 'PAY'): Promise<string> {
    const timestamp = Date.now().toString();
    const random = Math.random().toString(36).substring(2, 8).toUpperCase();
    return `${prefix}${timestamp}${random}`;
  }

  private maskCardNumber(cardNumber: string): string {
    const clean = cardNumber.replace(/\D/g, '');
    if (clean.length >= 4) {
      return `${clean.slice(0, 4)}${'*'.repeat(clean.length - 4)}`;
    }
    return cardNumber;
  }

  private async encryptToken(token: string): Promise<string> {
    const algorithm = PCI_COMPLIANCE_CONFIG.encryption.algorithm;
    const keySize = PCI_COMPLIANCE_CONFIG.encryption.keySize;
    const iterations = PCI_COMPLIANCE_CONFIG.encryption.iterations;

    // Generate a salt for each encryption
    const salt = crypto.randomBytes(PCI_COMPLIANCE_CONFIG.encryption.saltLength);

    // Derive a key using PBKDF2
    const key = crypto.pbkdf2Sync(
      process.env.ENCRYPTION_KEY || 'default-key-change-in-production',
      salt,
      iterations,
      keySize,
      'sha512'
    );

    // Generate a random IV
    const iv = crypto.randomBytes(16);

    const cipher = crypto.createCipheriv(algorithm, key, iv);
    let encrypted = cipher.update(token, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    // Combine salt, iv, and encrypted data
    return salt.toString('hex') + ':' + iv.toString('hex') + ':' + encrypted;
  }

  private async decryptToken(encryptedToken: string): Promise<string> {
    const algorithm = PCI_COMPLIANCE_CONFIG.encryption.algorithm;
    const keySize = PCI_COMPLIANCE_CONFIG.encryption.keySize;
    const iterations = PCI_COMPLIANCE_CONFIG.encryption.iterations;

    const parts = encryptedToken.split(':');
    if (parts.length !== 3) {
      throw new Error('Invalid encrypted token format');
    }

    const salt = Buffer.from(parts[0], 'hex');
    const iv = Buffer.from(parts[1], 'hex');
    const encrypted = parts[2];

    // Derive the same key
    const key = crypto.pbkdf2Sync(
      process.env.ENCRYPTION_KEY || 'default-key-change-in-production',
      salt,
      iterations,
      keySize,
      'sha512'
    );

    const decipher = crypto.createDecipheriv(algorithm, key, iv);
    let decrypted = decipher.update(encrypted, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
  }

  private async calculateRefundRate(
    startDate: Date,
    endDate: Date,
    userId?: string
  ): Promise<number> {
    let whereClause = 'WHERE created_at >= $1 AND created_at <= $2';
    const params: any[] = [startDate, endDate];

    if (userId) {
      whereClause += `
        AND (order_id IN (SELECT id FROM orders WHERE user_id = $${params.length + 1})
        OR invoice_id IN (SELECT id FROM invoices WHERE user_id = $${params.length + 1}))
      `;
      params.push(userId);
    }

    const query = `
      SELECT
        COUNT(*) FILTER (WHERE status IN ('refunded', 'partially_refunded'))::float / COUNT(*) as refund_rate
      FROM payments
      ${whereClause}
    `;

    const result = await this.db.query(query, params);
    return parseFloat(result.rows[0].refund_rate) || 0;
  }
}