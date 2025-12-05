import { Request, Response } from 'express';
import { OrderService } from '../services/OrderService';
import { CreateOrderRequest, OrderProcessingOptions } from '../models/Order';
import { logger } from '../config/logger';
import { validationResult } from 'express-validator';

export class OrderController {
  constructor(private orderService: OrderService) {}

  async createOrder(req: Request, res: Response): Promise<void> {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: errors.array()
          }
        });
        return;
      }

      const orderData: CreateOrderRequest = req.body;
      const userId = req.user?.id;
      const tenantId = req.user?.tenantId;

      // Add user context
      orderData.userId = orderData.userId || userId;
      orderData.tenantId = orderData.tenantId || tenantId;

      // Get processing options from query parameters
      const options: OrderProcessingOptions = {
        validateInventory: req.query.validateInventory !== 'false',
        reserveInventory: req.query.reserveInventory !== 'false',
        processPayment: req.query.processPayment === 'true',
        generateInvoice: req.query.generateInvoice === 'true',
        sendNotifications: req.query.sendNotifications !== 'false'
      };

      const order = await this.orderService.createOrder(orderData, options);

      res.status(201).json({
        success: true,
        data: order,
        meta: {
          timestamp: new Date().toISOString()
        }
      });

    } catch (error) {
      logger.error('Error creating order', { error: error.message, userId: req.user?.id });
      res.status(500).json({
        success: false,
        error: {
          code: 'ORDER_CREATION_FAILED',
          message: 'Failed to create order'
        }
      });
    }
  }

  async getOrder(req: Request, res: Response): Promise<void> {
    try {
      const { orderId } = req.params;
      const userId = req.user?.id;

      const order = await this.orderService.getOrderById(orderId, userId);

      if (!order) {
        res.status(404).json({
          success: false,
          error: {
            code: 'ORDER_NOT_FOUND',
            message: 'Order not found'
          }
        });
        return;
      }

      res.json({
        success: true,
        data: order
      });

    } catch (error) {
      logger.error('Error fetching order', { error: error.message, orderId: req.params.orderId });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_ORDER_FAILED',
          message: 'Failed to fetch order'
        }
      });
    }
  }

  async getOrderByNumber(req: Request, res: Response): Promise<void> {
    try {
      const { orderNumber } = req.params;
      const userId = req.user?.id;

      const order = await this.orderService.getOrderByNumber(orderNumber, userId);

      if (!order) {
        res.status(404).json({
          success: false,
          error: {
            code: 'ORDER_NOT_FOUND',
            message: 'Order not found'
          }
        });
        return;
      }

      res.json({
        success: true,
        data: order
      });

    } catch (error) {
      logger.error('Error fetching order by number', { error: error.message, orderNumber: req.params.orderNumber });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_ORDER_FAILED',
          message: 'Failed to fetch order'
        }
      });
    }
  }

  async getOrders(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      const {
        status,
        limit = '50',
        offset = '0',
        startDate,
        endDate
      } = req.query;

      const orders = await this.orderService.getOrdersByUser(userId!, {
        status: status as string,
        limit: parseInt(limit as string),
        offset: parseInt(offset as string),
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined
      });

      res.json({
        success: true,
        data: orders.orders,
        meta: {
          total: orders.total,
          limit: parseInt(limit as string),
          offset: parseInt(offset as string),
          hasMore: orders.total > parseInt(offset as string) + orders.orders.length
        }
      });

    } catch (error) {
      logger.error('Error fetching orders', { error: error.message, userId: req.user?.id });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_ORDERS_FAILED',
          message: 'Failed to fetch orders'
        }
      });
    }
  }

  async updateOrderStatus(req: Request, res: Response): Promise<void> {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: errors.array()
          }
        });
        return;
      }

      const { orderId } = req.params;
      const { status, reason, notes } = req.body;
      const changedBy = req.user?.id;

      await this.orderService.updateOrderStatus(orderId, status, reason, notes, changedBy);

      res.json({
        success: true,
        message: 'Order status updated successfully'
      });

    } catch (error) {
      logger.error('Error updating order status', { error: error.message, orderId: req.params.orderId });
      res.status(500).json({
        success: false,
        error: {
          code: 'UPDATE_ORDER_STATUS_FAILED',
          message: 'Failed to update order status'
        }
      });
    }
  }

  async processShipment(req: Request, res: Response): Promise<void> {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: errors.array()
          }
        });
        return;
      }

      const { orderId } = req.params;
      const { carrier, trackingNumber, items } = req.body;

      await this.orderService.processOrderShipment(orderId, carrier, trackingNumber, items);

      res.json({
        success: true,
        message: 'Order shipment processed successfully'
      });

    } catch (error) {
      logger.error('Error processing order shipment', { error: error.message, orderId: req.params.orderId });
      res.status(500).json({
        success: false,
        error: {
          code: 'PROCESS_SHIPMENT_FAILED',
          message: 'Failed to process order shipment'
        }
      });
    }
  }

  async processDelivery(req: Request, res: Response): Promise<void> {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: errors.array()
          }
        });
        return;
      }

      const { orderId } = req.params;
      const { deliveredAt, items } = req.body;

      await this.orderService.processOrderDelivery(
        orderId,
        deliveredAt ? new Date(deliveredAt) : undefined,
        items
      );

      res.json({
        success: true,
        message: 'Order delivery processed successfully'
      });

    } catch (error) {
      logger.error('Error processing order delivery', { error: error.message, orderId: req.params.orderId });
      res.status(500).json({
        success: false,
        error: {
          code: 'PROCESS_DELIVERY_FAILED',
          message: 'Failed to process order delivery'
        }
      });
    }
  }

  async cancelOrder(req: Request, res: Response): Promise<void> {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: errors.array()
          }
        });
        return;
      }

      const { orderId } = req.params;
      const { reason, refundAmount } = req.body;
      const cancelledBy = req.user?.id;

      await this.orderService.cancelOrder(orderId, reason, cancelledBy!, refundAmount);

      res.json({
        success: true,
        message: 'Order cancelled successfully'
      });

    } catch (error) {
      logger.error('Error cancelling order', { error: error.message, orderId: req.params.orderId });
      res.status(500).json({
        success: false,
        error: {
          code: 'CANCEL_ORDER_FAILED',
          message: 'Failed to cancel order'
        }
      });
    }
  }

  async getOrderAnalytics(req: Request, res: Response): Promise<void> {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: errors.array()
          }
        });
        return;
      }

      const { startDate, endDate } = req.query;
      const userId = req.user?.role === 'admin' ? undefined : req.user?.id;

      const analytics = await this.orderService.getOrderAnalytics(userId, {
        startDate: new Date(startDate as string),
        endDate: new Date(endDate as string)
      });

      res.json({
        success: true,
        data: analytics
      });

    } catch (error) {
      logger.error('Error fetching order analytics', { error: error.message });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_ANALYTICS_FAILED',
          message: 'Failed to fetch order analytics'
        }
      });
    }
  }
}