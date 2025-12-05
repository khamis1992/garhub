import { Request, Response, NextFunction } from 'express';
import { validationResult, Result } from 'express-validator';
import { analyticsLogger } from '../config/logger';

export function validateRequest(req: Request, res: Response, next: NextFunction): void {
  const errors: Result = validationResult(req);

  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(error => ({
      field: error.param,
      message: error.msg,
      value: error.value,
    }));

    analyticsLogger.trackEvent('validation_error', {
      category: 'system_event',
      userId: req.user?.id,
      errors: errorMessages,
      path: req.path,
      method: req.method,
    });

    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Request validation failed',
        details: errorMessages,
      },
      meta: {
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'],
      },
    });

    return;
  }

  next();
}

// Custom validation functions
export const isValidUUID = (value: string): boolean => {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(value);
};

export const isValidDate = (value: string): boolean => {
  const date = new Date(value);
  return date instanceof Date && !isNaN(date.getTime());
};

export const isValidDateRange = (dateFrom: string, dateTo: string): boolean => {
  const from = new Date(dateFrom);
  const to = new Date(dateTo);

  return isValidDate(dateFrom) &&
         isValidDate(dateTo) &&
         from <= to &&
         (to.getTime() - from.getTime()) <= (365 * 24 * 60 * 60 * 1000); // Max 1 year range
};

export const sanitizeString = (value: string): string => {
  return value.trim().replace(/[<>]/g, '');
};

export const sanitizeNumber = (value: any): number | null => {
  const num = parseFloat(value);
  return isNaN(num) ? null : num;
};

export const validatePagination = (limit?: string, offset?: string) => {
  const parsedLimit = limit ? parseInt(limit) : 100;
  const parsedOffset = offset ? parseInt(offset) : 0;

  return {
    limit: Math.max(1, Math.min(parsedLimit, 1000)), // Between 1 and 1000
    offset: Math.max(0, parsedOffset), // Non-negative
  };
};

// Request sanitization middleware
export function sanitizeRequest(req: Request, res: Response, next: NextFunction): void {
  try {
    // Sanitize query parameters
    if (req.query) {
      Object.keys(req.query).forEach(key => {
        if (typeof req.query[key] === 'string') {
          req.query[key] = sanitizeString(req.query[key] as string);
        }
      });
    }

    // Sanitize body parameters
    if (req.body) {
      if (typeof req.body === 'string') {
        req.body = sanitizeString(req.body);
      } else if (typeof req.body === 'object') {
        // Deep sanitize object
        const sanitizeObject = (obj: any): any => {
          if (typeof obj === 'string') {
            return sanitizeString(obj);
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
    }

    next();
  } catch (error) {
    analyticsLogger.trackError(error as Error, {
      context: 'sanitizeRequest',
      user_id: req.user?.id,
    });

    res.status(400).json({
      success: false,
      error: {
        code: 'SANITIZATION_ERROR',
        message: 'Request sanitization failed',
      },
      meta: {
        timestamp: new Date().toISOString(),
        requestId: req.headers['x-request-id'],
      },
    });
  }
}

// Content type validation
export function validateContentType(allowedTypes: string[]) {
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
          requestId: req.headers['x-request-id'],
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
          requestId: req.headers['x-request-id'],
        },
      });
      return;
    }

    next();
  };
}

// Request size validation
export function validateRequestSize(maxSize: number) {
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
          requestId: req.headers['x-request-id'],
        },
      });
      return;
    }

    next();
  };
}

// Rate limiting validation
export function validateRateLimit(req: Request, res: Response, next: NextFunction): void {
  // This would integrate with Redis-based rate limiting
  // For now, just log the request for analytics
  analyticsLogger.trackAPIUsage(
    req.path,
    req.method,
    200, // We'll update this after processing
    0,
    req.user?.id
  );

  next();
}

export default {
  validateRequest,
  sanitizeRequest,
  validateContentType,
  validateRequestSize,
  validateRateLimit,
  isValidUUID,
  isValidDate,
  isValidDateRange,
  sanitizeString,
  sanitizeNumber,
  validatePagination,
};