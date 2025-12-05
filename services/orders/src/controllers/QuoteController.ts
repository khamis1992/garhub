import { Request, Response } from 'express';
import { QuoteService } from '../services/QuoteService';
import { CreateQuoteRequest, CreateRFQRequest } from '../models/Quote';
import { logger } from '../config/logger';
import { validationResult } from 'express-validator';

export class QuoteController {
  constructor(private quoteService: QuoteService) {}

  async createRFQ(req: Request, res: Response): Promise<void> {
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

      const rfqData: CreateRFQRequest = req.body;
      const userId = req.user?.id;
      const tenantId = req.user?.tenantId;

      // Add user context
      rfqData.userId = rfqData.userId || userId;
      rfqData.tenantId = rfqData.tenantId || tenantId;

      const rfq = await this.quoteService.createRFQ(rfqData);

      res.status(201).json({
        success: true,
        data: rfq,
        meta: {
          timestamp: new Date().toISOString()
        }
      });

    } catch (error) {
      logger.error('Error creating RFQ', { error: error.message, userId: req.user?.id });
      res.status(500).json({
        success: false,
        error: {
          code: 'RFQ_CREATION_FAILED',
          message: 'Failed to create RFQ'
        }
      });
    }
  }

  async createQuote(req: Request, res: Response): Promise<void> {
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

      const quoteData: CreateQuoteRequest = req.body;
      const userId = req.user?.id;
      const tenantId = req.user?.tenantId;

      // Add user context
      quoteData.userId = quoteData.userId || userId;
      quoteData.tenantId = quoteData.tenantId || tenantId;

      // Get processing options from query parameters
      const options = {
        sendNotifications: req.query.sendNotifications !== 'false',
        validatePricing: req.query.validatePricing !== 'false',
        checkInventory: req.query.checkInventory !== 'false'
      };

      const quote = await this.quoteService.createQuote(quoteData, options);

      res.status(201).json({
        success: true,
        data: quote,
        meta: {
          timestamp: new Date().toISOString()
        }
      });

    } catch (error) {
      logger.error('Error creating quote', { error: error.message, userId: req.user?.id });
      res.status(500).json({
        success: false,
        error: {
          code: 'QUOTE_CREATION_FAILED',
          message: 'Failed to create quote'
        }
      });
    }
  }

  async getRFQ(req: Request, res: Response): Promise<void> {
    try {
      const { rfqId } = req.params;
      const userId = req.user?.id;

      const rfq = await this.quoteService.getRFQById(rfqId, userId);

      if (!rfq) {
        res.status(404).json({
          success: false,
          error: {
            code: 'RFQ_NOT_FOUND',
            message: 'RFQ not found'
          }
        });
        return;
      }

      res.json({
        success: true,
        data: rfq
      });

    } catch (error) {
      logger.error('Error fetching RFQ', { error: error.message, rfqId: req.params.rfqId });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_RFQ_FAILED',
          message: 'Failed to fetch RFQ'
        }
      });
    }
  }

  async getRFQs(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      const {
        status,
        limit = '50',
        offset = '0',
        startDate,
        endDate
      } = req.query;

      const rfqs = await this.quoteService.getRFQsByUser(userId!, {
        status: status as string,
        limit: parseInt(limit as string),
        offset: parseInt(offset as string),
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined
      });

      res.json({
        success: true,
        data: rfqs.rfqs,
        meta: {
          total: rfqs.total,
          limit: parseInt(limit as string),
          offset: parseInt(offset as string),
          hasMore: rfqs.total > parseInt(offset as string) + rfqs.rfqs.length
        }
      });

    } catch (error) {
      logger.error('Error fetching RFQs', { error: error.message, userId: req.user?.id });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_RFQS_FAILED',
          message: 'Failed to fetch RFQs'
        }
      });
    }
  }

  async getOpenRFQs(req: Request, res: Response): Promise<void> {
    try {
      const {
        currency,
        limit = '50',
        offset = '0'
      } = req.query;

      const rfqs = await this.quoteService.getOpenRFQs({
        currency: currency as string,
        limit: parseInt(limit as string),
        offset: parseInt(offset as string)
      });

      res.json({
        success: true,
        data: rfqs.rfqs,
        meta: {
          total: rfqs.total,
          limit: parseInt(limit as string),
          offset: parseInt(offset as string),
          hasMore: rfqs.total > parseInt(offset as string) + rfqs.rfqs.length
        }
      });

    } catch (error) {
      logger.error('Error fetching open RFQs', { error: error.message });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_OPEN_RFQS_FAILED',
          message: 'Failed to fetch open RFQs'
        }
      });
    }
  }

  async getQuote(req: Request, res: Response): Promise<void> {
    try {
      const { quoteId } = req.params;
      const userId = req.user?.id;

      const quote = await this.quoteService.getQuoteById(quoteId, userId);

      if (!quote) {
        res.status(404).json({
          success: false,
          error: {
            code: 'QUOTE_NOT_FOUND',
            message: 'Quote not found'
          }
        });
        return;
      }

      res.json({
        success: true,
        data: quote
      });

    } catch (error) {
      logger.error('Error fetching quote', { error: error.message, quoteId: req.params.quoteId });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_QUOTE_FAILED',
          message: 'Failed to fetch quote'
        }
      });
    }
  }

  async getQuotes(req: Request, res: Response): Promise<void> {
    try {
      const userId = req.user?.id;
      const {
        status,
        type,
        limit = '50',
        offset = '0',
        startDate,
        endDate
      } = req.query;

      const quotes = await this.quoteService.getQuotesByUser(userId!, {
        status: status as string,
        type: type as string,
        limit: parseInt(limit as string),
        offset: parseInt(offset as string),
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined
      });

      res.json({
        success: true,
        data: quotes.quotes,
        meta: {
          total: quotes.total,
          limit: parseInt(limit as string),
          offset: parseInt(offset as string),
          hasMore: quotes.total > parseInt(offset as string) + quotes.quotes.length
        }
      });

    } catch (error) {
      logger.error('Error fetching quotes', { error: error.message, userId: req.user?.id });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_QUOTES_FAILED',
          message: 'Failed to fetch quotes'
        }
      });
    }
  }

  async getQuotesForRFQ(req: Request, res: Response): Promise<void> {
    try {
      const { rfqId } = req.params;

      const quotes = await this.quoteService.getQuotesForRFQ(rfqId);

      res.json({
        success: true,
        data: quotes
      });

    } catch (error) {
      logger.error('Error fetching quotes for RFQ', { error: error.message, rfqId: req.params.rfqId });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_RFQ_QUOTES_FAILED',
          message: 'Failed to fetch quotes for RFQ'
        }
      });
    }
  }

  async updateQuoteStatus(req: Request, res: Response): Promise<void> {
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

      const { quoteId } = req.params;
      const { status, notes } = req.body;
      const updatedBy = req.user?.id;

      await this.quoteService.updateQuoteStatus(quoteId, status, notes, updatedBy);

      res.json({
        success: true,
        message: 'Quote status updated successfully'
      });

    } catch (error) {
      logger.error('Error updating quote status', { error: error.message, quoteId: req.params.quoteId });
      res.status(500).json({
        success: false,
        error: {
          code: 'UPDATE_QUOTE_STATUS_FAILED',
          message: 'Failed to update quote status'
        }
      });
    }
  }

  async compareQuotes(req: Request, res: Response): Promise<void> {
    try {
      const { rfqId } = req.params;

      const comparison = await this.quoteService.compareQuotes(rfqId);

      res.json({
        success: true,
        data: comparison
      });

    } catch (error) {
      logger.error('Error comparing quotes', { error: error.message, rfqId: req.params.rfqId });
      res.status(500).json({
        success: false,
        error: {
          code: 'COMPARE_QUOTES_FAILED',
          message: 'Failed to compare quotes'
        }
      });
    }
  }

  async convertQuoteToOrder(req: Request, res: Response): Promise<void> {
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

      const { quoteId } = req.params;
      const { shippingAddressId, billingAddressId, paymentMethod, notes } = req.body;
      const userId = req.user?.id;

      const orderRequest = await this.quoteService.convertQuoteToOrder(quoteId, {
        userId,
        shippingAddressId,
        billingAddressId,
        paymentMethod,
        notes
      });

      res.status(201).json({
        success: true,
        data: orderRequest,
        meta: {
          timestamp: new Date().toISOString()
        }
      });

    } catch (error) {
      logger.error('Error converting quote to order', { error: error.message, quoteId: req.params.quoteId });
      res.status(500).json({
        success: false,
        error: {
          code: 'CONVERT_QUOTE_FAILED',
          message: 'Failed to convert quote to order'
        }
      });
    }
  }

  async getQuoteAnalytics(req: Request, res: Response): Promise<void> {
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

      const analytics = await this.quoteService.getQuoteAnalytics(userId, {
        startDate: new Date(startDate as string),
        endDate: new Date(endDate as string)
      });

      res.json({
        success: true,
        data: analytics
      });

    } catch (error) {
      logger.error('Error fetching quote analytics', { error: error.message });
      res.status(500).json({
        success: false,
        error: {
          code: 'FETCH_ANALYTICS_FAILED',
          message: 'Failed to fetch quote analytics'
        }
      });
    }
  }
}