import { Request, Response } from 'express';
import { PaymentService } from '../services/PaymentService';
import { CreatePaymentRequest, RefundRequest, PaymentProcessingOptions } from '../models/Payment';
import { logger } from '../config/logger';
import { validationResult } from 'express-validator';
import crypto from 'crypto';

export class PaymentController {
  constructor(private paymentService: PaymentService) {}

  async processPayment(req: Request, res: Response): Promise<void> {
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

      const paymentData: CreatePaymentRequest = req.body;
      const userId = req.user?.id;

      // Add user context to customer data
      if (userId && paymentData.customerData) {
        paymentData.customerData.userId = userId;
      }

      // Get processing options from query parameters
      const options: PaymentProcessingOptions = {
        require3DSecure: req.query.require3DSecure !== 'false',
        fraudDetection: req.query.fraudDetection !== 'false',
        sendNotifications: req.query.sendNotifications !== 'false'
      };

      const payment = await this.paymentService.processPayment(paymentData, options);

      res.status(201).json({
        success: true,
        data: payment,
        meta: {
          timestamp: new Date().toISOString()
        }
      });

    } catch (error) {
      logger.error('Error processing payment', { error: error.message, userId: req.user?.id });
      res.status(500).json({
        success: false,
        error: {
          code: 'PAYMENT_PROCESSING_FAILED',
          message: 'Failed to process payment'
        }
      });
    }
  }

  async getPayment(req: Request, res: Response): Promise<void> {
    try {
      const { paymentId } = req.params;

      const payment = await this.paymentService.getPaymentById(paymentId);

      if (!payment) {
        res.status(404).json({
          success: false,
          error: {
            code: 'PAYMENT_NOT_FOUND',
            message: 'Payment not found'
          }
        });
        return;
      }

      // Check if user has access to this payment
      if (req.user?.role !== 'admin' && !await this.userHasAccessToPayment(req.user?.id, payment)) {
        res.status(403).json({
          success: false,
          error: {
            code: 'ACCESS_DENIED',
            message: 'Access denied to this payment'
          }
        });
        return;
      }

      res.json({
        success: true,
        data: payment
      });

    } catch (error) {
      logger.error('Error fetching payment', { error: error.message, paymentId: req.params.paymentId });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_PAYMENT_FAILED',
          message: 'Failed to fetch payment'
        }
      });
    }
  }

  async getPaymentByReference(req: Request, res: Response): Promise<void> {
    try {
      const { paymentReference } = req.params;

      const payment = await this.paymentService.getPaymentByReference(paymentReference);

      if (!payment) {
        res.status(404).json({
          success: false,
          error: {
            code: 'PAYMENT_NOT_FOUND',
            message: 'Payment not found'
          }
        });
        return;
      }

      // Check if user has access to this payment
      if (req.user?.role !== 'admin' && !await this.userHasAccessToPayment(req.user?.id, payment)) {
        res.status(403).json({
          success: false,
          error: {
            code: 'ACCESS_DENIED',
            message: 'Access denied to this payment'
          }
        });
        return;
      }

      res.json({
        success: true,
        data: payment
      });

    } catch (error) {
      logger.error('Error fetching payment by reference', { error: error.message, paymentReference: req.params.paymentReference });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_PAYMENT_FAILED',
          message: 'Failed to fetch payment'
        }
      });
    }
  }

  async getPayments(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      const {
        status,
        gateway,
        limit = '50',
        offset = '0',
        startDate,
        endDate
      } = req.query;

      const payments = await this.paymentService.getPaymentsByUser(userId!, {
        status: status as string,
        gateway: gateway as string,
        limit: parseInt(limit as string),
        offset: parseInt(offset as string),
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined
      });

      res.json({
        success: true,
        data: payments.payments,
        meta: {
          total: payments.total,
          limit: parseInt(limit as string),
          offset: parseInt(offset as string),
          hasMore: payments.total > parseInt(offset as string) + payments.payments.length
        }
      });

    } catch (error) {
      logger.error('Error fetching payments', { error: error.message, userId: req.user?.id });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_PAYMENTS_FAILED',
          message: 'Failed to fetch payments'
        }
      });
    }
  }

  async getPaymentsByOrder(req: Request, res: Response): Promise<void> {
    try {
      const { orderId } = req.params;

      const payments = await this.paymentService.getPaymentsByOrder(orderId);

      // Check if user has access to these payments
      if (req.user?.role !== 'admin' && !await this.userHasAccessToOrder(req.user?.id, orderId)) {
        res.status(403).json({
          success: false,
          error: {
            code: 'ACCESS_DENIED',
            message: 'Access denied to this order payments'
          }
        });
        return;
      }

      res.json({
        success: true,
        data: payments
      });

    } catch (error) {
      logger.error('Error fetching payments for order', { error: error.message, orderId: req.params.orderId });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_ORDER_PAYMENTS_FAILED',
          message: 'Failed to fetch payments for order'
        }
      });
    }
  }

  async processRefund(req: Request, res: Response): Promise<void> {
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

      const { paymentId } = req.params;
      const refundData: RefundRequest = req.body;

      // Check if user has access to this payment
      const payment = await this.paymentService.getPaymentById(paymentId);
      if (!payment) {
        res.status(404).json({
          success: false,
          error: {
            code: 'PAYMENT_NOT_FOUND',
            message: 'Payment not found'
          }
        });
        return;
      }

      if (req.user?.role !== 'admin' && !await this.userHasAccessToPayment(req.user?.id, payment)) {
        res.status(403).json({
          success: false,
          error: {
            code: 'ACCESS_DENIED',
            message: 'Access denied to this payment'
          }
        });
        return;
      }

      await this.paymentService.processRefund({
        paymentId,
        amount: refundData.amount,
        reason: refundData.reason,
        refundMethod: refundData.refundMethod,
        metadata: refundData.metadata
      });

      res.json({
        success: true,
        message: 'Refund processed successfully'
      });

    } catch (error) {
      logger.error('Error processing refund', { error: error.message, paymentId: req.params.paymentId });
      res.status(500).json({
        success: false,
        error: {
          code: 'REFUND_PROCESSING_FAILED',
          message: 'Failed to process refund'
        }
      });
    }
  }

  async handleWebhook(req: Request, res: Response): Promise<void> {
    try {
      const { gateway } = req.params;
      const signature = req.headers['x-signature'] as string;
      const payload = req.body;

      // Process webhook
      await this.paymentService.handleWebhook(gateway, payload, signature);

      res.json({
        success: true,
        message: 'Webhook processed successfully'
      });

    } catch (error) {
      logger.error('Error processing webhook', { error: error.message, gateway: req.params.gateway });
      res.status(500).json({
        success: false,
        error: {
          code: 'WEBHOOK_PROCESSING_FAILED',
          message: 'Failed to process webhook'
        }
      });
    }
  }

  async savePaymentMethod(req: Request, res: Response): Promise<void> {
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

      const { gateway, token, cardData, isDefault } = req.body;
      const userId = req.user?.id;

      const paymentMethodToken = await this.paymentService.savePaymentMethodToken(
        userId!,
        gateway,
        token,
        cardData,
        isDefault
      );

      // Remove sensitive data from response
      const responseToken = { ...paymentMethodToken };
      delete responseToken.token;

      res.status(201).json({
        success: true,
        data: responseToken,
        meta: {
          timestamp: new Date().toISOString()
        }
      });

    } catch (error) {
      logger.error('Error saving payment method', { error: error.message, userId: req.user?.id });
      res.status(500).json({
        success: false,
        error: {
          code: 'SAVE_PAYMENT_METHOD_FAILED',
          message: 'Failed to save payment method'
        }
      });
    }
  }

  async getPaymentMethods(req: Request, res: Response): Promise<void> {
    try {
      const { gateway } = req.query;
      const userId = req.user?.id;

      const paymentMethods = await this.paymentService.getPaymentMethodTokens(userId!, gateway as string);

      // Remove sensitive data from response
      const responseMethods = paymentMethods.map(method => {
        const { token, ...safeMethod } = method;
        return safeMethod;
      });

      res.json({
        success: true,
        data: responseMethods
      });

    } catch (error) {
      logger.error('Error fetching payment methods', { error: error.message, userId: req.user?.id });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_PAYMENT_METHODS_FAILED',
          message: 'Failed to fetch payment methods'
        }
      });
    }
  }

  async getPaymentAnalytics(req: Request, res: Response): Promise<void> {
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

      const analytics = await this.paymentService.getPaymentAnalytics(userId, {
        startDate: new Date(startDate as string),
        endDate: new Date(endDate as string)
      });

      res.json({
        success: true,
        data: analytics
      });

    } catch (error) {
      logger.error('Error fetching payment analytics', { error: error.message });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_ANALYTICS_FAILED',
          message: 'Failed to fetch payment analytics'
        }
      });
    }
  }

  private async userHasAccessToPayment(userId: string | undefined, payment: any): Promise<boolean> {
    if (!userId) return false;

    // Check if payment belongs to user's order or invoice
    // This would require database lookups in a real implementation
    return true; // Placeholder
  }

  private async userHasAccessToOrder(userId: string | undefined, orderId: string): Promise<boolean> {
    if (!userId) return false;

    // Check if order belongs to user
    // This would require database lookups in a real implementation
    return true; // Placeholder
  }
}