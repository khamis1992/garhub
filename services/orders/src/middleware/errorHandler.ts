import { Request, Response, NextFunction } from 'express';
import { logger } from '../config/logger';
import { getConfig } from '../config/config';

const config = getConfig();

export interface ApiError extends Error {
  statusCode?: number;
  code?: string;
  details?: any;
}

export const errorHandler = (
  err: ApiError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  let statusCode = err.statusCode || 500;
  let errorCode = err.code || 'INTERNAL_SERVER_ERROR';
  let message = err.message || 'An unexpected error occurred';
  let details: any = undefined;

  // Handle specific error types
  if (err.name === 'ValidationError') {
    statusCode = 400;
    errorCode = 'VALIDATION_ERROR';
    message = 'Invalid request data';
    details = err.details;
  } else if (err.name === 'UnauthorizedError') {
    statusCode = 401;
    errorCode = 'UNAUTHORIZED';
    message = 'Authentication required';
  } else if (err.name === 'CastError') {
    statusCode = 400;
    errorCode = 'INVALID_ID_FORMAT';
    message = 'Invalid ID format';
  } else if (err.code === '23505') { // PostgreSQL unique violation
    statusCode = 409;
    errorCode = 'DUPLICATE_RESOURCE';
    message = 'Resource already exists';
  } else if (err.code === '23503') { // PostgreSQL foreign key violation
    statusCode = 400;
    errorCode = 'INVALID_REFERENCE';
    message = 'Referenced resource does not exist';
  } else if (err.code === '23502') { // PostgreSQL not null violation
    statusCode = 400;
    errorCode = 'MISSING_REQUIRED_FIELD';
    message = 'Required field is missing';
  } else if (err.code === '42501') { // PostgreSQL insufficient privilege
    statusCode = 403;
    errorCode = 'INSUFFICIENT_PERMISSIONS';
    message = 'Insufficient permissions to perform this action';
  } else if (err.code === 'ENOTFOUND') { // Network error
    statusCode = 503;
    errorCode = 'SERVICE_UNAVAILABLE';
    message = 'External service is unavailable';
  } else if (err.code === 'ECONNREFUSED') { // Connection refused
    statusCode = 503;
    errorCode = 'SERVICE_UNAVAILABLE';
    message = 'Unable to connect to external service';
  }

  // Log error with context
  const errorContext = {
    error: {
      name: err.name,
      message: err.message,
      stack: err.stack,
      code: err.code
    },
    request: {
      method: req.method,
      url: req.originalUrl,
      ip: req.ip,
      userAgent: req.get('User-Agent'),
      userId: req.user?.id
    },
    statusCode,
    errorCode
  };

  if (statusCode >= 500) {
    logger.error('Server error', errorContext);
  } else {
    logger.warn('Client error', errorContext);
  }

  // Prepare error response
  const errorResponse: any = {
    success: false,
    error: {
      code: errorCode,
      message
    },
    meta: {
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] || 'unknown'
    }
  };

  // Add details in development environment
  if (config.nodeEnv === 'development' && details) {
    errorResponse.error.details = details;
  }

  // Add stack trace in development environment
  if (config.nodeEnv === 'development' && err.stack) {
    errorResponse.error.stack = err.stack;
  }

  res.status(statusCode).json(errorResponse);
};

export const asyncHandler = (fn: Function) => {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

export const createError = (message: string, statusCode: number = 500, code?: string, details?: any): ApiError => {
  const error = new Error(message) as ApiError;
  error.statusCode = statusCode;
  error.code = code || 'INTERNAL_SERVER_ERROR';
  error.details = details;
  return error;
};

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: any;
  public readonly isOperational: boolean;

  constructor(message: string, statusCode: number = 500, code?: string, details?: any) {
    super(message);

    this.statusCode = statusCode;
    this.code = code || 'INTERNAL_SERVER_ERROR';
    this.details = details;
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}