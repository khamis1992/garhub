import { Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { logger } from '@config/logger';
import {
  SECURITY_CONSTANTS,
  authRateLimiter,
  passwordResetRateLimiter,
  registrationRateLimiter,
  emailVerificationRateLimiter,
  logSecurityEvent,
  sanitizeInput,
  accountLockoutManager,
} from '../utils/security';
import { CustomError } from '@shared/middleware/errorHandler';

/**
 * Comprehensive Security Middleware for GarHub Authentication Service
 * Implements Zero Trust Architecture and Defense in Depth
 */

// Enhanced rate limiting configuration
const createRateLimitMiddleware = (options: {
  windowMs: number;
  max: number;
  message: string;
  skipSuccessfulRequests?: boolean;
  keyGenerator?: (req: Request) => string;
}) => {
  return rateLimit({
    windowMs: options.windowMs,
    max: options.max,
    message: {
      error: 'Rate limit exceeded',
      message: options.message,
      retryAfter: Math.ceil(options.windowMs / 1000),
    },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: options.skipSuccessfulRequests || false,
    keyGenerator: options.keyGenerator || ((req) => req.ip),
    handler: (req, res) => {
      logSecurityEvent({
        type: 'RATE_LIMIT_EXCEEDED',
        ip: req.ip,
        userAgent: req.get('User-Agent') || 'unknown',
        severity: 'medium',
        details: {
          endpoint: req.path,
          method: req.method,
          limit: options.max,
          windowMs: options.windowMs,
        },
      });

      res.status(429).json({
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: options.message,
        },
        meta: {
          timestamp: new Date().toISOString(),
          retryAfter: Math.ceil(options.windowMs / 1000),
        },
      });
    },
  });
};

// Different rate limits for different endpoints
export const authRateLimit = createRateLimitMiddleware({
  windowMs: SECURITY_CONSTANTS.RATE_LIMIT_WINDOWS.AUTH,
  max: SECURITY_CONSTANTS.RATE_LIMITS.AUTH_ATTEMPTS,
  message: 'Too many authentication attempts. Please try again later.',
  skipSuccessfulRequests: true,
});

export const passwordResetRateLimit = createRateLimitMiddleware({
  windowMs: SECURITY_CONSTANTS.RATE_LIMIT_WINDOWS.PASSWORD_RESET,
  max: SECURITY_CONSTANTS.RATE_LIMITS.PASSWORD_RESET_ATTEMPTS,
  message: 'Too many password reset attempts. Please try again later.',
  keyGenerator: (req) => {
    // Rate limit by email for password reset
    const email = req.body?.email || '';
    return `pwd-reset:${email}:${req.ip}`;
  },
});

export const registrationRateLimit = createRateLimitMiddleware({
  windowMs: SECURITY_CONSTANTS.RATE_LIMIT_WINDOWS.REGISTRATION,
  max: SECURITY_CONSTANTS.RATE_LIMITS.REGISTRATION_ATTEMPTS,
  message: 'Too many registration attempts. Please try again later.',
});

export const emailVerificationRateLimit = createRateLimitMiddleware({
  windowMs: SECURITY_CONSTANTS.RATE_LIMIT_WINDOWS.EMAIL_VERIFICATION,
  max: SECURITY_CONSTANTS.RATE_LIMITS.EMAIL_VERIFICATION_ATTEMPTS,
  message: 'Too many email verification attempts. Please try again later.',
  keyGenerator: (req) => {
    const email = req.body?.email || req.user?.email || '';
    return `email-verify:${email}:${req.ip}`;
  },
});

// Enhanced security headers with zero trust approach
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      scriptSrc: ["'self'", "'strict-dynamic'"],
      imgSrc: ["'self'", "data:", "https:", "https://images.garhub.com"],
      connectSrc: ["'self'", "https://api.garhub.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
      childSrc: ["'none'"],
      workerSrc: ["'self'"],
      manifestSrc: ["'self'"],
      upgradeInsecureRequests: [],
    },
  },
  crossOriginEmbedderPolicy: { policy: 'require-corp' },
  crossOriginOpenerPolicy: { policy: 'same-origin' },
  crossOriginResourcePolicy: { policy: 'cross-origin' },
  dnsPrefetchControl: { allow: false },
  frameguard: { action: 'deny' },
  hidePoweredBy: true,
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true,
  },
  ieNoOpen: true,
  noSniff: true,
  originAgentCluster: true,
  permittedCrossDomainPolicies: false,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  xssFilter: true,
});

// Request validation middleware
export const validateRequest = (req: Request, res: Response, next: NextFunction) => {
  try {
    // Validate request size
    const contentLength = req.get('content-length');
    if (contentLength && parseInt(contentLength) > 10 * 1024 * 1024) { // 10MB
      throw new CustomError('Request too large', 413, 'REQUEST_TOO_LARGE');
    }

    // Validate content type for POST/PUT requests
    if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
      const contentType = req.get('content-type');
      if (!contentType?.includes('application/json') && !contentType?.includes('multipart/form-data')) {
        throw new CustomError('Invalid content type', 415, 'INVALID_CONTENT_TYPE');
      }
    }

    // Sanitize request body
    if (req.body && typeof req.body === 'object') {
      req.body = sanitizeRequestBody(req.body);
    }

    // Validate user agent
    const userAgent = req.get('User-Agent') || '';
    if (userAgent.length > 500) {
      logSecurityEvent({
        type: 'SUSPICIOUS_USER_AGENT',
        ip: req.ip,
        userAgent,
        severity: 'medium',
        details: { userAgentLength: userAgent.length },
      });
      throw new CustomError('Invalid request', 400, 'INVALID_USER_AGENT');
    }

    next();
  } catch (error) {
    next(error);
  }
};

// IP-based security checks
export const ipSecurityCheck = (req: Request, res: Response, next: NextFunction) => {
  const ip = req.ip;
  const userAgent = req.get('User-Agent') || 'unknown';

  // Check for suspicious IP patterns
  const suspiciousPatterns = [
    /\b(?:10\.|172\.(?:1[6-9]|2[0-9]|3[0-1])\.|192\.168\.|127\.|169\.254\.|::1|fe80::)/, // Private IPs in public requests
    /\b(?:0\.0\.0\.0|255\.255\.255\.255)\b/, // Invalid IPs
  ];

  for (const pattern of suspiciousPatterns) {
    if (pattern.test(ip)) {
      logSecurityEvent({
        type: 'SUSPICIOUS_IP',
        ip,
        userAgent,
        severity: 'high',
        details: { pattern: pattern.source },
      });
      // Don't block immediately, just log for now
      break;
    }
  }

  // Check for known malicious user agents
  const maliciousUserAgents = [
    /bot/i,
    /crawler/i,
    /scanner/i,
    /sqlmap/i,
    /nikto/i,
    /nmap/i,
    /masscan/i,
  ];

  for (const pattern of maliciousUserAgents) {
    if (pattern.test(userAgent) && !userAgent.includes('googlebot') && !userAgent.includes('bingbot')) {
      logSecurityEvent({
        type: 'MALICIOUS_USER_AGENT',
        ip,
        userAgent,
        severity: 'high',
        details: { pattern: pattern.source },
      });
      throw new CustomError('Access denied', 403, 'MALICIOUS_USER_AGENT');
    }
  }

  next();
};

// Advanced rate limiting with progressive penalties
export const progressiveRateLimit = (req: Request, res: Response, next: NextFunction) => {
  const ip = req.ip;
  const path = req.path;
  const method = req.method;

  // Check if IP is currently rate limited
  const key = `${ip}:${path}:${method}`;

  if (!authRateLimiter.isAllowed(key)) {
    const resetTime = authRateLimiter.getResetTime(key);
    const remainingAttempts = authRateLimiter.getRemainingAttempts(key);

    logSecurityEvent({
      type: 'PROGRESSIVE_RATE_LIMIT',
      ip,
      userAgent: req.get('User-Agent') || 'unknown',
      severity: 'medium',
      details: {
        endpoint: path,
        method,
        remainingAttempts,
        resetTime: resetTime ? new Date(resetTime).toISOString() : null,
      },
    });

    return res.status(429).json({
      success: false,
      error: {
        code: 'PROGRESSIVE_RATE_LIMIT',
        message: 'Rate limit exceeded. Please wait before trying again.',
      },
      meta: {
        timestamp: new Date().toISOString(),
        remainingAttempts,
        resetTime: resetTime ? new Date(resetTime).toISOString() : null,
      },
    });
  }

  next();
};

// Account lockout middleware
export const accountLockoutCheck = (req: Request, res: Response, next: NextFunction) => {
  const email = req.body?.email?.toLowerCase().trim();

  if (!email || !req.path.includes('/login')) {
    return next();
  }

  if (accountLockoutManager.isLocked(email)) {
    const remainingAttempts = accountLockoutManager.getRemainingAttempts(email);

    logSecurityEvent({
      type: 'ACCOUNT_LOCKOUT',
      ip: req.ip,
      email,
      userAgent: req.get('User-Agent') || 'unknown',
      severity: 'high',
      details: {
        endpoint: req.path,
        remainingAttempts,
      },
    });

    return res.status(423).json({
      success: false,
      error: {
        code: 'ACCOUNT_LOCKED',
        message: 'Account temporarily locked due to too many failed login attempts. Please try again later.',
      },
      meta: {
        timestamp: new Date().toISOString(),
        remainingAttempts,
      },
    });
  }

  next();
};

// Input sanitization middleware
export const sanitizeInputs = (req: Request, res: Response, next: NextFunction) => {
  try {
    // Sanitize URL parameters
    for (const key in req.params) {
      if (typeof req.params[key] === 'string') {
        req.params[key] = sanitizeInput(req.params[key]);
      }
    }

    // Sanitize query parameters
    for (const key in req.query) {
      if (typeof req.query[key] === 'string') {
        req.query[key] = sanitizeInput(req.query[key]);
      }
    }

    // Request body sanitization is handled in validateRequest middleware
    next();
  } catch (error) {
    next(error);
  }
};

// Security event logging middleware
export const securityLogger = (req: Request, res: Response, next: NextFunction) => {
  const startTime = Date.now();

  // Log the request
  logger.info('Security Request', {
    method: req.method,
    url: req.url,
    ip: req.ip,
    userAgent: req.get('User-Agent') || 'unknown',
    timestamp: new Date().toISOString(),
  });

  // Log the response
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const severity = res.statusCode >= 400 ? 'high' : 'low';

    if (res.statusCode >= 400) {
      logSecurityEvent({
        type: 'HTTP_ERROR_RESPONSE',
        ip: req.ip,
        userAgent: req.get('User-Agent') || 'unknown',
        severity,
        details: {
          method: req.method,
          url: req.url,
          statusCode: res.statusCode,
          duration,
        },
      });
    }

    logger.info('Security Response', {
      method: req.method,
      url: req.url,
      ip: req.ip,
      statusCode: res.statusCode,
      duration,
      timestamp: new Date().toISOString(),
    });
  });

  next();
};

// CSRF protection for state-changing requests
export const csrfProtection = (req: Request, res: Response, next: NextFunction) => {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next();
  }

  const csrfToken = req.get('X-CSRF-Token') || req.body._csrf;
  const sessionCsrfToken = req.session?.csrfToken;

  if (!sessionCsrfToken || csrfToken !== sessionCsrfToken) {
    logSecurityEvent({
      type: 'CSRF_TOKEN_MISMATCH',
      ip: req.ip,
      userAgent: req.get('User-Agent') || 'unknown',
      severity: 'high',
      details: {
        method: req.method,
        url: req.url,
        hasCsrfToken: !!csrfToken,
      },
    });

    return res.status(403).json({
      success: false,
      error: {
        code: 'CSRF_TOKEN_MISMATCH',
        message: 'Invalid CSRF token',
      },
      meta: {
        timestamp: new Date().toISOString(),
      },
    });
  }

  next();
};

// Helper function to sanitize request body recursively
function sanitizeRequestBody(obj: any): any {
  if (typeof obj === 'string') {
    return sanitizeInput(obj);
  }

  if (Array.isArray(obj)) {
    return obj.map(sanitizeRequestBody);
  }

  if (obj && typeof obj === 'object') {
    const sanitized: any = {};
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        // Skip binary data
        if (obj[key] instanceof Buffer) {
          sanitized[key] = obj[key];
        } else {
          sanitized[key] = sanitizeRequestBody(obj[key]);
        }
      }
    }
    return sanitized;
  }

  return obj;
}

// Email verification rate limiting
export const emailVerificationCheck = (req: Request, res: Response, next: NextFunction) => {
  const email = req.body?.email || req.user?.email;

  if (!email) {
    return next();
  }

  const key = `email-verify:${email}:${req.ip}`;

  if (!emailVerificationRateLimiter.isAllowed(key)) {
    logSecurityEvent({
      type: 'EMAIL_VERIFICATION_RATE_LIMIT',
      ip: req.ip,
      email,
      userAgent: req.get('User-Agent') || 'unknown',
      severity: 'medium',
      details: {
        endpoint: req.path,
      },
    });

    return res.status(429).json({
      success: false,
      error: {
        code: 'EMAIL_VERIFICATION_RATE_LIMIT',
        message: 'Too many email verification attempts. Please try again later.',
      },
      meta: {
        timestamp: new Date().toISOString(),
      },
    });
  }

  next();
};

// Password strength validation middleware
export const passwordStrengthCheck = (req: Request, res: Response, next: NextFunction) => {
  const password = req.body?.password;

  if (!password || !req.path.includes('/register') && !req.path.includes('/change-password')) {
    return next();
  }

  const { validatePasswordStrength } = require('../utils/security');
  const passwordValidation = validatePasswordStrength(password);

  if (!passwordValidation.isValid) {
    logSecurityEvent({
      type: 'WEAK_PASSWORD_ATTEMPT',
      ip: req.ip,
      userAgent: req.get('User-Agent') || 'unknown',
      severity: 'medium',
      details: {
        strength: passwordValidation.strength,
        errors: passwordValidation.errors,
      },
    });

    return res.status(400).json({
      success: false,
      error: {
        code: 'WEAK_PASSWORD',
        message: 'Password does not meet security requirements',
        details: {
          strength: passwordValidation.strength,
          errors: passwordValidation.errors,
          warnings: passwordValidation.warnings,
        },
      },
      meta: {
        timestamp: new Date().toISOString(),
      },
    });
  }

  next();
};

export default {
  authRateLimit,
  passwordResetRateLimit,
  registrationRateLimit,
  emailVerificationRateLimit,
  securityHeaders,
  validateRequest,
  ipSecurityCheck,
  progressiveRateLimit,
  accountLockoutCheck,
  sanitizeInputs,
  securityLogger,
  csrfProtection,
  emailVerificationCheck,
  passwordStrengthCheck,
};