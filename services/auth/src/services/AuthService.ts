import {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
} from '@shared/middleware/auth';
import { userService } from '../models/User';
import { cache } from '@shared/config/redis';
import {
  LoginCredentials,
  RegisterData,
  AuthTokens,
  JwtPayload,
} from '@types/index';
import {
  UnauthorizedError,
  NotFoundError,
  ConflictError,
  CustomError,
} from '@shared/middleware/errorHandler';
import { logger } from '@config/logger';
import {
  validatePasswordStrength,
  hashPassword,
  verifyPassword,
  logSecurityEvent,
  accountLockoutManager,
  generateSecureToken,
} from '../utils/security';

export class AuthService {
  // User registration
  async register(userData: RegisterData): Promise<AuthTokens> {
    try {
      // Enhanced input validation
      this.validateRegistrationData(userData);

      // Password strength validation
      const passwordValidation = validatePasswordStrength(userData.password);
      if (!passwordValidation.isValid) {
        logSecurityEvent({
          type: 'WEAK_PASSWORD_REGISTRATION_ATTEMPT',
          email: userData.email,
          ip: '', // Will be set by middleware
          userAgent: '', // Will be set by middleware
          severity: 'medium',
          details: {
            strength: passwordValidation.strength,
            errors: passwordValidation.errors,
          },
        });

        throw new CustomError(
          'Password does not meet security requirements',
          400,
          'WEAK_PASSWORD',
          { details: passwordValidation }
        );
      }

      // Create user with hashed password
      const hashedPassword = await hashPassword(userData.password);
      const userToCreate = {
        ...userData,
        password: hashedPassword,
        emailVerificationToken: generateSecureToken(),
        emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      };

      const user = await userService.create(userToCreate);

      // Generate tokens
      const payload: Omit<JwtPayload, 'iat' | 'exp'> = {
        userId: user.id,
        tenantId: user.tenantId,
        email: user.email,
        role: user.role,
        permissions: this.getUserPermissions(user.role),
      };

      const accessToken = await generateAccessToken(payload);
      const refreshToken = await generateRefreshToken({
        userId: user.id,
        tenantId: user.tenantId,
      });

      // Store refresh token in Redis
      await this.storeRefreshToken(user.id, refreshToken);

      // Send email verification
      await this.sendEmailVerification(user.email, user.emailVerificationToken);

      logSecurityEvent({
        type: 'USER_REGISTERED',
        userId: user.id,
        email: user.email,
        ip: '', // Will be set by middleware
        userAgent: '', // Will be set by middleware
        severity: 'low',
        details: {
          role: user.role,
          tenantId: user.tenantId,
        },
      });

      logger.info('User registered successfully', {
        userId: user.id,
        email: user.email,
        role: user.role,
      });

      return {
        user: {
          id: user.id,
          tenantId: user.tenantId,
          email: user.email,
          role: user.role,
          firstName: user.firstName,
          lastName: user.lastName,
          phone: user.phone,
          preferredLanguage: user.preferredLanguage,
          companyName: user.companyName,
          businessType: user.businessType,
          emailVerified: user.emailVerified,
          phoneVerified: user.phoneVerified,
          businessVerified: user.businessVerified,
          status: user.status,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
          permissions: user.permissions,
        },
        token: accessToken,
        refreshToken,
        expiresIn: 900, // 15 minutes
        requiresEmailVerification: true,
      };
    } catch (error) {
      logger.error('Registration failed', {
        error: error.message,
        email: userData.email,
      });
      throw error;
    }
  }

  // User login
  async login(credentials: LoginCredentials): Promise<AuthTokens> {
    const { email, password } = credentials;

    try {
      // Validate credentials format
      if (!email || !password) {
        throw new CustomError('Email and password are required', 400, 'MISSING_CREDENTIALS');
      }

      const normalizedEmail = email.toLowerCase().trim();

      // Check account lockout status
      if (accountLockoutManager.isLocked(normalizedEmail)) {
        const remainingAttempts = accountLockoutManager.getRemainingAttempts(normalizedEmail);

        logSecurityEvent({
          type: 'LOGIN_ATTEMPT_LOCKED_ACCOUNT',
          email: normalizedEmail,
          ip: '', // Will be set by middleware
          userAgent: '', // Will be set by middleware
          severity: 'high',
          details: { remainingAttempts },
        });

        throw new UnauthorizedError(
          'Account temporarily locked due to too many failed login attempts'
        );
      }

      // Find user first
      const user = await userService.findByEmail(normalizedEmail);
      if (!user) {
        // Record failed attempt for non-existent user
        accountLockoutManager.recordFailedAttempt(normalizedEmail);

        logSecurityEvent({
          type: 'LOGIN_ATTEMPT_NONEXISTENT_USER',
          email: normalizedEmail,
          ip: '', // Will be set by middleware
          userAgent: '', // Will be set by middleware
          severity: 'medium',
        });

        throw new UnauthorizedError('Invalid email or password');
      }

      // Verify password
      const isPasswordValid = await verifyPassword(password, user.password);
      if (!isPasswordValid) {
        const lockoutInfo = accountLockoutManager.recordFailedAttempt(normalizedEmail);

        logSecurityEvent({
          type: 'LOGIN_ATTEMPT_INVALID_PASSWORD',
          userId: user.id,
          email: normalizedEmail,
          ip: '', // Will be set by middleware
          userAgent: '', // Will be set by middleware
          severity: lockoutInfo.isLocked ? 'high' : 'medium',
          details: {
            lockoutDuration: lockoutInfo.lockoutDuration,
            remainingAttempts: accountLockoutManager.getRemainingAttempts(normalizedEmail),
          },
        });

        throw new UnauthorizedError('Invalid email or password');
      }

      // Check account status
      if (user.status !== 'active') {
        logSecurityEvent({
          type: 'LOGIN_ATTEMPT_INACTIVE_ACCOUNT',
          userId: user.id,
          email: normalizedEmail,
          ip: '', // Will be set by middleware
          userAgent: '', // Will be set by middleware
          severity: 'medium',
          details: { status: user.status },
        });

        throw new UnauthorizedError('Account is not active. Please contact support.');
      }

      // Successful login - reset failed attempts
      accountLockoutManager.recordSuccessfulAttempt(normalizedEmail);

      // Update last login and security metadata
      await userService.updateLastLogin(user.id);

      // Generate tokens
      const payload: Omit<JwtPayload, 'iat' | 'exp'> = {
        userId: user.id,
        tenantId: user.tenantId,
        email: user.email,
        role: user.role,
        permissions: this.getUserPermissions(user.role),
      };

      const accessToken = await generateAccessToken(payload);
      const refreshToken = await generateRefreshToken({
        userId: user.id,
        tenantId: user.tenantId,
      });

      // Store refresh token
      await this.storeRefreshToken(user.id, refreshToken);

      logSecurityEvent({
        type: 'LOGIN_SUCCESS',
        userId: user.id,
        email: normalizedEmail,
        ip: '', // Will be set by middleware
        userAgent: '', // Will be set by middleware
        severity: 'low',
        details: {
          role: user.role,
          tenantId: user.tenantId,
          emailVerified: user.emailVerified,
        },
      });

      logger.info('User logged in successfully', {
        userId: user.id,
        email: user.email,
        role: user.role,
      });

      return {
        user: {
          id: user.id,
          tenantId: user.tenantId,
          email: user.email,
          role: user.role,
          firstName: user.firstName,
          lastName: user.lastName,
          phone: user.phone,
          preferredLanguage: user.preferredLanguage,
          companyName: user.companyName,
          businessType: user.businessType,
          emailVerified: user.emailVerified,
          phoneVerified: user.phoneVerified,
          businessVerified: user.businessVerified,
          status: user.status,
          createdAt: user.createdAt,
          updatedAt: user.updatedAt,
          permissions: user.permissions,
        },
        token: accessToken,
        refreshToken,
        expiresIn: 900, // 15 minutes
      };
    } catch (error) {
      logger.error('Login failed', {
        error: error.message,
        email: email,
        errorType: error.constructor.name,
      });
      throw error;
    }
  }

  // Refresh access token
  async refreshAccessToken(refreshToken: string): Promise<{ token: string; refreshToken: string }> {
    try {
      if (!refreshToken) {
        throw new UnauthorizedError('Refresh token is required');
      }

      // Verify refresh token
      const { userId, tenantId } = verifyRefreshToken(refreshToken);

      // Check if refresh token is valid and not revoked
      const storedToken = await this.getStoredRefreshToken(userId);
      if (!storedToken || storedToken !== refreshToken) {
        throw new UnauthorizedError('Invalid refresh token');
      }

      // Get user to ensure they're still active
      const user = await userService.findById(userId);
      if (!user || user.status !== 'active') {
        throw new UnauthorizedError('User not found or inactive');
        await this.revokeRefreshToken(userId);
      }

      // Generate new tokens
      const payload: Omit<JwtPayload, 'iat' | 'exp'> = {
        userId: user.id,
        tenantId: user.tenantId,
        email: user.email,
        role: user.role,
        permissions: this.getUserPermissions(user.role),
      };

      const newAccessToken = generateAccessToken(payload);
      const newRefreshToken = generateRefreshToken({
        userId: user.id,
        tenantId: user.tenantId,
      });

      // Store new refresh token
      await this.storeRefreshToken(userId, newRefreshToken);

      logger.info('Access token refreshed successfully', {
        userId,
        email: user.email,
      });

      return {
        token: newAccessToken,
        refreshToken: newRefreshToken,
      };
    } catch (error) {
      logger.error('Token refresh failed', {
        error: error.message,
      });
      throw error;
    }
  }

  // Logout user
  async logout(refreshToken: string, userId: string): Promise<void> {
    try {
      // Revoke refresh token
      await this.revokeRefreshToken(userId);

      logger.info('User logged out successfully', {
        userId,
      });
    } catch (error) {
      logger.error('Logout failed', {
        error: error.message,
        userId,
      });
      throw error;
    }
  }

  // Logout from all devices
  async logoutFromAllDevices(userId: string): Promise<void> {
    try {
      await this.revokeAllRefreshTokens(userId);

      logger.info('User logged out from all devices', {
        userId,
      });
    } catch (error) {
      logger.error('Logout from all devices failed', {
        error: error.message,
        userId,
      });
      throw error;
    }
  }

  // Validate access token
  async validateAccessToken(token: string): Promise<JwtPayload> {
    try {
      // This would use the verifyAccessToken function from auth middleware
      // For now, we'll decode it here
      const jwt = require('jsonwebtoken');
      const config = require('@config/config');

      const decoded = jwt.verify(token, config.jwt.secret) as JwtPayload;

      // Check if user still exists and is active
      const user = await userService.findById(decoded.userId);
      if (!user || user.status !== 'active') {
        throw new UnauthorizedError('User not found or inactive');
      }

      return decoded;
    } catch (error) {
      throw new UnauthorizedError('Invalid access token');
    }
  }

  // Private helper methods

  private validateRegistrationData(data: RegisterData): void {
    if (!data.email || !data.password || !data.firstName || !data.lastName) {
      throw new CustomError('Missing required fields', 400, 'MISSING_REQUIRED_FIELDS');
    }

    if (!this.isValidEmail(data.email)) {
      throw new CustomError('Invalid email format', 400, 'INVALID_EMAIL');
    }

    if (!this.isValidPassword(data.password)) {
      throw new CustomError(
        'Password must be at least 8 characters long and contain uppercase, lowercase, number, and special character',
        400,
        'INVALID_PASSWORD'
      );
    }
  }

  private isValidEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  }

  private isValidPassword(password: string): boolean {
    // At least 8 characters, one uppercase, one lowercase, one number, one special character
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
    return passwordRegex.test(password);
  }

  private getUserPermissions(role: string): string[] {
    // Define permissions based on role
    const rolePermissions: Record<string, string[]> = {
      individual_buyer: ['read:parts', 'read:orders', 'create:orders'],
      professional_buyer: ['read:parts', 'read:orders', 'create:orders', 'bulk:orders'],
      repair_shop: ['read:parts', 'read:orders', 'create:orders', 'bulk:orders', 'manage:vehicles'],
      fleet_manager: ['read:parts', 'read:orders', 'create:orders', 'bulk:orders', 'manage:vehicles', 'manage:fleet'],
      parts_seller: ['read:parts', 'manage:inventory', 'manage:listings', 'read:own:orders'],
      wholesaler: ['read:parts', 'manage:inventory', 'manage:listings', 'read:own:orders', 'bulk:pricing'],
      distributor: [
        'read:parts',
        'manage:inventory',
        'manage:listings',
        'read:own:orders',
        'bulk:pricing',
        'manage:dealers',
      ],
      marketplace_admin: ['*'],
      system_admin: ['*'],
    };

    return rolePermissions[role] || [];
  }

  private async storeRefreshToken(userId: string, refreshToken: string): Promise<void> {
    const key = `refresh_token:${userId}`;
    await cache.set(key, refreshToken, 7 * 24 * 60 * 60); // 7 days
  }

  private async getStoredRefreshToken(userId: string): Promise<string | null> {
    const key = `refresh_token:${userId}`;
    return await cache.get(key);
  }

  private async revokeRefreshToken(userId: string): Promise<void> {
    const key = `refresh_token:${userId}`;
    await cache.del(key);
  }

  private async revokeAllRefreshTokens(userId: string): Promise<void> {
    const pattern = `refresh_token:${userId}*`;
    await cache.clearPattern(pattern);
  }

  // Email verification
  async sendEmailVerification(email: string, token: string): Promise<void> {
    try {
      // TODO: Implement email service integration
      logger.info('Email verification sent', {
        email,
        token: token.substring(0, 8) + '...',
      });

      // For now, just log - will integrate with email service
    } catch (error) {
      logger.error('Failed to send email verification', {
        error: error.message,
        email,
      });
      throw new CustomError('Failed to send verification email', 500, 'EMAIL_SEND_FAILED');
    }
  }

  async verifyEmail(token: string): Promise<{ success: boolean; message: string }> {
    try {
      const user = await userService.findByEmailVerificationToken(token);

      if (!user) {
        logSecurityEvent({
          type: 'EMAIL_VERIFICATION_INVALID_TOKEN',
          ip: '', // Will be set by middleware
          userAgent: '', // Will be set by middleware
          severity: 'medium',
          details: { token: token.substring(0, 8) + '...' },
        });

        return { success: false, message: 'Invalid or expired verification token' };
      }

      if (user.emailVerificationExpires && user.emailVerificationExpires < new Date()) {
        return { success: false, message: 'Verification token has expired' };
      }

      if (user.emailVerified) {
        return { success: true, message: 'Email already verified' };
      }

      await userService.verifyEmail(user.id);

      logSecurityEvent({
        type: 'EMAIL_VERIFICATION_SUCCESS',
        userId: user.id,
        email: user.email,
        ip: '', // Will be set by middleware
        userAgent: '', // Will be set by middleware
        severity: 'low',
      });

      return { success: true, message: 'Email verified successfully' };
    } catch (error) {
      logger.error('Email verification failed', {
        error: error.message,
        token: token.substring(0, 8) + '...',
      });
      return { success: false, message: 'Email verification failed' };
    }
  }

  // Password reset
  async requestPasswordReset(email: string): Promise<{ success: boolean; message: string }> {
    try {
      const normalizedEmail = email.toLowerCase().trim();
      const user = await userService.findByEmail(normalizedEmail);

      // Always return success to prevent email enumeration
      if (!user) {
        logSecurityEvent({
          type: 'PASSWORD_RESET_NONEXISTENT_EMAIL',
          email: normalizedEmail,
          ip: '', // Will be set by middleware
          userAgent: '', // Will be set by middleware
          severity: 'medium',
        });

        return { success: true, message: 'If an account exists, a password reset link has been sent' };
      }

      // Generate reset token
      const resetToken = generateSecureToken();
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await userService.setPasswordResetToken(user.id, resetToken, expiresAt);

      // Send password reset email
      await this.sendPasswordResetEmail(user.email, resetToken);

      logSecurityEvent({
        type: 'PASSWORD_RESET_REQUESTED',
        userId: user.id,
        email: user.email,
        ip: '', // Will be set by middleware
        userAgent: '', // Will be set by middleware
        severity: 'medium',
      });

      return { success: true, message: 'If an account exists, a password reset link has been sent' };
    } catch (error) {
      logger.error('Password reset request failed', {
        error: error.message,
        email,
      });
      return { success: true, message: 'If an account exists, a password reset link has been sent' };
    }
  }

  async resetPassword(token: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    try {
      // Validate new password strength
      const passwordValidation = validatePasswordStrength(newPassword);
      if (!passwordValidation.isValid) {
        return {
          success: false,
          message: 'New password does not meet security requirements',
          details: passwordValidation,
        };
      }

      const user = await userService.findByPasswordResetToken(token);

      if (!user) {
        logSecurityEvent({
          type: 'PASSWORD_RESET_INVALID_TOKEN',
          ip: '', // Will be set by middleware
          userAgent: '', // Will be set by middleware
          severity: 'high',
          details: { token: token.substring(0, 8) + '...' },
        });

        return { success: false, message: 'Invalid or expired reset token' };
      }

      if (!user.passwordResetExpires || user.passwordResetExpires < new Date()) {
        return { success: false, message: 'Reset token has expired' };
      }

      // Hash new password
      const hashedPassword = await hashPassword(newPassword);

      // Update password and clear reset token
      await userService.updatePassword(user.id, hashedPassword);

      // Revoke all active sessions
      await this.revokeAllRefreshTokens(user.id);

      logSecurityEvent({
        type: 'PASSWORD_RESET_SUCCESS',
        userId: user.id,
        email: user.email,
        ip: '', // Will be set by middleware
        userAgent: '', // Will be set by middleware
        severity: 'medium',
      });

      return { success: true, message: 'Password reset successfully' };
    } catch (error) {
      logger.error('Password reset failed', {
        error: error.message,
        token: token.substring(0, 8) + '...',
      });
      return { success: false, message: 'Password reset failed' };
    }
  }

  private async sendPasswordResetEmail(email: string, token: string): Promise<void> {
    try {
      // TODO: Implement email service integration
      logger.info('Password reset email sent', {
        email,
        token: token.substring(0, 8) + '...',
      });
    } catch (error) {
      logger.error('Failed to send password reset email', {
        error: error.message,
        email,
      });
      throw new CustomError('Failed to send password reset email', 500, 'EMAIL_SEND_FAILED');
    }
  }

  // Change password (for authenticated users)
  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<{ success: boolean; message: string }> {
    try {
      // Validate new password strength
      const passwordValidation = validatePasswordStrength(newPassword);
      if (!passwordValidation.isValid) {
        return {
          success: false,
          message: 'New password does not meet security requirements',
          details: passwordValidation,
        };
      }

      const user = await userService.findById(userId);
      if (!user) {
        return { success: false, message: 'User not found' };
      }

      // Verify current password
      const isCurrentPasswordValid = await verifyPassword(currentPassword, user.password);
      if (!isCurrentPasswordValid) {
        logSecurityEvent({
          type: 'CHANGE_PASSWORD_INVALID_CURRENT_PASSWORD',
          userId,
          email: user.email,
          ip: '', // Will be set by middleware
          userAgent: '', // Will be set by middleware
          severity: 'medium',
        });

        return { success: false, message: 'Current password is incorrect' };
      }

      // Check if new password is the same as current
      const isSamePassword = await verifyPassword(newPassword, user.password);
      if (isSamePassword) {
        return { success: false, message: 'New password must be different from current password' };
      }

      // Hash new password
      const hashedPassword = await hashPassword(newPassword);

      // Update password
      await userService.updatePassword(userId, hashedPassword);

      // Revoke all other sessions (except current)
      // TODO: Implement selective session revocation

      logSecurityEvent({
        type: 'PASSWORD_CHANGED',
        userId,
        email: user.email,
        ip: '', // Will be set by middleware
        userAgent: '', // Will be set by middleware
        severity: 'low',
      });

      return { success: true, message: 'Password changed successfully' };
    } catch (error) {
      logger.error('Change password failed', {
        error: error.message,
        userId,
      });
      return { success: false, message: 'Password change failed' };
    }
  }

  // Two-factor authentication methods (placeholder for future MFA implementation)
  async enableMfa(userId: string): Promise<{ secret: string; qrCode: string; backupCodes: string[] }> {
    // TODO: Implement MFA setup
    throw new CustomError('MFA not yet implemented', 501, 'NOT_IMPLEMENTED');
  }

  async verifyMfaSetup(userId: string, token: string): Promise<{ success: boolean; message: string }> {
    // TODO: Implement MFA verification
    throw new CustomError('MFA not yet implemented', 501, 'NOT_IMPLEMENTED');
  }

  async verifyMfaLogin(userId: string, token: string): Promise<boolean> {
    // TODO: Implement MFA login verification
    throw new CustomError('MFA not yet implemented', 501, 'NOT_IMPLEMENTED');
  }
}

export const authService = new AuthService();