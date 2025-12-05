import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { analyticsLogger } from '../config/logger';

// Security headers middleware
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:"],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'", "wss:", "https:"],
      mediaSrc: ["'self'"],
      objectSrc: ["'none'"],
      childSrc: ["'none'"],
      frameSrc: ["'none'"],
      workerSrc: ["'self'"],
      manifestSrc: ["'self'"],
      upgradeInsecureRequests: [],
    },
  },
  crossOriginEmbedderPolicy: false,
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
});

// Request validation middleware
export const validateRequest = (req: Request, res: Response, next: NextFunction): void => {
  // Check for required headers
  const requiredHeaders = ['content-type', 'x-request-id'];
  const missingHeaders = requiredHeaders.filter(header => !req.get(header));

  if (missingHeaders.length > 0) {
    analyticsLogger.trackEvent('missing_headers', {
      category: 'system_event',
      missingHeaders,
      userAgent: req.get('User-Agent'),
      ip: req.ip,
    });

    res.status(400).json({
      success: false,
      error: {
        code: 'MISSING_HEADERS',
        message: `Required headers missing: ${missingHeaders.join(', ')}`,
      },
      meta: {
        timestamp: new Date().toISOString(),
      },
    });
    return;
  }

  next();
};

// IP security check
export const ipSecurityCheck = (req: Request, res: Response, next: NextFunction): void => {
  const clientIP = req.ip || req.connection.remoteAddress;
  const userAgent = req.get('User-Agent') || '';

  // Basic bot detection
  const botPatterns = [
    /bot/i,
    /crawler/i,
    /spider/i,
    /scraper/i,
    /curl/i,
    /wget/i,
    /python/i,
    /java/i,
    /node/i,
  ];

  const isLikelyBot = botPatterns.some(pattern => pattern.test(userAgent));

  if (isLikelyBot && !req.path.startsWith('/health')) {
    analyticsLogger.trackEvent('bot_request_blocked', {
      category: 'security_event',
      ip: clientIP,
      userAgent,
      path: req.path,
    });

    res.status(403).json({
      success: false,
      error: {
        code: 'BOT_DETECTED',
        message: 'Automated requests are not allowed',
      },
      meta: {
        timestamp: new Date().toISOString(),
      },
    });
    return;
  }

  // Check for suspicious IPs (would integrate with threat intelligence in production)
  const suspiciousIPPatterns = [
    /^10\./,      // Private network
    /^192\.168/,  // Private network
    /^172\.16/,   // Private network
    /^127\./,     // localhost
  ];

  const isSuspiciousIP = suspiciousIPPatterns.some(pattern => pattern.test(clientIP));

  if (isSuspiciousIP && req.path !== '/health') {
    analyticsLogger.trackEvent('suspicious_ip_detected', {
      category: 'security_event',
      ip: clientIP,
      userAgent,
      path: req.path,
    });

    // Allow suspicious IPs for development but log them
    if (process.env.NODE_ENV === 'production') {
      res.status(403).json({
        success: false,
        error: {
          code: 'SUSPICIOUS_IP',
          message: 'Access from this IP is not allowed',
        },
        meta: {
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }
  }

  next();
};

// Input sanitization
export const sanitizeInputs = (req: Request, res: Response, next: NextFunction): void => {
  try {
    // Sanitize query parameters
    if (req.query) {
      Object.keys(req.query).forEach(key => {
        const value = req.query[key];
        if (typeof value === 'string') {
          // Remove potentially dangerous characters
          req.query[key] = value
            .replace(/[<>]/g, '')
            .replace(/javascript:/gi, '')
            .replace(/on\w+=/gi, '')
            .trim();
        }
      });
    }

    // Sanitize request body
    if (req.body) {
      const sanitizeObject = (obj: any): any => {
        if (typeof obj === 'string') {
          return obj
            .replace(/[<>]/g, '')
            .replace(/javascript:/gi, '')
            .replace(/on\w+=/gi, '')
            .trim();
        } else if (Array.isArray(obj)) {
          return obj.map(sanitizeObject);
        } else if (typeof obj === 'object' && obj !== null) {
          const sanitized: any = {};
          Object.keys(obj).forEach(key => {
            sanitized[key] = sanitizeObject(obj[key]);
          });
          return sanitized;
        }
        return obj;
      };

      req.body = sanitizeObject(req.body);
    }

    next();
  } catch (error) {
    analyticsLogger.trackError(error as Error, {
      context: 'sanitizeInputs',
      user_id: req.user?.id,
    });

    res.status(400).json({
      success: false,
      error: {
        code: 'SANITIZATION_ERROR',
        message: 'Input sanitization failed',
      },
      meta: {
        timestamp: new Date().toISOString(),
      },
    });
  }
};

// Security logging middleware
export const securityLogger = (req: Request, res: Response, next: NextFunction): void => {
  const startTime = Date.now();

  // Log request start
  analyticsLogger.trackEvent('security_request_start', {
    category: 'security_event',
    method: req.method,
    path: req.path,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    contentType: req.get('Content-Type'),
    contentLength: req.get('Content-Length'),
    userId: req.user?.id,
    tenantId: req.user?.tenantId,
  });

  // Log response when finished
  res.on('finish', () => {
    const duration = Date.now() - startTime;

    analyticsLogger.trackEvent('security_request_complete', {
      category: 'security_event',
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      duration,
      ip: req.ip,
      userId: req.user?.id,
      tenantId: req.user?.tenantId,
      responseSize: res.get('Content-Length'),
    });

    // Log suspicious activities
    if (res.statusCode >= 400) {
      analyticsLogger.trackEvent('security_suspicious_activity', {
        category: 'security_event',
        method: req.method,
        path: req.path,
        statusCode: res.statusCode,
        ip: req.ip,
        userAgent: req.get('User-Agent'),
        userId: req.user?.id,
        requestBody: req.method !== 'GET' ? JSON.stringify(req.body).substring(0, 500) : undefined,
      });
    }
  });

  next();
};

// Rate limiting middleware
export const createRateLimit = (windowMs: number, max: number, message: string) => {
  return rateLimit({
    windowMs,
    max,
    message: {
      success: false,
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message,
      },
      meta: {
        timestamp: new Date().toISOString(),
      },
    },
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => {
      // Use user ID if available, otherwise IP
      return req.user?.id || req.ip || 'unknown';
    },
    handler: (req, res) => {
      analyticsLogger.trackEvent('rate_limit_exceeded', {
        category: 'security_event',
        method: req.method,
        path: req.path,
        ip: req.ip,
        userId: req.user?.id,
        userAgent: req.get('User-Agent'),
      });

      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message,
        },
        meta: {
          timestamp: new Date().toISOString(),
          retryAfter: Math.ceil(windowMs / 1000),
        },
      });
    },
  });
};

// Default rate limiters
export const defaultRateLimit = createRateLimit(
  15 * 60 * 1000, // 15 minutes
  1000, // 1000 requests per window
  'Too many requests from this IP, please try again later'
);

export const strictRateLimit = createRateLimit(
  15 * 60 * 1000, // 15 minutes
  100, // 100 requests per window
  'Too many requests from this IP, please try again later'
);

export const analyticsRateLimit = createRateLimit(
  15 * 60 * 1000, // 15 minutes
  500, // 500 requests per window
  'Too many analytics requests, please try again later'
);

// Content type validation
export const validateContentType = (allowedTypes: string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const contentType = req.get('Content-Type');

    if (!contentType) {
      res.status(400).json({
        success: false,
        error: {
          code: 'MISSING_CONTENT_TYPE',
          message: 'Content-Type header is required',
        },
        meta: {
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    const isAllowed = allowedTypes.some(type => contentType.includes(type));

    if (!isAllowed) {
      res.status(415).json({
        success: false,
        error: {
          code: 'UNSUPPORTED_MEDIA_TYPE',
          message: `Content-Type ${contentType} is not supported. Allowed types: ${allowedTypes.join(', ')}`,
        },
        meta: {
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    next();
  };
};

// Request size validation
export const validateRequestSize = (maxSize: number) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const contentLength = req.get('Content-Length');

    if (contentLength && parseInt(contentLength) > maxSize) {
      res.status(413).json({
        success: false,
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: `Request body too large. Maximum size is ${maxSize} bytes`,
        },
        meta: {
          timestamp: new Date().toISOString(),
        },
      });
      return;
    }

    next();
  };
};

export default {
  securityHeaders,
  validateRequest,
  ipSecurityCheck,
  sanitizeInputs,
  securityLogger,
  createRateLimit,
  defaultRateLimit,
  strictRateLimit,
  analyticsRateLimit,
  validateContentType,
  validateRequestSize,
};