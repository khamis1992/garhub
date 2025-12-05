import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../config/logger';

export interface Invoice {
  id: string;
  invoiceNumber: string;
  orderId?: string;
  userId?: string;
  tenantId?: string;
  guestEmail?: string;
  type: InvoiceType;
  currency: string;
  exchangeRate: number;
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  discountAmount: number;
  totalAmount: number;
  paidAmount: number;
  dueAmount: number;
  dueDate?: Date;
  status: InvoiceStatus;
  billingAddressId?: string;
  paymentTerms?: string;
  notes?: string;
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export type InvoiceType = 'sales' | 'proforma' | 'credit_note' | 'debit_note' | 'recurring';
export type InvoiceStatus = 'draft' | 'sent' | 'viewed' | 'paid' | 'overdue' | 'cancelled' | 'refunded';

export interface InvoiceItem {
  id: string;
  invoiceId: string;
  orderId?: string;
  orderItemId?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  unitTax?: number;
  lineTotal: number;
  lineTax: number;
  lineTotalWithTax: number;
  itemType: InvoiceItemType;
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export type InvoiceItemType = 'part' | 'shipping' | 'tax' | 'discount' | 'fee' | 'other';

export interface InvoicePayment {
  id: string;
  invoiceId: string;
  paymentId: string;
  amount: number;
  paymentReference: string;
  appliedAt: Date;
  notes?: string;
  createdAt: Date;
}

export interface CreateInvoiceRequest {
  orderId?: string;
  userId?: string;
  tenantId?: string;
  guestEmail?: string;
  type: InvoiceType;
  currency: string;
  dueDate?: Date;
  billingAddressId?: string;
  paymentTerms?: string;
  items: CreateInvoiceItemRequest[];
  notes?: string;
  metadata?: Record<string, any>;
}

export interface CreateInvoiceItemRequest {
  orderItemId?: string;
  description: string;
  quantity: number;
  unitPrice: number;
  unitTax?: number;
  itemType: InvoiceItemType;
  metadata?: Record<string, any>;
}

export class InvoiceModel {
  constructor(private db: Pool) {}

  async createInvoice(data: CreateInvoiceRequest): Promise<Invoice> {
    const client = await this.db.connect();

    try {
      await client.query('BEGIN');

      // Generate invoice number
      const invoiceNumber = await this.generateInvoiceNumber(client, data.type);

      // Calculate totals
      let subtotal = 0;
      let totalTax = 0;

      const invoiceQuery = `
        INSERT INTO invoices (
          id, invoice_number, order_id, user_id, tenant_id, guest_email,
          type, currency, exchange_rate, subtotal, tax_amount,
          shipping_amount, discount_amount, total_amount, paid_amount,
          due_amount, due_date, status, billing_address_id,
          payment_terms, notes, metadata
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, $11,
          $12, $13, $14, $15,
          $16, $17, $18, $19,
          $20, $21, $22
        )
        RETURNING *
      `;

      const invoiceId = uuidv4();

      const invoiceResult = await client.query(invoiceQuery, [
        invoiceId,
        invoiceNumber,
        data.orderId || null,
        data.userId || null,
        data.tenantId || null,
        data.guestEmail || null,
        data.type,
        data.currency,
        1.0, // Exchange rate
        subtotal,
        totalTax,
        0, // Shipping amount (separate line item)
        0, // Discount amount (separate line item)
        0, // Will be calculated after items are added
        0, // Paid amount initially
        0, // Will be calculated after items are added
        data.dueDate || null,
        'draft' as InvoiceStatus,
        data.billingAddressId || null,
        data.paymentTerms || null,
        data.notes || null,
        data.metadata || {}
      ]);

      const invoice = invoiceResult.rows[0] as Invoice;

      // Create invoice items
      for (const item of data.items) {
        const lineTotal = item.unitPrice * item.quantity;
        const lineTax = (item.unitTax || 0) * item.quantity;
        const lineTotalWithTax = lineTotal + lineTax;

        if (item.itemType === 'part' || item.itemType === 'fee') {
          subtotal += lineTotal;
        }
        totalTax += lineTax;

        const itemQuery = `
          INSERT INTO invoice_items (
            id, invoice_id, order_id, order_item_id, description,
            quantity, unit_price, unit_tax, line_total, line_tax,
            line_total_with_tax, item_type, metadata
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, $8, $9, $10,
            $11, $12, $13
          )
        `;

        await client.query(itemQuery, [
          uuidv4(),
          invoiceId,
          data.orderId || null,
          item.orderItemId || null,
          item.description,
          item.quantity,
          item.unitPrice,
          item.unitTax || 0,
          lineTotal,
          lineTax,
          lineTotalWithTax,
          item.itemType,
          item.metadata || {}
        ]);
      }

      // Update invoice totals
      const totalAmount = subtotal + totalTax;
      const dueAmount = totalAmount;

      await client.query(`
        UPDATE invoices
        SET subtotal = $1, tax_amount = $2, total_amount = $3,
            due_amount = $4, updated_at = NOW()
        WHERE id = $5
      `, [subtotal, totalTax, totalAmount, dueAmount, invoiceId]);

      await client.query('COMMIT');

      // Update invoice object with calculated totals
      invoice.subtotal = subtotal;
      invoice.taxAmount = totalTax;
      invoice.totalAmount = totalAmount;
      invoice.dueAmount = dueAmount;

      logger.info('Invoice created successfully', { invoiceId, invoiceNumber, orderId: data.orderId });

      return invoice;

    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Error creating invoice', { error: error.message, data });
      throw error;
    } finally {
      client.release();
    }
  }

  async getInvoiceById(invoiceId: string, userId?: string): Promise<Invoice | null> {
    const query = `
      SELECT * FROM invoices
      WHERE id = $1 ${userId ? 'AND (user_id = $2 OR tenant_id IN (SELECT tenant_id FROM users WHERE id = $2))' : ''}
    `;

    const result = await this.db.query(query, userId ? [invoiceId, userId] : [invoiceId]);
    return result.rows[0] || null;
  }

  async getInvoiceByNumber(invoiceNumber: string, userId?: string): Promise<Invoice | null> {
    const query = `
      SELECT * FROM invoices
      WHERE invoice_number = $1 ${userId ? 'AND (user_id = $2 OR tenant_id IN (SELECT tenant_id FROM users WHERE id = $2))' : ''}
    `;

    const result = await this.db.query(query, userId ? [invoiceNumber, userId] : [invoiceNumber]);
    return result.rows[0] || null;
  }

  async getInvoicesByOrder(orderId: string): Promise<Invoice[]> {
    const query = `
      SELECT * FROM invoices
      WHERE order_id = $1
      ORDER BY created_at DESC
    `;
    const result = await this.db.query(query, [orderId]);
    return result.rows as Invoice[];
  }

  async getInvoicesByUser(
    userId: string,
    options: {
      status?: InvoiceStatus;
      type?: InvoiceType;
      limit?: number;
      offset?: number;
      startDate?: Date;
      endDate?: Date;
    } = {}
  ): Promise<{ invoices: Invoice[]; total: number }> {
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
    const countQuery = `SELECT COUNT(*) FROM invoices ${whereClause}`;
    const countResult = await this.db.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    // Get invoices
    const query = `
      SELECT * FROM invoices
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    params.push(limit, offset);

    const result = await this.db.query(query, params);

    return {
      invoices: result.rows as Invoice[],
      total
    };
  }

  async updateInvoiceStatus(
    invoiceId: string,
    status: InvoiceStatus,
    notes?: string
  ): Promise<void> {
    const query = `
      UPDATE invoices
      SET status = $1, updated_at = NOW(), notes = COALESCE($2, notes)
      WHERE id = $3
    `;

    await this.db.query(query, [status, notes, invoiceId]);

    logger.info('Invoice status updated', { invoiceId, status });
  }

  async applyPayment(
    invoiceId: string,
    paymentId: string,
    amount: number,
    paymentReference: string,
    notes?: string
  ): Promise<void> {
    const client = await this.db.connect();

    try {
      await client.query('BEGIN');

      // Get invoice details
      const invoice = await this.getInvoiceById(invoiceId);
      if (!invoice) {
        throw new Error('Invoice not found');
      }

      // Add payment record
      const paymentQuery = `
        INSERT INTO invoice_payments (
          id, invoice_id, payment_id, amount, payment_reference, notes
        ) VALUES ($1, $2, $3, $4, $5, $6)
      `;

      await client.query(paymentQuery, [
        uuidv4(),
        invoiceId,
        paymentId,
        amount,
        paymentReference,
        notes || null
      ]);

      // Update invoice totals
      const newPaidAmount = invoice.paidAmount + amount;
      const newDueAmount = invoice.totalAmount - newPaidAmount;
      const newStatus = newDueAmount <= 0 ? 'paid' : (newStatus === 'draft' ? 'sent' : invoice.status);

      await client.query(`
        UPDATE invoices
        SET paid_amount = $1, due_amount = $2, status = $3, updated_at = NOW()
        WHERE id = $4
      `, [newPaidAmount, newDueAmount, newStatus, invoiceId]);

      await client.query('COMMIT');

      logger.info('Payment applied to invoice', {
        invoiceId,
        paymentId,
        amount,
        paymentReference,
        newPaidAmount,
        newDueAmount
      });

    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Error applying payment to invoice', { error: error.message, invoiceId, paymentId });
      throw error;
    } finally {
      client.release();
    }
  }

  async getInvoiceItems(invoiceId: string): Promise<InvoiceItem[]> {
    const query = 'SELECT * FROM invoice_items WHERE invoice_id = $1 ORDER BY created_at';
    const result = await this.db.query(query, [invoiceId]);
    return result.rows as InvoiceItem[];
  }

  async getInvoicePayments(invoiceId: string): Promise<InvoicePayment[]> {
    const query = `
      SELECT * FROM invoice_payments
      WHERE invoice_id = $1
      ORDER BY applied_at DESC
    `;
    const result = await this.db.query(query, [invoiceId]);
    return result.rows as InvoicePayment[];
  }

  async getOverdueInvoices(daysPastDue: number = 30): Promise<Invoice[]> {
    const query = `
      SELECT * FROM invoices
      WHERE status IN ('sent', 'viewed')
        AND due_date < NOW() - INTERVAL '${daysPastDue} days'
      ORDER BY due_date ASC
    `;
    const result = await this.db.query(query);
    return result.rows as Invoice[];
  }

  async generateProformaInvoice(orderId: string): Promise<Invoice> {
    // Get order details
    const orderQuery = 'SELECT * FROM orders WHERE id = $1';
    const orderResult = await this.db.query(orderQuery, [orderId]);
    const order = orderResult.rows[0];

    if (!order) {
      throw new Error('Order not found');
    }

    // Get order items
    const itemsQuery = 'SELECT * FROM order_items WHERE order_id = $1';
    const itemsResult = await this.db.query(itemsQuery, [orderId]);
    const orderItems = itemsResult.rows;

    // Create invoice items from order items
    const invoiceItems = orderItems.map((item: any) => ({
      orderItemId: item.id,
      description: `${item.part_name} (${item.part_number})`,
      quantity: item.quantity,
      unitPrice: item.unit_price,
      unitTax: item.unit_tax,
      itemType: 'part' as InvoiceItemType,
      metadata: {
        partId: item.part_id,
        brandName: item.brand_name,
        supplierName: item.supplier_name
      }
    }));

    // Add shipping item if applicable
    if (order.shipping_amount > 0) {
      invoiceItems.push({
        description: 'Shipping and Handling',
        quantity: 1,
        unitPrice: order.shipping_amount,
        unitTax: 0,
        itemType: 'shipping' as InvoiceItemType
      });
    }

    // Create proforma invoice
    const proformaData: CreateInvoiceRequest = {
      orderId,
      userId: order.user_id,
      tenantId: order.tenant_id,
      guestEmail: order.guest_email,
      type: 'proforma',
      currency: order.currency,
      dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      billingAddressId: order.billing_address_id,
      paymentTerms: order.payment_terms,
      items: invoiceItems,
      notes: 'Proforma Invoice - Subject to confirmation and final pricing',
      metadata: {
        orderNumber: order.order_number,
        generatedFrom: 'order'
      }
    };

    return this.createInvoice(proformaData);
  }

  private async generateInvoiceNumber(client: PoolClient, type: InvoiceType): Promise<string> {
    const prefixes = {
      sales: 'INV',
      proforma: 'PRO',
      credit_note: 'CRN',
      debit_note: 'DBN',
      recurring: 'REC'
    };

    const prefix = prefixes[type];
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    const result = await client.query(
      "SELECT nextval('invoice_number_seq') as seq"
    );
    const sequence = result.rows[0].seq.toString().padStart(6, '0');

    return `${prefix}${date}${sequence}`;
  }
}