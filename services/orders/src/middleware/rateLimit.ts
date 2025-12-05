import rateLimit from 'express-rate-limit';
import { getConfig } from '../config/config';
import { logger } from '../config/logger';

const config = getConfig();

export const rateLimitMiddleware = {
  // General rate limiting
  general: rateLimit({
    windowMs: config.security.rateLimitWindowMs,
    max: config.security.rateLimitMaxRequests,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests, please try again later'
      }
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      logger.warn('Rate limit exceeded', {
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        path: req.path
      });
      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests, please try again later'
        }
      });
    }
  }),

  // Rate limiting for order operations
  orders: rateLimit({
    windowMs: 60000, // 1 minute
    max: 10, // 10 orders per minute
    message: {
      success: false,
      error: {
        code: 'ORDER_RATE_LIMIT_EXCEEDED',
        message: 'Too many order requests, please try again later'
      }
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      logger.warn('Order rate limit exceeded', {
        ip: req.ip,
        userId: req.user?.id,
        userAgent: req.get('User-Agent')
      });
      res.status(429).json({
        success: false,
        error: {
          code: 'ORDER_RATE_LIMIT_EXCEEDED',
          message: 'Too many order requests, please try again later'
        }
      });
    }
  }),

  // Rate limiting for payment operations
  payments: rateLimit({
    windowMs: 60000, // 1 minute
    max: 5, // 5 payment attempts per minute
    message: {
      success: false,
      error: {
        code: 'PAYMENT_RATE_LIMIT_EXCEEDED',
        message: 'Too many payment attempts, please try again later'
      }
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      logger.warn('Payment rate limit exceeded', {
        ip: req.ip,
        userId: req.user?.id,
        userAgent: req.get('User-Agent')
      });
      res.status(429).json({
        success: false,
        error: {
          code: 'PAYMENT_RATE_LIMIT_EXCEEDED',
          message: 'Too many payment attempts, please try again later'
        }
      });
    }
  }),

  // Rate limiting for webhooks
  webhooks: rateLimit({
    windowMs: 60000, // 1 minute
    max: 100, // 100 webhook calls per minute
    message: {
      success: false,
      error: {
        code: 'WEBHOOK_RATE_LIMIT_EXCEEDED',
        message: 'Too many webhook requests, please try again later'
      }
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      logger.warn('Webhook rate limit exceeded', {
        ip: req.ip,
        gateway: req.params.gateway,
        userAgent: req.get('User-Agent')
      });
      res.status(429).json({
        success: false,
        error: {
          code: 'WEBHOOK_RATE_LIMIT_EXCEEDED',
          message: 'Too many webhook requests, please try again later'
        }
      });
    }
  }),

  // Rate limiting for analytics
  analytics: rateLimit({
    windowMs: 60000, // 1 minute
    max: 20, // 20 analytics requests per minute
    message: {
      success: false,
      error: {
        code: 'ANALYTICS_RATE_LIMIT_EXCEEDED',
        message: 'Too many analytics requests, please try again later'
      }
    },
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      logger.warn('Analytics rate limit exceeded', {
        ip: req.ip,
        userId: req.user?.id,
        userAgent: req.get('User-Agent')
      });
      res.status(429).json({
        success: false,
        error: {
          code: 'ANALYTICS_RATE_LIMIT_EXCEEDED',
          message: 'Too many analytics requests, please try again later'
        }
      });
    }
  })
};