import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { getConfig } from '../config/config';
import { logger } from '../config/logger';

const config = getConfig();

interface DecodedToken {
  id: string;
  email: string;
  role: string;
  tenantId?: string;
  iat: number;
  exp: number;
}

declare global {
  namespace Express {
    interface Request {
      user?: DecodedToken;
    }
  }
}

export const authMiddleware = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        success: false,
        error: {
          code: 'MISSING_AUTH_TOKEN',
          message: 'Authentication token is required'
        }
      });
      return;
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix

    if (!token) {
      res.status(401).json({
        success: false,
        error: {
          code: 'MISSING_AUTH_TOKEN',
          message: 'Authentication token is required'
        }
      });
      return;
    }

    // Verify JWT token
    const decoded = jwt.verify(token, config.jwt.secret) as DecodedToken;

    // Check if token is expired
    if (decoded.exp < Date.now() / 1000) {
      res.status(401).json({
        success: false,
        error: {
          code: 'TOKEN_EXPIRED',
          message: 'Authentication token has expired'
        }
      });
      return;
    }

    // Attach user info to request
    req.user = decoded;

    // Log successful authentication
    logger.info('User authenticated', {
      userId: decoded.id,
      email: decoded.email,
      role: decoded.role,
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    next();

  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      res.status(401).json({
        success: false,
        error: {
          code: 'INVALID_TOKEN',
          message: 'Invalid authentication token'
        }
      });
      return;
    }

    logger.error('Authentication error', {
      error: error.message,
      ip: req.ip,
      userAgent: req.get('User-Agent')
    });

    res.status(500).json({
      success: false,
      error: {
        code: 'AUTH_ERROR',
        message: 'Authentication failed'
      }
    });
  }
};

export const requireRole = (roles: string | string[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Authentication is required'
        }
      });
      return;
    }

    const allowedRoles = Array.isArray(roles) ? roles : [roles];

    if (!allowedRoles.includes(req.user.role)) {
      logger.warn('Authorization failed - insufficient role', {
        userId: req.user.id,
        userRole: req.user.role,
        requiredRoles: allowedRoles,
        ip: req.ip
      });

      res.status(403).json({
        success: false,
        error: {
          code: 'INSUFFICIENT_PERMISSIONS',
          message: 'Insufficient permissions to access this resource'
        }
      });
      return;
    }

    next();
  };
};

export const requireTenant = (tenantId?: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({
        success: false,
        error: {
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Authentication is required'
        }
      });
      return;
    }

    // If tenantId is provided, user must belong to that tenant
    if (tenantId && req.user.tenantId !== tenantId) {
      logger.warn('Authorization failed - wrong tenant', {
        userId: req.user.id,
        userTenantId: req.user.tenantId,
        requiredTenantId: tenantId,
        ip: req.ip
      });

      res.status(403).json({
        success: false,
        error: {
          code: 'WRONG_TENANT',
          message: 'Access denied for this tenant'
        }
      });
      return;
    }

    next();
  };
};

export const optionalAuth = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next(); // No token, continue without authentication
      return;
    }

    const token = authHeader.substring(7);

    if (!token) {
      next(); // No token, continue without authentication
      return;
    }

    // Verify JWT token
    const decoded = jwt.verify(token, config.jwt.secret) as DecodedToken;

    // Check if token is expired
    if (decoded.exp < Date.now() / 1000) {
      next(); // Token expired, continue without authentication
      return;
    }

    // Attach user info to request
    req.user = decoded;

    next();

  } catch (error) {
    // Silently continue without authentication
    next();
  }
};