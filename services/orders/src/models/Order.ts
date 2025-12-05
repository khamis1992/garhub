import { Pool, PoolClient } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { logger } from '../config/logger';

export interface Order {
  id: string;
  orderNumber: string;
  userId?: string;
  tenantId?: string;
  guestEmail?: string;
  orderType: OrderType;
  orderSource: OrderSource;
  currency: string;
  exchangeRate: number;
  subtotal: number;
  taxAmount: number;
  shippingAmount: number;
  discountAmount: number;
  totalAmount: number;
  purchaseOrderNumber?: string;
  paymentTerms?: string;
  deliveryTerms?: string;
  shippingAddressId?: string;
  billingAddressId?: string;
  shippingMethod?: ShippingMethod;
  shippingCarrier?: string;
  trackingNumber?: string;
  status: OrderStatus;
  priority: OrderPriority;
  paymentStatus: PaymentStatus;
  paymentMethod?: PaymentMethod;
  paidAt?: Date;
  fulfillmentStatus: FulfillmentStatus;
  shippedAt?: Date;
  deliveredAt?: Date;
  notes?: string;
  customerNotes?: string;
  internalNotes?: string;
  metadata: Record<string, any>;
  createdAt: Date;
  updatedAt: Date;
}

export type OrderType = 'standard' | 'bulk' | 'subscription' | 'rfq' | 'quote_to_order';
export type OrderSource = 'web' | 'mobile' | 'api' | 'phone' | 'email' | 'pos';
export type OrderStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded' | 'returned';
export type OrderPriority = 'low' | 'normal' | 'high' | 'urgent';
export type PaymentStatus = 'pending' | 'authorized' | 'captured' | 'failed' | 'refunded' | 'partially_refunded';
export type PaymentMethod = 'credit_card' | 'debit_card' | 'apple_pay' | 'google_pay' | 'stc_pay' | 'knet' | 'bank_transfer' | 'cash_on_delivery';
export type FulfillmentStatus = 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'returned';

export interface ShippingMethod {
  id: string;
  name: string;
  description: string;
  cost: number;
  estimatedDays: number;
}

export interface CreateOrderRequest {
  userId?: string;
  tenantId?: string;
  guestEmail?: string;
  orderType: OrderType;
  orderSource: OrderSource;
  currency: string;
  items: CreateOrderItemRequest[];
  shippingAddressId?: string;
  billingAddressId?: string;
  shippingMethodId?: string;
  purchaseOrderNumber?: string;
  paymentTerms?: string;
  deliveryTerms?: string;
  paymentMethod?: PaymentMethod;
  notes?: string;
  customerNotes?: string;
  metadata?: Record<string, any>;
}

export interface CreateOrderItemRequest {
  listingId: string;
  partId: string;
  partName: string;
  partNumber: string;
  brandName?: string;
  sku?: string;
  listingTitle?: string;
  unitPrice: number;
  quantity: number;
  unitTax?: number;
  unitShipping?: number;
  unitDiscount?: number;
  vehicleInfo?: Record<string, any>;
  compatibilityNotes?: string;
  supplierId?: string;
  supplierName?: string;
  warrantyApplies?: boolean;
  warrantyPeriodMonths?: number;
}

export interface OrderItem {
  id: string;
  orderId: string;
  listingId: string;
  partId: string;
  partName: string;
  partNumber: string;
  brandName?: string;
  sku?: string;
  listingTitle?: string;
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
  status: OrderItemStatus;
  fulfillmentStatus: FulfillmentStatus;
  supplierId?: string;
  supplierName?: string;
  vehicleInfo?: Record<string, any>;
  compatibilityNotes?: string;
  warrantyApplies: boolean;
  warrantyPeriodMonths?: number;
  returnEligible: boolean;
  returnDeadline?: Date;
  metadata: Record<string, any>;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export type OrderItemStatus = 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'refunded' | 'returned';

export interface OrderStatusHistory {
  id: string;
  orderId: string;
  fromStatus?: OrderStatus;
  toStatus: OrderStatus;
  reason?: string;
  notes?: string;
  changedBy?: string;
  systemGenerated: boolean;
  createdAt: Date;
}

export class OrderModel {
  constructor(private db: Pool) {}

  async createOrder(data: CreateOrderRequest): Promise<Order> {
    const client = await this.db.connect();

    try {
      await client.query('BEGIN');

      // Generate order number
      const orderNumber = await this.generateOrderNumber(client);

      // Calculate totals
      let subtotal = 0;
      let totalTax = 0;
      let totalShipping = 0;
      let totalDiscount = 0;

      // Create order
      const orderQuery = `
        INSERT INTO orders (
          id, order_number, user_id, tenant_id, guest_email, order_type, order_source,
          currency, exchange_rate, subtotal, tax_amount, shipping_amount, discount_amount,
          total_amount, purchase_order_number, payment_terms, delivery_terms,
          shipping_address_id, billing_address_id, shipping_method, shipping_carrier,
          status, priority, payment_status, payment_method, fulfillment_status,
          notes, customer_notes, internal_notes, metadata
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7,
          $8, $9, $10, $11, $12, $13,
          $14, $15, $16, $17,
          $18, $19, $20, $21,
          $22, $23, $24, $25, $26,
          $27, $28, $29, $30
        )
        RETURNING *
      `;

      const orderId = uuidv4();

      const orderResult = await client.query(orderQuery, [
        orderId,
        orderNumber,
        data.userId || null,
        data.tenantId || null,
        data.guestEmail || null,
        data.orderType,
        data.orderSource,
        data.currency,
        1.0, // Exchange rate
        subtotal,
        totalTax,
        totalShipping,
        totalDiscount,
        0, // Will be calculated after items are added
        data.purchaseOrderNumber || null,
        data.paymentTerms || null,
        data.deliveryTerms || null,
        data.shippingAddressId || null,
        data.billingAddressId || null,
        data.shippingMethodId || null,
        null, // Will be set by service
        'pending' as OrderStatus,
        'normal' as OrderPriority,
        'pending' as PaymentStatus,
        data.paymentMethod || null,
        'pending' as FulfillmentStatus,
        data.notes || null,
        data.customerNotes || null,
        null, // Internal notes are set by staff
        data.metadata || {}
      ]);

      const order = orderResult.rows[0] as Order;

      // Create order items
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
          INSERT INTO order_items (
            id, order_id, listing_id, part_id, part_name, part_number, brand_name,
            sku, listing_title, unit_price, unit_tax, unit_shipping, unit_discount,
            quantity, line_total, line_tax, line_shipping, line_discount,
            line_total_with_tax, status, fulfillment_status, supplier_id,
            supplier_name, vehicle_info, compatibility_notes, warranty_applies,
            warranty_period_months, return_eligible, metadata, notes
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7,
            $8, $9, $10, $11, $12, $13,
            $14, $15, $16, $17, $18, $19,
            $20, $21, $22, $23,
            $24, $25, $26, $27, $28,
            $29, $30, $31, $32
          )
        `;

        await client.query(itemQuery, [
          uuidv4(),
          orderId,
          item.listingId,
          item.partId,
          item.partName,
          item.partNumber,
          item.brandName || null,
          item.sku || null,
          item.listingTitle || null,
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
          'pending' as OrderItemStatus,
          'pending' as FulfillmentStatus,
          item.supplierId || null,
          item.supplierName || null,
          item.vehicleInfo || null,
          item.compatibilityNotes || null,
          item.warrantyApplies ?? true,
          item.warrantyPeriodMonths || null,
          true, // Return eligible by default
          {},
          null
        ]);
      }

      // Update order totals
      const totalAmount = subtotal + totalTax + totalShipping - totalDiscount;

      await client.query(`
        UPDATE orders
        SET subtotal = $1, tax_amount = $2, shipping_amount = $3,
            discount_amount = $4, total_amount = $5, updated_at = NOW()
        WHERE id = $6
      `, [subtotal, totalTax, totalShipping, totalDiscount, totalAmount, orderId]);

      // Create initial status history
      await this.addStatusHistory(client, orderId, null, 'pending', 'Order created', true);

      await client.query('COMMIT');

      // Update order object with calculated totals
      order.subtotal = subtotal;
      order.taxAmount = totalTax;
      order.shippingAmount = totalShipping;
      order.discountAmount = totalDiscount;
      order.totalAmount = totalAmount;

      logger.info('Order created successfully', { orderId, orderNumber, userId: data.userId });

      return order;

    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Error creating order', { error: error.message, data });
      throw error;
    } finally {
      client.release();
    }
  }

  async getOrderById(orderId: string, userId?: string): Promise<Order | null> {
    const query = `
      SELECT * FROM orders
      WHERE id = $1 ${userId ? 'AND (user_id = $2 OR tenant_id IN (SELECT tenant_id FROM users WHERE id = $2))' : ''}
    `;

    const result = await this.db.query(query, userId ? [orderId, userId] : [orderId]);
    return result.rows[0] || null;
  }

  async getOrderByNumber(orderNumber: string, userId?: string): Promise<Order | null> {
    const query = `
      SELECT * FROM orders
      WHERE order_number = $1 ${userId ? 'AND (user_id = $2 OR tenant_id IN (SELECT tenant_id FROM users WHERE id = $2))' : ''}
    `;

    const result = await this.db.query(query, userId ? [orderNumber, userId] : [orderNumber]);
    return result.rows[0] || null;
  }

  async getOrdersByUser(
    userId: string,
    options: {
      status?: OrderStatus;
      limit?: number;
      offset?: number;
      startDate?: Date;
      endDate?: Date;
    } = {}
  ): Promise<{ orders: Order[]; total: number }> {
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
    const countQuery = `SELECT COUNT(*) FROM orders ${whereClause}`;
    const countResult = await this.db.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    // Get orders
    const query = `
      SELECT * FROM orders
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    params.push(limit, offset);

    const result = await this.db.query(query, params);

    return {
      orders: result.rows as Order[],
      total
    };
  }

  async updateOrderStatus(
    orderId: string,
    status: OrderStatus,
    reason?: string,
    notes?: string,
    changedBy?: string,
    systemGenerated: boolean = false
  ): Promise<void> {
    const client = await this.db.connect();

    try {
      // Get current status
      const currentOrder = await this.getOrderById(orderId);
      if (!currentOrder) {
        throw new Error('Order not found');
      }

      await client.query('BEGIN');

      // Update order status
      await client.query(
        'UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2',
        [status, orderId]
      );

      // Add status history
      await this.addStatusHistory(
        client,
        orderId,
        currentOrder.status,
        status,
        reason,
        notes,
        changedBy,
        systemGenerated
      );

      await client.query('COMMIT');

      logger.info('Order status updated', { orderId, fromStatus: currentOrder.status, toStatus: status, changedBy });

    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Error updating order status', { error: error.message, orderId, status });
      throw error;
    } finally {
      client.release();
    }
  }

  async getOrderItems(orderId: string): Promise<OrderItem[]> {
    const query = 'SELECT * FROM order_items WHERE order_id = $1 ORDER BY created_at';
    const result = await this.db.query(query, [orderId]);
    return result.rows as OrderItem[];
  }

  async getOrderStatusHistory(orderId: string): Promise<OrderStatusHistory[]> {
    const query = `
      SELECT * FROM order_status_history
      WHERE order_id = $1
      ORDER BY created_at DESC
    `;
    const result = await this.db.query(query, [orderId]);
    return result.rows as OrderStatusHistory[];
  }

  async updateOrderItemStatus(
    itemId: string,
    status: OrderItemStatus,
    fulfillmentStatus?: FulfillmentStatus,
    notes?: string
  ): Promise<void> {
    const query = `
      UPDATE order_items
      SET status = $1, fulfillment_status = $2, updated_at = NOW(), notes = $3
      WHERE id = $4
    `;

    await this.db.query(query, [status, fulfillmentStatus || 'pending', notes, itemId]);

    logger.info('Order item status updated', { itemId, status, fulfillmentStatus });
  }

  private async generateOrderNumber(client: PoolClient): Promise<string> {
    const prefix = 'ORD';
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    // Get current sequence value
    const result = await client.query(
      "SELECT nextval('order_number_seq') as seq"
    );
    const sequence = result.rows[0].seq.toString().padStart(6, '0');

    return `${prefix}${date}${sequence}`;
  }

  private async addStatusHistory(
    client: PoolClient,
    orderId: string,
    fromStatus: OrderStatus | null,
    toStatus: OrderStatus,
    reason?: string,
    notes?: string,
    changedBy?: string,
    systemGenerated: boolean = false
  ): Promise<void> {
    const query = `
      INSERT INTO order_status_history (
        id, order_id, from_status, to_status, reason, notes, changed_by, system_generated
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `;

    await client.query(query, [
      uuidv4(),
      orderId,
      fromStatus,
      toStatus,
      reason || null,
      notes || null,
      changedBy || null,
      systemGenerated
    ]);
  }
}