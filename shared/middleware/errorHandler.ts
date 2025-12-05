import { Request, Response, NextFunction } from 'express';
import { AppError, ErrorResponse, ValidationError } from '@types/index';

// Custom error class
export class CustomError extends Error implements AppError {
  public statusCode: number;
  public code: string;
  public isOperational: boolean;
  public details?: any;

  constructor(
    message: string,
    statusCode: number = 500,
    code: string = 'INTERNAL_ERROR',
    isOperational: boolean = true,
    details?: any
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = isOperational;
    this.details = details;

    // Maintains proper stack trace for where our error was thrown (only available on V8)
    Error.captureStackTrace(this, CustomError);
  }
}

// Validation error class
export class ValidationError extends CustomError {
  public validationErrors: ValidationError[];

  constructor(errors: ValidationError[]) {
    super(
      'Validation failed',
      422,
      'VALIDATION_ERROR',
      true,
      errors
    );
    this.validationErrors = errors;
  }
}

// Common error types
export class NotFoundError extends CustomError {
  constructor(resource: string = 'Resource') {
    super(`${resource} not found`, 404, 'NOT_FOUND');
  }
}

export class UnauthorizedError extends CustomError {
  constructor(message: string = 'Unauthorized') {
    super(message, 401, 'UNAUTHORIZED');
  }
}

export class ForbiddenError extends CustomError {
  constructor(message: string = 'Forbidden') {
    super(message, 403, 'FORBIDDEN');
  }
}

export class ConflictError extends CustomError {
  constructor(message: string = 'Conflict') {
    super(message, 409, 'CONFLICT');
  }
}

export class RateLimitError extends CustomError {
  constructor(message: string = 'Rate limit exceeded') {
    super(message, 429, 'RATE_LIMIT_EXCEEDED');
  }
}

export class DatabaseError extends CustomError {
  constructor(message: string = 'Database operation failed') {
    super(message, 500, 'DATABASE_ERROR');
  }
}

export class ExternalServiceError extends CustomError {
  constructor(service: string, message: string = 'External service error') {
    super(`${service}: ${message}`, 502, 'EXTERNAL_SERVICE_ERROR');
  }
}

// Error handler middleware
export const errorHandler = (
  error: Error | CustomError,
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  // If response already sent, delegate to default Express error handler
  if (res.headersSent) {
    return next(error);
  }

  let customError: CustomError;

  // Convert regular Error to CustomError
  if (error instanceof CustomError) {
    customError = error;
  } else if (error.name === 'ValidationError') {
    // Handle Mongoose/Joi validation errors
    customError = new ValidationError(
      error.details?.map((detail: any) => ({
        field: detail.path?.join('.') || 'unknown',
        message: detail.message,
        value: detail.context?.value,
        constraint: detail.type,
      })) || []
    );
  } else if (error.name === 'CastError') {
    customError = new CustomError(
      'Invalid ID format',
      400,
      'INVALID_ID_FORMAT'
    );
  } else if (error.code === '23505') {
    // PostgreSQL unique constraint violation
    customError = new ConflictError('Resource already exists');
  } else if (error.code === '23503') {
    // PostgreSQL foreign key constraint violation
    customError = new CustomError(
      'Referenced resource does not exist',
      400,
      'FOREIGN_KEY_VIOLATION'
    );
  } else if (error.code === '23502') {
    // PostgreSQL not null constraint violation
    customError = new CustomError(
      'Required field is missing',
      400,
      'NULL_CONSTRAINT_VIOLATION'
    );
  } else {
    // Generic server error
    customError = new CustomError(
      process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message,
      500,
      'INTERNAL_ERROR',
      false
    );
  }

  // Build error response
  const errorResponse: ErrorResponse = {
    success: false,
    error: {
      code: customError.code,
      message: customError.message,
      ...(customError.details && { details: customError.details }),
    },
    meta: {
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'] as string || 'unknown',
    },
  };

  // Log error details (excluding sensitive information)
  console.error('Error occurred:', {
    requestId: errorResponse.meta.requestId,
    method: req.method,
    url: req.url,
    statusCode: customError.statusCode,
    code: customError.code,
    message: customError.message,
    stack: error.stack,
    userId: (req as any).user?.id,
    tenantId: (req as any).tenantId,
  });

  // Send error response
  res.status(customError.statusCode).json(errorResponse);
};

// Async error wrapper
export const asyncHandler = (
  fn: (req: Request, res: Response, next: NextFunction) => Promise<any>
) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

// Validation helper
export const validateRequest = (
  schema: any,
  target: 'body' | 'query' | 'params' = 'body'
) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error } = schema.validate(req[target], {
      abortEarly: false,
      allowUnknown: false,
      stripUnknown: true,
    });

    if (error) {
      const validationErrors: ValidationError[] = error.details.map((detail: any) => ({
        field: detail.path.join('.'),
        message: detail.message,
        value: detail.context?.value,
        constraint: detail.type,
      }));

      next(new ValidationError(validationErrors));
    } else {
      next();
    }
  };
};

// Error helper functions
export const createError = (
  message: string,
  statusCode: number = 500,
  code?: string
): CustomError => {
  return new CustomError(message, statusCode, code);
};

export const isOperationalError = (error: Error): boolean => {
  if (error instanceof CustomError) {
    return error.isOperational;
  }
  return false;
};

export default {
  CustomError,
  ValidationError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  ConflictError,
  RateLimitError,
  DatabaseError,
  ExternalServiceError,
  errorHandler,
  asyncHandler,
  validateRequest,
  createError,
  isOperationalError,
};