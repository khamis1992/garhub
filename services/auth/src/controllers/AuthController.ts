import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/AuthService';
import { asyncHandler } from '@shared/middleware/errorHandler';
import { createRequestLogger } from '@config/logger';
import { logSecurityEvent } from '../utils/security';

export class AuthController {
  // Register new user
  register = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const requestId = req.headers['x-request-id'] as string;
    const logger = createRequestLogger(requestId);

    const tokens = await authService.register(req.body);

    res.status(201).json({
      success: true,
      data: tokens,
      meta: {
        timestamp: new Date().toISOString(),
        requestId,
      },
    });

    logger.info('Registration successful', { userId: tokens.user.id });
  });

  // User login
  login = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const requestId = req.headers['x-request-id'] as string;
    const logger = createRequestLogger(requestId);

    const tokens = await authService.login(req.body);

    res.json({
      success: true,
      data: tokens,
      meta: {
        timestamp: new Date().toISOString(),
        requestId,
      },
    });

    logger.info('Login successful', { userId: tokens.user.id });
  });

  // Refresh access token
  refresh = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const requestId = req.headers['x-request-id'] as string;
    const logger = createRequestLogger(requestId);

    const { refreshToken } = req.body;
    const tokens = await authService.refreshAccessToken(refreshToken);

    res.json({
      success: true,
      data: tokens,
      meta: {
        timestamp: new Date().toISOString(),
        requestId,
      },
    });

    logger.info('Token refresh successful');
  });

  // Logout user
  logout = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const requestId = req.headers['x-request-id'] as string;
    const logger = createRequestLogger(requestId);

    const { refreshToken } = req.body;
    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'USER_REQUIRED',
          message: 'User authentication required',
        },
        meta: {
          timestamp: new Date().toISOString(),
          requestId,
        },
      });
    }

    await authService.logout(refreshToken, userId);

    res.json({
      success: true,
      data: { message: 'Logout successful' },
      meta: {
        timestamp: new Date().toISOString(),
        requestId,
      },
    });

    logger.info('Logout successful', { userId });
  });

  // Logout from all devices
  logoutFromAllDevices = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const requestId = req.headers['x-request-id'] as string;
    const logger = createRequestLogger(requestId);

    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'USER_REQUIRED',
          message: 'User authentication required',
        },
        meta: {
          timestamp: new Date().toISOString(),
          requestId,
        },
      });
    }

    await authService.logoutFromAllDevices(userId);

    res.json({
      success: true,
      data: { message: 'Logged out from all devices' },
      meta: {
        timestamp: new Date().toISOString(),
        requestId,
      },
    });

    logger.info('Logout from all devices successful', { userId });
  });

  // Validate token
  validate = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const requestId = req.headers['x-request-id'] as string;
    const logger = createRequestLogger(requestId);

    const token = req.headers.authorization?.substring(7); // Remove 'Bearer ' prefix

    if (!token) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'TOKEN_REQUIRED',
          message: 'Access token is required',
        },
        meta: {
          timestamp: new Date().toISOString(),
          requestId,
        },
      });
    }

    const payload = await authService.validateAccessToken(token);

    res.json({
      success: true,
      data: {
        valid: true,
        payload,
      },
      meta: {
        timestamp: new Date().toISOString(),
        requestId,
      },
    });

    logger.info('Token validation successful', { userId: payload.userId });
  });

  // Get current user info
  me = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const requestId = req.headers['x-request-id'] as string;
    const logger = createRequestLogger(requestId, req.user?.userId, req.user?.tenantId);

    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'AUTHENTICATION_REQUIRED',
          message: 'Authentication required',
        },
        meta: {
          timestamp: new Date().toISOString(),
          requestId,
        },
      });
    }

    res.json({
      success: true,
      data: {
        user: req.user,
      },
      meta: {
        timestamp: new Date().toISOString(),
        requestId,
      },
    });

    logger.info('User info retrieved successfully');
  });

  // Email verification
  verifyEmail = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const requestId = req.headers['x-request-id'] as string;
    const logger = createRequestLogger(requestId);

    const { token } = req.body;

    if (!token) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'TOKEN_REQUIRED',
          message: 'Verification token is required',
        },
        meta: {
          timestamp: new Date().toISOString(),
          requestId,
        },
      });
    }

    const result = await authService.verifyEmail(token);

    logSecurityEvent({
      type: result.success ? 'EMAIL_VERIFICATION_SUCCESS' : 'EMAIL_VERIFICATION_FAILED',
      ip: req.ip,
      userAgent: req.get('User-Agent') || 'unknown',
      severity: result.success ? 'low' : 'medium',
      details: { token: token.substring(0, 8) + '...', success: result.success },
    });

    res.status(result.success ? 200 : 400).json({
      success: result.success,
      data: {
        verified: result.success,
        message: result.message,
      },
      meta: {
        timestamp: new Date().toISOString(),
        requestId,
      },
    });

    logger.info('Email verification attempt', { success: result.success });
  });

  // Request password reset
  requestPasswordReset = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const requestId = req.headers['x-request-id'] as string;
    const logger = createRequestLogger(requestId);

    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'EMAIL_REQUIRED',
          message: 'Email is required',
        },
        meta: {
          timestamp: new Date().toISOString(),
          requestId,
        },
      });
    }

    const result = await authService.requestPasswordReset(email);

    logSecurityEvent({
      type: 'PASSWORD_RESET_REQUEST',
      email,
      ip: req.ip,
      userAgent: req.get('User-Agent') || 'unknown',
      severity: 'medium',
      details: { success: result.success },
    });

    // Always return success to prevent email enumeration
    res.json({
      success: true,
      data: {
        message: result.message,
        emailSent: result.success,
      },
      meta: {
        timestamp: new Date().toISOString(),
        requestId,
      },
    });

    logger.info('Password reset request processed', { email, success: result.success });
  });

  // Reset password
  resetPassword = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const requestId = req.headers['x-request-id'] as string;
    const logger = createRequestLogger(requestId);

    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'REQUIRED_FIELDS_MISSING',
          message: 'Reset token and new password are required',
        },
        meta: {
          timestamp: new Date().toISOString(),
          requestId,
        },
      });
    }

    const result = await authService.resetPassword(token, newPassword);

    logSecurityEvent({
      type: result.success ? 'PASSWORD_RESET_SUCCESS' : 'PASSWORD_RESET_FAILED',
      ip: req.ip,
      userAgent: req.get('User-Agent') || 'unknown',
      severity: result.success ? 'medium' : 'high',
      details: {
        token: token.substring(0, 8) + '...',
        success: result.success
      },
    });

    res.status(result.success ? 200 : 400).json({
      success: result.success,
      data: {
        message: result.message,
        passwordReset: result.success,
      },
      meta: {
        timestamp: new Date().toISOString(),
        requestId,
      },
    });

    logger.info('Password reset attempt', { success: result.success });
  });

  // Change password (authenticated user)
  changePassword = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const requestId = req.headers['x-request-id'] as string;
    const logger = createRequestLogger(requestId, req.user?.userId, req.user?.tenantId);

    const { currentPassword, newPassword } = req.body;
    const userId = req.user?.userId;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'REQUIRED_FIELDS_MISSING',
          message: 'Current password and new password are required',
        },
        meta: {
          timestamp: new Date().toISOString(),
          requestId,
        },
      });
    }

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'AUTHENTICATION_REQUIRED',
          message: 'User authentication required',
        },
        meta: {
          timestamp: new Date().toISOString(),
          requestId,
        },
      });
    }

    const result = await authService.changePassword(userId, currentPassword, newPassword);

    logSecurityEvent({
      type: result.success ? 'PASSWORD_CHANGE_SUCCESS' : 'PASSWORD_CHANGE_FAILED',
      userId,
      email: req.user?.email,
      ip: req.ip,
      userAgent: req.get('User-Agent') || 'unknown',
      severity: result.success ? 'low' : 'medium',
    });

    res.status(result.success ? 200 : 400).json({
      success: result.success,
      data: {
        message: result.message,
        passwordChanged: result.success,
        details: (result as any).details,
      },
      meta: {
        timestamp: new Date().toISOString(),
        requestId,
      },
    });

    logger.info('Password change attempt', { userId, success: result.success });
  });

  // Security status endpoint
  getSecurityStatus = asyncHandler(async (req: Request, res: Response): Promise<void> => {
    const requestId = req.headers['x-request-id'] as string;
    const logger = createRequestLogger(requestId, req.user?.userId, req.user?.tenantId);

    const userId = req.user?.userId;

    if (!userId) {
      return res.status(401).json({
        success: false,
        error: {
          code: 'AUTHENTICATION_REQUIRED',
          message: 'User authentication required',
        },
        meta: {
          timestamp: new Date().toISOString(),
          requestId,
        },
      });
    }

    // TODO: Get actual security status from database
    const securityStatus = {
      emailVerified: req.user?.emailVerified || false,
      mfaEnabled: false, // Would come from user record
      lastPasswordChange: new Date().toISOString(), // Would come from user record
      activeSessions: 1, // Would come from session management
      securityFeatures: {
        accountLockout: true,
        rateLimiting: true,
        passwordPolicy: true,
        emailVerification: true,
      },
    };

    res.json({
      success: true,
      data: securityStatus,
      meta: {
        timestamp: new Date().toISOString(),
        requestId,
      },
    });

    logger.info('Security status retrieved', { userId });
  });
}

export const authController = new AuthController();