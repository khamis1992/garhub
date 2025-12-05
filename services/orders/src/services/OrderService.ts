import { OrderModel, Order, CreateOrderRequest, OrderItem } from '../models/Order';
import { InventoryService } from './InventoryService';
import { NotificationService } from './NotificationService';
import { PaymentService } from './PaymentService';
import { InvoiceService } from './InvoiceService';
import { logger } from '../config/logger';
import { EventEmitter } from 'events';

export interface OrderProcessingOptions {
  validateInventory?: boolean;
  reserveInventory?: boolean;
  processPayment?: boolean;
  generateInvoice?: boolean;
  sendNotifications?: boolean;
}

export class OrderService extends EventEmitter {
  constructor(
    private orderModel: OrderModel,
    private inventoryService: InventoryService,
    private notificationService: NotificationService,
    private paymentService: PaymentService,
    private invoiceService: InvoiceService
  ) {
    super();
    this.setupEventListeners();
  }

  async createOrder(
    data: CreateOrderRequest,
    options: OrderProcessingOptions = {}
  ): Promise<Order> {
    const {
      validateInventory = true,
      reserveInventory = true,
      processPayment = false,
      generateInvoice = false,
      sendNotifications = true
    } = options;

    try {
      logger.info('Starting order creation', {
        userId: data.userId,
        itemCount: data.items.length,
        options
      });

      // Validate inventory if required
      if (validateInventory) {
        await this.validateOrderItems(data.items);
      }

      // Create the order
      const order = await this.orderModel.createOrder(data);

      // Reserve inventory if required
      if (reserveInventory) {
        await this.reserveOrderItems(order.id, data.items);
      }

      // Process payment if required and payment method provided
      if (processPayment && data.paymentMethod) {
        // Payment processing will be handled by the payment service
        this.emit('payment-required', { order, paymentMethod: data.paymentMethod });
      }

      // Generate invoice if required
      if (generateInvoice) {
        const invoice = await this.invoiceService.generateProformaInvoice(order.id);
        this.emit('invoice-generated', { order, invoice });
      }

      // Send notifications
      if (sendNotifications) {
        await this.sendOrderNotifications(order);
      }

      // Update order status
      await this.orderModel.updateOrderStatus(
        order.id,
        'confirmed',
        'Order confirmed and processing started',
        undefined,
        undefined,
        true
      );

      // Emit order created event
      this.emit('order-created', { order, options });

      logger.info('Order created successfully', {
        orderId: order.id,
        orderNumber: order.orderNumber
      });

      return order;

    } catch (error) {
      logger.error('Error creating order', { error: error.message, data });
      this.emit('order-creation-failed', { data, error });
      throw error;
    }
  }

  async getOrderById(orderId: string, userId?: string): Promise<Order | null> {
    const order = await this.orderModel.getOrderById(orderId, userId);

    if (order) {
      // Check if order needs status updates based on items
      await this.updateOrderStatusFromItems(order);
    }

    return order;
  }

  async getOrdersByUser(
    userId: string,
    options: {
      status?: string;
      limit?: number;
      offset?: number;
      startDate?: Date;
      endDate?: Date;
    } = {}
  ): Promise<{ orders: Order[]; total: number }> {
    return this.orderModel.getOrdersByUser(userId, options);
  }

  async updateOrderStatus(
    orderId: string,
    status: string,
    reason?: string,
    notes?: string,
    changedBy?: string
  ): Promise<void> {
    await this.orderModel.updateOrderStatus(
      orderId,
      status as any,
      reason,
      notes,
      changedBy
    );

    const order = await this.orderModel.getOrderById(orderId);
    if (order) {
      this.emit('order-status-updated', { order, status, reason, changedBy });
      await this.sendOrderStatusNotification(order, status, reason);
    }
  }

  async processOrderShipment(
    orderId: string,
    carrier: string,
    trackingNumber: string,
    items?: { orderItemId: string; quantity: number }[]
  ): Promise<void> {
    const client = await (this.orderModel as any).db.connect();

    try {
      await client.query('BEGIN');

      // Update order with shipping information
      await client.query(`
        UPDATE orders
        SET shipping_carrier = $1, tracking_number = $2,
            fulfillment_status = 'shipped', shipped_at = NOW(), updated_at = NOW()
        WHERE id = $3
      `, [carrier, trackingNumber, orderId]);

      // Update specific items if provided
      if (items && items.length > 0) {
        for (const item of items) {
          await client.query(`
            UPDATE order_items
            SET fulfillment_status = 'shipped', updated_at = NOW()
            WHERE id = $1
          `, [item.orderItemId]);

          // Release inventory reservation and decrease stock
          await this.inventoryService.releaseReservation(
            item.orderItemId,
            item.quantity
          );
        }
      } else {
        // Update all items in the order
        await client.query(`
          UPDATE order_items
          SET fulfillment_status = 'shipped', updated_at = NOW()
          WHERE order_id = $1
        `, [orderId]);

        // Get order items to release reservations
        const orderItems = await this.orderModel.getOrderItems(orderId);
        for (const item of orderItems) {
          await this.inventoryService.releaseReservation(
            item.id,
            item.quantity
          );
        }
      }

      await client.query('COMMIT');

      const order = await this.orderModel.getOrderById(orderId);
      if (order) {
        await this.orderModel.updateOrderStatus(
          orderId,
          'shipped',
          'Order shipped with tracking',
          `Carrier: ${carrier}, Tracking: ${trackingNumber}`,
          undefined,
          true
        );

        this.emit('order-shipped', { order, carrier, trackingNumber, items });
        await this.sendShipmentNotification(order, carrier, trackingNumber);
      }

    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Error processing order shipment', { error: error.message, orderId });
      throw error;
    } finally {
      client.release();
    }
  }

  async processOrderDelivery(
    orderId: string,
    deliveredAt?: Date,
    items?: { orderItemId: string; quantity: number }[]
  ): Promise<void> {
    const client = await (this.orderModel as any).db.connect();

    try {
      await client.query('BEGIN');

      const deliveryDate = deliveredAt || new Date();

      // Update order
      await client.query(`
        UPDATE orders
        SET fulfillment_status = 'delivered', delivered_at = $1, updated_at = NOW()
        WHERE id = $2
      `, [deliveryDate, orderId]);

      // Update specific items if provided
      if (items && items.length > 0) {
        for (const item of items) {
          await client.query(`
            UPDATE order_items
            SET fulfillment_status = 'delivered', updated_at = NOW()
            WHERE id = $1
          `, [item.orderItemId]);
        }
      } else {
        // Update all items in the order
        await client.query(`
          UPDATE order_items
          SET fulfillment_status = 'delivered', updated_at = NOW()
          WHERE order_id = $1
        `, [orderId]);
      }

      await client.query('COMMIT');

      const order = await this.orderModel.getOrderById(orderId);
      if (order) {
        await this.orderModel.updateOrderStatus(
          orderId,
          'delivered',
          'Order delivered successfully',
          undefined,
          undefined,
          true
        );

        this.emit('order-delivered', { order, deliveredAt: deliveryDate, items });
        await this.sendDeliveryNotification(order, deliveryDate);
      }

    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Error processing order delivery', { error: error.message, orderId });
      throw error;
    } finally {
      client.release();
    }
  }

  async cancelOrder(
    orderId: string,
    reason: string,
    cancelledBy: string,
    refundAmount?: number
  ): Promise<void> {
    const client = await (this.orderModel as any).db.connect();

    try {
      await client.query('BEGIN');

      const order = await this.orderModel.getOrderById(orderId);
      if (!order) {
        throw new Error('Order not found');
      }

      // Check if order can be cancelled
      if (['shipped', 'delivered'].includes(order.status)) {
        throw new Error('Order cannot be cancelled after shipping');
      }

      // Update order status
      await this.orderModel.updateOrderStatus(
        orderId,
        'cancelled',
        reason,
        undefined,
        cancelledBy
      );

      // Release inventory reservations
      const orderItems = await this.orderModel.getOrderItems(orderId);
      for (const item of orderItems) {
        await this.inventoryService.releaseReservation(item.id, item.quantity);
      }

      // Process refund if applicable
      if (refundAmount && refundAmount > 0) {
        // Get payments for this order
        const payments = await this.paymentService.getPaymentsByOrder(orderId);
        for (const payment of payments) {
          if (payment.status === 'captured') {
            await this.paymentService.processRefund({
              paymentId: payment.id,
              amount: Math.min(refundAmount, payment.amount - (payment.refundAmount || 0)),
              reason: reason
            });
          }
        }
      }

      await client.query('COMMIT');

      this.emit('order-cancelled', { order, reason, cancelledBy, refundAmount });
      await this.sendOrderCancellationNotification(order, reason);

      logger.info('Order cancelled successfully', {
        orderId,
        orderNumber: order.orderNumber,
        reason,
        cancelledBy,
        refundAmount
      });

    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Error cancelling order', { error: error.message, orderId });
      throw error;
    } finally {
      client.release();
    }
  }

  async getOrderAnalytics(
    userId?: string,
    options: {
      startDate: Date;
      endDate: Date;
    }
  ): Promise<{
    totalOrders: number;
    totalRevenue: number;
    averageOrderValue: number;
    orderStatusBreakdown: Record<string, number>;
    topProducts: Array<{
      partId: string;
      partName: string;
      quantity: number;
      revenue: number;
    }>;
    monthlyTrends: Array<{
      month: string;
      orders: number;
      revenue: number;
    }>;
  }> {
    const { startDate, endDate } = options;

    // This would require more complex queries - simplified for now
    const orderStats = await this.orderModel.getOrdersByUser(
      userId || 'system',
      { startDate, endDate, limit: 10000 }
    );

    const orders = orderStats.orders;

    return {
      totalOrders: orders.length,
      totalRevenue: orders.reduce((sum, order) => sum + order.totalAmount, 0),
      averageOrderValue: orders.length > 0 ? orders.reduce((sum, order) => sum + order.totalAmount, 0) / orders.length : 0,
      orderStatusBreakdown: orders.reduce((acc, order) => {
        acc[order.status] = (acc[order.status] || 0) + 1;
        return acc;
      }, {} as Record<string, number>),
      topProducts: [], // Would require joining with order_items and parts
      monthlyTrends: [] // Would require grouping by month
    };
  }

  private async validateOrderItems(items: CreateOrderRequest['items']): Promise<void> {
    for (const item of items) {
      const availability = await this.inventoryService.getListingAvailability(item.listingId);

      if (!availability || availability.availableQuantity < item.quantity) {
        throw new Error(
          `Insufficient inventory for item ${item.partName}. Available: ${availability?.availableQuantity || 0}, Required: ${item.quantity}`
        );
      }

      // Check if price is still valid (could be out of stock or price changed)
      if (availability && availability.unitPrice !== item.unitPrice) {
        logger.warn('Price difference detected', {
          listingId: item.listingId,
          expectedPrice: item.unitPrice,
          currentPrice: availability.unitPrice
        });
      }
    }
  }

  private async reserveOrderItems(orderId: string, items: CreateOrderRequest['items']): Promise<void> {
    for (const item of items) {
      await this.inventoryService.reserveInventory(
        item.listingId,
        item.quantity,
        orderId,
        'Order reservation'
      );
    }
  }

  private async updateOrderStatusFromItems(order: Order): Promise<void> {
    const items = await this.orderModel.getOrderItems(order.id);

    // Check if all items are delivered
    const allDelivered = items.every(item => item.fulfillmentStatus === 'delivered');
    const allShipped = items.every(item => item.fulfillmentStatus === 'shipped' || item.fulfillmentStatus === 'delivered');
    const anyShipped = items.some(item => item.fulfillmentStatus === 'shipped' || item.fulfillmentStatus === 'delivered');

    // Update order status based on item fulfillment
    if (allDelivered && order.status !== 'delivered') {
      await this.orderModel.updateOrderStatus(
        order.id,
        'delivered',
        'All order items delivered',
        undefined,
        undefined,
        true
      );
    } else if (allShipped && order.status !== 'shipped') {
      await this.orderModel.updateOrderStatus(
        order.id,
        'shipped',
        'All order items shipped',
        undefined,
        undefined,
        true
      );
    }
  }

  private async sendOrderNotifications(order: Order): Promise<void> {
    // Send order confirmation
    await this.notificationService.sendOrderConfirmation(order);
  }

  private async sendOrderStatusNotification(
    order: Order,
    status: string,
    reason?: string
  ): Promise<void> {
    await this.notificationService.sendOrderStatusUpdate(order, status, reason);
  }

  private async sendShipmentNotification(
    order: Order,
    carrier: string,
    trackingNumber: string
  ): Promise<void> {
    await this.notificationService.sendShipmentNotification(order, carrier, trackingNumber);
  }

  private async sendDeliveryNotification(order: Order, deliveredAt: Date): Promise<void> {
    await this.notificationService.sendDeliveryNotification(order, deliveredAt);
  }

  private async sendOrderCancellationNotification(
    order: Order,
    reason: string
  ): Promise<void> {
    await this.notificationService.sendOrderCancellationNotification(order, reason);
  }

  private setupEventListeners(): void {
    // Listen for payment events
    this.on('payment-processed', (data) => {
      logger.info('Payment processed event received', data);
      // Update order payment status
    });

    // Listen for inventory events
    this.on('inventory-updated', (data) => {
      logger.info('Inventory updated event received', data);
      // Check if order items are affected
    });
  }
}