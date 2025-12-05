import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { JwtPayload, User, UserRole } from '@types/index';
import { UnauthorizedError, ForbiddenError } from './errorHandler';

// Extend Request interface to include user info
declare global {
  namespace Express {
    interface Request {
      user?: JwtPayload;
      userId?: string;
      tenantId?: string;
      userRole?: UserRole;
    }
  }
}

// JWT configuration - now loaded from secure config
let JWT_SECRET = '';
let JWT_REFRESH_SECRET = '';
let JWT_EXPIRES_IN = '15m';
let JWT_REFRESH_EXPIRES_IN = '7d';
let JWT_ISSUER = 'GarHub Auth Service';
let JWT_AUDIENCE = 'GarHub Automotive Parts Marketplace';

// Initialize JWT configuration from config module
async function initializeJWTConfig(): Promise<void> {
  try {
    const { getConfig } = require('../services/auth/src/config/config');
    const config = await getConfig();

    JWT_SECRET = config.jwt.secret;
    JWT_REFRESH_SECRET = config.jwt.refreshSecret;
    JWT_EXPIRES_IN = config.jwt.expiresIn;
    JWT_REFRESH_EXPIRES_IN = config.jwt.refreshExpiresIn;
    JWT_ISSUER = config.jwt.issuer;
    JWT_AUDIENCE = config.jwt.audience;
  } catch (error) {
    // Fallback for non-service modules
    JWT_SECRET = process.env.JWT_SECRET || '';
    JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || '';
    JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';
    JWT_REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d';

    if (!JWT_SECRET || !JWT_REFRESH_SECRET) {
      throw new Error('JWT secrets not properly configured');
    }
  }
}

// Generate access token
export const generateAccessToken = async (payload: Omit<JwtPayload, 'iat' | 'exp'>): Promise<string> => {
  await initializeJWTConfig();

  if (!JWT_SECRET) {
    throw new Error('JWT secret not configured');
  }

  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN,
    algorithm: 'HS256',
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
};

// Generate refresh token
export const generateRefreshToken = async (payload: { userId: string; tenantId?: string }): Promise<string> => {
  await initializeJWTConfig();

  if (!JWT_REFRESH_SECRET) {
    throw new Error('JWT refresh secret not configured');
  }

  return jwt.sign(payload, JWT_REFRESH_SECRET, {
    expiresIn: JWT_REFRESH_EXPIRES_IN,
    algorithm: 'HS256',
    issuer: JWT_ISSUER,
    audience: JWT_AUDIENCE,
  });
};

// Verify access token
export const verifyAccessToken = async (token: string): Promise<JwtPayload> => {
  await initializeJWTConfig();

  if (!JWT_SECRET) {
    throw new Error('JWT secret not configured');
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }) as JwtPayload;
    return decoded;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new UnauthorizedError('Access token expired');
    } else if (error instanceof jwt.JsonWebTokenError) {
      throw new UnauthorizedError('Invalid access token');
    } else {
      throw new UnauthorizedError('Token verification failed');
    }
  }
};

// Verify refresh token
export const verifyRefreshToken = async (token: string): Promise<{ userId: string; tenantId?: string }> => {
  await initializeJWTConfig();

  if (!JWT_REFRESH_SECRET) {
    throw new Error('JWT refresh secret not configured');
  }

  try {
    const decoded = jwt.verify(token, JWT_REFRESH_SECRET, {
      issuer: JWT_ISSUER,
      audience: JWT_AUDIENCE,
    }) as { userId: string; tenantId?: string };
    return decoded;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw new UnauthorizedError('Refresh token expired');
    } else if (error instanceof jwt.JsonWebTokenError) {
      throw new UnauthorizedError('Invalid refresh token');
    } else {
      throw new UnauthorizedError('Refresh token verification failed');
    }
  }
};

// Authentication middleware
export const authenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Access token required');
    }

    const token = authHeader.substring(7); // Remove 'Bearer ' prefix
    const payload = verifyAccessToken(token);

    // Attach user info to request
    req.user = payload;
    req.userId = payload.userId;
    req.tenantId = payload.tenantId;
    req.userRole = payload.role;

    next();
  } catch (error) {
    next(error);
  }
};

// Optional authentication (doesn't throw error if no token)
export const optionalAuthenticate = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const payload = verifyAccessToken(token);

      req.user = payload;
      req.userId = payload.userId;
      req.tenantId = payload.tenantId;
      req.userRole = payload.role;
    }

    next();
  } catch (error) {
    // Continue without authentication for optional routes
    next();
  }
};

// Role-based authorization middleware
export const authorize = (allowedRoles: UserRole | UserRole[]) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }

    const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];

    if (!roles.includes(req.user.role)) {
      return next(new ForbiddenError('Insufficient permissions'));
    }

    next();
  };
};

// Permission-based authorization middleware
export const requirePermission = (permission: string) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }

    const userPermissions = req.user.permissions || [];

    if (!userPermissions.includes(permission) && !userPermissions.includes('*')) {
      return next(new ForbiddenError(`Permission '${permission}' required`));
    }

    next();
  };
};

// Tenant isolation middleware
export const requireTenantAccess = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.user) {
    return next(new UnauthorizedError('Authentication required'));
  }

  // System admins can access any tenant
  if (req.user.role === 'system_admin') {
    return next();
  }

  // Users can only access their own tenant data
  const requestTenantId = req.params.tenantId || req.query.tenantId || req.body.tenantId;

  if (requestTenantId && requestTenantId !== req.tenantId) {
    return next(new ForbiddenError('Cannot access other tenant data'));
  }

  next();
};

// Self-access or admin middleware
export const requireSelfOrAdmin = (req: Request, res: Response, next: NextFunction): void => {
  if (!req.user) {
    return next(new UnauthorizedError('Authentication required'));
  }

  const targetUserId = req.params.userId || req.params.id || req.body.userId;

  // Users can access their own data or admins can access any data
  if (req.user.role === 'system_admin' || req.user.role === 'marketplace_admin') {
    return next();
  }

  if (targetUserId && targetUserId !== req.userId) {
    return next(new ForbiddenError('Cannot access other user data'));
  }

  next();
};

// Resource ownership middleware
export const requireOwnership = (resourceField: string = 'userId') => {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      return next(new UnauthorizedError('Authentication required'));
    }

    // Admins can access any resource
    if (req.user.role === 'system_admin' || req.user.role === 'marketplace_admin') {
      return next();
    }

    // Check if user owns the resource (this would need to be implemented per resource)
    // For now, we'll assume the resource ownership is checked in the service layer
    next();
  };
};

// API key authentication middleware (for service-to-service communication)
export const authenticateApiKey = (req: Request, res: Response, next: NextFunction): void => {
  const apiKey = req.headers['x-api-key'] as string;

  if (!apiKey) {
    return next(new UnauthorizedError('API key required'));
  }

  // In a real implementation, you would validate the API key against your database
  // For now, we'll use environment variables for demo purposes
  const validApiKeys = process.env.VALID_API_KEYS?.split(',') || [];

  if (!validApiKeys.includes(apiKey)) {
    return next(new UnauthorizedError('Invalid API key'));
  }

  // Add service info to request
  (req as any).serviceAuth = {
    apiKey,
    service: req.headers['x-service-name'] as string || 'unknown',
  };

  next();
};

// Rate limiting per user/tenant
export const createUserRateLimit = (maxRequests: number, windowMs: number) => {
  const requests = new Map<string, { count: number; resetTime: number }>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const key = req.user ? `user:${req.userId}` : `ip:${req.ip}`;
    const now = Date.now();

    const requestData = requests.get(key);

    if (!requestData || now > requestData.resetTime) {
      // First request or window reset
      requests.set(key, {
        count: 1,
        resetTime: now + windowMs,
      });
      return next();
    }

    if (requestData.count >= maxRequests) {
      return next(new ForbiddenError('Rate limit exceeded'));
    }

    requestData.count++;
    next();
  };
};

// Extract user info from JWT token (without full authentication)
export const extractUserFromToken = (token: string): JwtPayload | null => {
  try {
    return verifyAccessToken(token);
  } catch (error) {
    return null;
  }
};

export default {
  generateAccessToken,
  generateRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  authenticate,
  optionalAuthenticate,
  authorize,
  requirePermission,
  requireTenantAccess,
  requireSelfOrAdmin,
  requireOwnership,
  authenticateApiKey,
  createUserRateLimit,
  extractUserFromToken,
};