import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../config/logger';

export interface Quote {
  id: string;
  quoteNumber: string;
  userId?: string;
  tenantId?: string;
  guestEmail?: string;
  title: string;
  description?: string;
  currency: string;
  exchangeRate: number;
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  discountAmount: number;
  totalAmount: number;
  validFrom: Date;
  validUntil: Date;
  status: QuoteStatus;
  type: QuoteType;
  priority: QuotePriority;
  rfqId?: string;
  shippingAddressId?: string;
  billingAddressId?: string;
  shippingMethod?: string;
  paymentTerms?: string;
  deliveryTerms?: string;
  notes?: string;
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export type QuoteStatus = 'draft' | 'submitted' | 'reviewed' | 'accepted' | 'rejected' | 'expired' | 'converted_to_order';
export type QuoteType = 'rfq_response' | 'proactive' | 'bulk' | 'contract' | 'custom';
export type QuotePriority = 'low' | 'normal' | 'high' | 'urgent';

export interface CreateQuoteRequest {
  userId?: string;
  tenantId?: string;
  guestEmail?: string;
  title: string;
  description?: string;
  currency: string;
  validFrom?: Date;
  validUntil?: Date;
  type: QuoteType;
  rfqId?: string;
  items: CreateQuoteItemRequest[];
  shippingAddressId?: string;
  billingAddressId?: string;
  shippingMethod?: string;
  paymentTerms?: string;
  deliveryTerms?: string;
  notes?: string;
  metadata?: Record<string, any>;
}

export interface CreateQuoteItemRequest {
  partId: string;
  listingId?: string;
  partName: string;
  partNumber: string;
  brandName?: string;
  sku?: string;
  description?: string;
  unitPrice: number;
  unitTax?: number;
  unitShipping?: number;
  unitDiscount?: number;
  quantity: number;
  availability: string;
  leadTimeDays?: number;
  minimumOrderQuantity?: number;
  warrantyPeriodMonths?: number;
  vehicleInfo?: Record<string, any>;
  compatibilityNotes?: string;
  supplierId?: string;
  supplierName?: string;
  manufacturer?: string;
  condition?: 'new' | 'used' | 'refurbished' | 'oem';
}

export interface QuoteItem {
  id: string;
  quoteId: string;
  partId: string;
  listingId?: string;
  partName: string;
  partNumber: string;
  brandName?: string;
  sku?: string;
  description?: string;
  unitPrice: number;
  unitTax: number;
  unitShipping: number;
  unitDiscount: number;
  quantity: number;
  lineTotal: number;
  lineTax: number;
  lineShipping: number;
  lineDiscount: number;
  lineTotalWithTax: number;
  availability: string;
  leadTimeDays?: number;
  minimumOrderQuantity?: number;
  warrantyPeriodMonths?: number;
  vehicleInfo?: Record<string, any>;
  compatibilityNotes?: string;
  supplierId?: string;
  supplierName?: string;
  manufacturer?: string;
  condition?: 'new' | 'used' | 'refurbished' | 'oem';
  metadata: Record<string, any>;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface RFQ {
  id: string;
  rfqNumber: string;
  userId?: string;
  tenantId?: string;
  guestEmail?: string;
  title: string;
  description?: string;
  currency: string;
  deadline?: Date;
  status: RFQStatus;
  priority: RFQPriority;
  shippingAddressId?: string;
  paymentTerms?: string;
  deliveryTerms?: string;
  notes?: string;
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export type RFQStatus = 'draft' | 'submitted' | 'open' | 'reviewing' | 'closed' | 'cancelled';
export type RFQPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface RFQItem {
  id: string;
  rfqId: string;
  partId: string;
  partName: string;
  partNumber: string;
  brandName?: string;
  quantity: number;
  condition?: 'new' | 'used' | 'refurbished' | 'oem';
  notes?: string;
  vehicleInfo?: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export interface Quote {
  id: string;
  quoteNumber: string;
  userId?: string;
  tenantId?: string;
  guestEmail?: string;
  title: string;
  description?: string;
  currency: string;
  exchangeRate: number;
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  discountAmount: number;
  totalAmount: number;
  validFrom: Date;
  validUntil: Date;
  status: QuoteStatus;
  type: QuoteType;
  priority: QuotePriority;
  rfqId?: string;
  shippingAddressId?: string;
  billingAddressId?: string;
  shippingMethod?: string;
  paymentTerms?: string;
  deliveryTerms?: string;
  notes?: string;
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export class QuoteModel {
  constructor(private db: Pool) {}

  async createRFQ(data: {
    userId?: string;
    tenantId?: string;
    guestEmail?: string;
    title: string;
    description?: string;
    currency: string;
    deadline?: Date;
    priority: RFQPriority;
    shippingAddressId?: string;
    paymentTerms?: string;
    deliveryTerms?: string;
    notes?: string;
    items: {
      partId: string;
      partName: string;
      partNumber: string;
      brandName?: string;
      quantity: number;
      condition?: 'new' | 'used' | 'refurbished' | 'oem';
      notes?: string;
      vehicleInfo?: Record<string, any>;
    }[];
    metadata?: Record<string, any>;
  }): Promise<RFQ> {
    const client = await this.db.connect();

    try {
      await client.query('BEGIN');

      // Generate RFQ number
      const rfqNumber = await this.generateRFQNumber(client);

      const rfqQuery = `
        INSERT INTO rfqs (
          id, rfq_number, user_id, tenant_id, guest_email, title, description,
          currency, deadline, status, priority, shipping_address_id,
          payment_terms, delivery_terms, notes, metadata
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          $8, $9, $10, $11, $12,
          $13, $14, $15, $16
        )
        RETURNING *
      `;

      const rfqId = uuidv4();

      const rfqResult = await client.query(rfqQuery, [
        rfqId,
        rfqNumber,
        data.userId || null,
        data.tenantId || null,
        data.guestEmail || null,
        data.title,
        data.description || null,
        data.currency,
        data.deadline || null,
        'open' as RFQStatus,
        data.priority,
        data.shippingAddressId || null,
        data.paymentTerms || null,
        data.deliveryTerms || null,
        data.notes || null,
        data.metadata || {}
      ]);

      const rfq = rfqResult.rows[0] as RFQ;

      // Create RFQ items
      for (const item of data.items) {
        const itemQuery = `
          INSERT INTO rfq_items (
            id, rfq_id, part_id, part_name, part_number, brand_name,
            quantity, condition, notes, vehicle_info
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        `;

        await client.query(itemQuery, [
          uuidv4(),
          rfqId,
          item.partId,
          item.partName,
          item.partNumber,
          item.brandName || null,
          item.quantity,
          item.condition || null,
          item.notes || null,
          item.vehicleInfo || null
        ]);
      }

      await client.query('COMMIT');

      logger.info('RFQ created successfully', { rfqId, rfqNumber, userId: data.userId });

      return rfq;

    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Error creating RFQ', { error: error.message, data });
      throw error;
    } finally {
      client.release();
    }
  }

  async createQuote(data: CreateQuoteRequest): Promise<Quote> {
    const client = await this.db.connect();

    try {
      await client.query('BEGIN');

      // Generate quote number
      const quoteNumber = await this.generateQuoteNumber(client);

      // Calculate totals
      let subtotal = 0;
      let totalTax = 0;
      let totalShipping = 0;
      let totalDiscount = 0;

      // Set default validity period
      const validFrom = data.validFrom || new Date();
      const validUntil = data.validUntil || new Date(validFrom.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days

      const quoteQuery = `
        INSERT INTO quotes (
          id, quote_number, user_id, tenant_id, guest_email, title, description,
          currency, exchange_rate, subtotal, tax_amount, shipping_amount, discount_amount,
          total_amount, valid_from, valid_until, status, type, priority, rfq_id,
          shipping_address_id, billing_address_id, shipping_method, payment_terms,
          delivery_terms, notes, metadata
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          $8, $9, $10, $11, $12, $13,
          $14, $15, $16, $17, $18, $19, $20,
          $21, $22, $23, $24, $25,
          $26, $27, $28
        )
        RETURNING *
      `;

      const quoteId = uuidv4();

      const quoteResult = await client.query(quoteQuery, [
        quoteId,
        quoteNumber,
        data.userId || null,
        data.tenantId || null,
        data.guestEmail || null,
        data.title,
        data.description || null,
        data.currency,
        1.0, // Exchange rate
        subtotal,
        totalTax,
        totalShipping,
        totalDiscount,
        0, // Will be calculated after items are added
        validFrom,
        validUntil,
        'draft' as QuoteStatus,
        data.type,
        'normal' as QuotePriority,
        data.rfqId || null,
        data.shippingAddressId || null,
        data.billingAddressId || null,
        data.shippingMethod || null,
        data.paymentTerms || null,
        data.deliveryTerms || null,
        data.notes || null,
        data.metadata || {}
      ]);

      const quote = quoteResult.rows[0] as Quote;

      // Create quote items
      for (const item of data.items) {
        const lineTotal = item.unitPrice * item.quantity;
        const lineTax = (item.unitTax || 0) * item.quantity;
        const lineShipping = (item.unitShipping || 0) * item.quantity;
        const lineDiscount = (item.unitDiscount || 0) * item.quantity;
        const lineTotalWithTax = lineTotal + lineTax + lineShipping - lineDiscount;

        subtotal += lineTotal;
        totalTax += lineTax;
        totalShipping += lineShipping;
        totalDiscount += lineDiscount;

        const itemQuery = `
          INSERT INTO quote_items (
            id, quote_id, part_id, listing_id, part_name, part_number, brand_name,
            sku, description, unit_price, unit_tax, unit_shipping, unit_discount,
            quantity, line_total, line_tax, line_shipping, line_discount,
            line_total_with_tax, availability, lead_time_days, minimum_order_quantity,
            warranty_period_months, vehicle_info, compatibility_notes, supplier_id,
            supplier_name, manufacturer, condition, metadata, notes
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7,
            $8, $9, $10, $11, $12, $13,
            $14, $15, $16, $17, $18, $19,
            $20, $21, $22, $23, $24,
            $25, $26, $27, $28, $29,
            $30, $31, $32
          )
        `;

        await client.query(itemQuery, [
          uuidv4(),
          quoteId,
          item.partId,
          item.listingId || null,
          item.partName,
          item.partNumber,
          item.brandName || null,
          item.sku || null,
          item.description || null,
          item.unitPrice,
          item.unitTax || 0,
          item.unitShipping || 0,
          item.unitDiscount || 0,
          item.quantity,
          lineTotal,
          lineTax,
          lineShipping,
          lineDiscount,
          lineTotalWithTax,
          item.availability,
          item.leadTimeDays || null,
          item.minimumOrderQuantity || null,
          item.warrantyPeriodMonths || null,
          item.vehicleInfo || null,
          item.compatibilityNotes || null,
          item.supplierId || null,
          item.supplierName || null,
          item.manufacturer || null,
          item.condition || null,
          {},
          null
        ]);
      }

      // Update quote totals
      const totalAmount = subtotal + totalTax + totalShipping - totalDiscount;

      await client.query(`
        UPDATE quotes
        SET subtotal = $1, tax_amount = $2, shipping_amount = $3,
            discount_amount = $4, total_amount = $5, updated_at = NOW()
        WHERE id = $6
      `, [subtotal, totalTax, totalShipping, totalDiscount, totalAmount, quoteId]);

      await client.query('COMMIT');

      // Update quote object with calculated totals
      quote.subtotal = subtotal;
      quote.taxAmount = totalTax;
      quote.shippingAmount = totalShipping;
      quote.discountAmount = totalDiscount;
      quote.totalAmount = totalAmount;

      logger.info('Quote created successfully', { quoteId, quoteNumber, userId: data.userId });

      return quote;

    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Error creating quote', { error: error.message, data });
      throw error;
    } finally {
      client.release();
    }
  }

  async getQuoteById(quoteId: string, userId?: string): Promise<Quote | null> {
    const query = `
      SELECT * FROM quotes
      WHERE id = $1 ${userId ? 'AND (user_id = $2 OR tenant_id IN (SELECT tenant_id FROM users WHERE id = $2))' : ''}
    `;

    const result = await this.db.query(query, userId ? [quoteId, userId] : [quoteId]);
    return result.rows[0] || null;
  }

  async getQuoteByNumber(quoteNumber: string, userId?: string): Promise<Quote | null> {
    const query = `
      SELECT * FROM quotes
      WHERE quote_number = $1 ${userId ? 'AND (user_id = $2 OR tenant_id IN (SELECT tenant_id FROM users WHERE id = $2))' : ''}
    `;

    const result = await this.db.query(query, userId ? [quoteNumber, userId] : [quoteNumber]);
    return result.rows[0] || null;
  }

  async getQuotesByUser(
    userId: string,
    options: {
      status?: QuoteStatus;
      type?: QuoteType;
      limit?: number;
      offset?: number;
      startDate?: Date;
      endDate?: Date;
    } = {}
  ): Promise<{ quotes: Quote[]; total: number }> {
    const {
      status,
      type,
      limit = 50,
      offset = 0,
      startDate,
      endDate
    } = options;

    let whereClause = 'WHERE user_id = $1';
    const params: any[] = [userId];
    let paramIndex = 2;

    if (status) {
      whereClause += ` AND status = $${paramIndex++}`;
      params.push(status);
    }

    if (type) {
      whereClause += ` AND type = $${paramIndex++}`;
      params.push(type);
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
    const countQuery = `SELECT COUNT(*) FROM quotes ${whereClause}`;
    const countResult = await this.db.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    // Get quotes
    const query = `
      SELECT * FROM quotes
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    params.push(limit, offset);

    const result = await this.db.query(query, params);

    return {
      quotes: result.rows as Quote[],
      total
    };
  }

  async getQuotesForRFQ(rfqId: string): Promise<Quote[]> {
    const query = `
      SELECT * FROM quotes
      WHERE rfq_id = $1
      ORDER BY created_at DESC
    `;
    const result = await this.db.query(query, [rfqId]);
    return result.rows as Quote[];
  }

  async updateQuoteStatus(
    quoteId: string,
    status: QuoteStatus,
    notes?: string,
    updatedBy?: string
  ): Promise<void> {
    const query = `
      UPDATE quotes
      SET status = $1, updated_at = NOW(), notes = COALESCE($2, notes)
      WHERE id = $3
    `;

    await this.db.query(query, [status, notes, quoteId]);

    logger.info('Quote status updated', { quoteId, status, updatedBy });
  }

  async getQuoteItems(quoteId: string): Promise<QuoteItem[]> {
    const query = 'SELECT * FROM quote_items WHERE quote_id = $1 ORDER BY created_at';
    const result = await this.db.query(query, [quoteId]);
    return result.rows as QuoteItem[];
  }

  async getRFQById(rfqId: string, userId?: string): Promise<RFQ | null> {
    const query = `
      SELECT * FROM rfqs
      WHERE id = $1 ${userId ? 'AND (user_id = $2 OR tenant_id IN (SELECT tenant_id FROM users WHERE id = $2))' : ''}
    `;

    const result = await this.db.query(query, userId ? [rfqId, userId] : [rfqId]);
    return result.rows[0] || null;
  }

  async getRFQByNumber(rfqNumber: string, userId?: string): Promise<RFQ | null> {
    const query = `
      SELECT * FROM rfqs
      WHERE rfq_number = $1 ${userId ? 'AND (user_id = $2 OR tenant_id IN (SELECT tenant_id FROM users WHERE id = $2))' : ''}
    `;

    const result = await this.db.query(query, userId ? [rfqNumber, userId] : [rfqNumber]);
    return result.rows[0] || null;
  }

  async getRFQsByUser(
    userId: string,
    options: {
      status?: RFQStatus;
      limit?: number;
      offset?: number;
      startDate?: Date;
      endDate?: Date;
    } = {}
  ): Promise<{ rfqs: RFQ[]; total: number }> {
    const {
      status,
      limit = 50,
      offset = 0,
      startDate,
      endDate
    } = options;

    let whereClause = 'WHERE user_id = $1';
    const params: any[] = [userId];
    let paramIndex = 2;

    if (status) {
      whereClause += ` AND status = $${paramIndex++}`;
      params.push(status);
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
    const countQuery = `SELECT COUNT(*) FROM rfqs ${whereClause}`;
    const countResult = await this.db.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    // Get RFQs
    const query = `
      SELECT * FROM rfqs
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    params.push(limit, offset);

    const result = await this.db.query(query, params);

    return {
      rfqs: result.rows as RFQ[],
      total
    };
  }

  async getOpenRFQs(options: {
    currency?: string;
    limit?: number;
    offset?: number;
  } = {}): Promise<{ rfqs: RFQ[]; total: number }> {
    const {
      currency,
      limit = 50,
      offset = 0
    } = options;

    let whereClause = 'WHERE status = $1 AND deadline > NOW()';
    const params: any[] = ['open'];
    let paramIndex = 2;

    if (currency) {
      whereClause += ` AND currency = $${paramIndex++}`;
      params.push(currency);
    }

    // Get total count
    const countQuery = `SELECT COUNT(*) FROM rfqs ${whereClause}`;
    const countResult = await this.db.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    // Get RFQs
    const query = `
      SELECT * FROM rfqs
      ${whereClause}
      ORDER BY priority DESC, created_at ASC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    params.push(limit, offset);

    const result = await this.db.query(query, params);

    return {
      rfqs: result.rows as RFQ[],
      total
    };
  }

  async getRFQItems(rfqId: string): Promise<RFQItem[]> {
    const query = 'SELECT * FROM rfq_items WHERE rfq_id = $1 ORDER BY created_at';
    const result = await this.db.query(query, [rfqId]);
    return result.rows as RFQItem[];
  }

  private async generateQuoteNumber(client: PoolClient): Promise<string> {
    const prefix = 'QTE';
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    const result = await client.query(
      "SELECT nextval('quote_number_seq') as seq"
    );
    const sequence = result.rows[0].seq.toString().padStart(6, '0');

    return `${prefix}${date}${sequence}`;
  }

  private async generateRFQNumber(client: PoolClient): Promise<string> {
    const prefix = 'RFQ';
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    const result = await client.query(
      "SELECT nextval('rfq_number_seq') as seq"
    );
    const sequence = result.rows[0].seq.toString().padStart(6, '0');

    return `${prefix}${date}${sequence}`;
  }
}