import crypto from 'crypto';
import bcrypt from 'bcrypt';
import speakeasy from 'speakeasy';
import qrcode from 'qrcode';
import { logger } from '@config/logger';

/**
 * Comprehensive Security Utilities for GarHub
 * Implements enterprise-grade security measures
 */

// Security constants
export const SECURITY_CONSTANTS = {
  // Password requirements
  PASSWORD_MIN_LENGTH: 12,
  PASSWORD_MAX_LENGTH: 128,
  PASSWORD_HISTORY_COUNT: 5,
  PASSWORD_EXPIRY_DAYS: 90,

  // Account lockout
  MAX_LOGIN_ATTEMPTS: 5,
  LOCKOUT_DURATION: 15 * 60 * 1000, // 15 minutes
  PROGRESSIVE_LOCKOUT_MULTIPLIER: 2,

  // Rate limiting
  RATE_LIMIT_WINDOWS: {
    AUTH: 15 * 60 * 1000, // 15 minutes
    PASSWORD_RESET: 60 * 60 * 1000, // 1 hour
    REGISTRATION: 60 * 60 * 1000, // 1 hour
    EMAIL_VERIFICATION: 10 * 60 * 1000, // 10 minutes
  },

  RATE_LIMITS: {
    AUTH_ATTEMPTS: 10, // per IP
    PASSWORD_RESET_ATTEMPTS: 3, // per email
    REGISTRATION_ATTEMPTS: 5, // per IP
    EMAIL_VERIFICATION_ATTEMPTS: 5, // per email
  },

  // Token security
  TOKEN_ENTROPY_BYTES: 32,
  VERIFICATION_TOKEN_EXPIRY: 24 * 60 * 60 * 1000, // 24 hours

  // Session security
  SESSION_TIMEOUT: 30 * 60 * 1000, // 30 minutes
  MAX_CONCURRENT_SESSIONS: 5,

  // MFA
  MFA_ISSUER: 'GarHub Automotive',
  MFA_WINDOW: 2, // Time window for TOTP verification
} as const;

export interface PasswordValidationResult {
  isValid: boolean;
  strength: number; // 0-100
  errors: string[];
  warnings: string[];
}

export interface SecurityEvent {
  type: string;
  userId?: string;
  email?: string;
  ip: string;
  userAgent: string;
  timestamp: Date;
  severity: 'low' | 'medium' | 'high' | 'critical';
  details?: Record<string, any>;
}

export interface LoginAttempt {
  email: string;
  ip: string;
  timestamp: Date;
  success: boolean;
  userId?: string;
}

/**
 * Password Security Functions
 */

export function validatePasswordStrength(password: string): PasswordValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  let strength = 0;

  // Basic requirements
  if (password.length < SECURITY_CONSTANTS.PASSWORD_MIN_LENGTH) {
    errors.push(`Password must be at least ${SECURITY_CONSTANTS.PASSWORD_MIN_LENGTH} characters long`);
  } else if (password.length <= 14) {
    warnings.push('Consider using a longer password for better security');
  }

  if (password.length > SECURITY_CONSTANTS.PASSWORD_MAX_LENGTH) {
    errors.push(`Password cannot exceed ${SECURITY_CONSTANTS.PASSWORD_MAX_LENGTH} characters`);
  }

  // Character requirements
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter');
  } else {
    strength += 15;
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter');
  } else {
    strength += 15;
  }

  if (!/\d/.test(password)) {
    errors.push('Password must contain at least one number');
  } else {
    strength += 15;
  }

  if (!/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    errors.push('Password must contain at least one special character');
  } else {
    strength += 20;
  }

  // Additional security checks
  if (/(.)\1{2,}/.test(password)) {
    errors.push('Password cannot contain 3 or more repeated characters in a row');
  }

  if (/^[a-zA-Z]+$/.test(password) || /^\d+$/.test(password)) {
    warnings.push('Avoid using only letters or only numbers');
  }

  // Common password patterns
  const commonPatterns = [
    /password/i,
    /123456/,
    /qwerty/i,
    /admin/i,
    /letmein/i,
    /welcome/i,
    /garhub/i,
  ];

  for (const pattern of commonPatterns) {
    if (pattern.test(password)) {
      errors.push('Password contains common patterns that are not secure');
      break;
    }
  }

  // Bonus points for length and complexity
  if (password.length >= 16) strength += 15;
  if (password.length >= 20) strength += 10;
  if (/[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?].*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)) {
    strength += 10; // Multiple special chars
  }

  return {
    isValid: errors.length === 0 && strength >= 70,
    strength: Math.min(strength, 100),
    errors,
    warnings,
  };
}

export async function hashPassword(password: string): Promise<string> {
  try {
    const saltRounds = 12;
    return await bcrypt.hash(password, saltRounds);
  } catch (error) {
    logger.error('Password hashing failed', { error: error.message });
    throw new Error('Password processing failed');
  }
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await bcrypt.compare(password, hash);
  } catch (error) {
    logger.error('Password verification failed', { error: error.message });
    return false;
  }
}

/**
 * Token Generation Functions
 */

export function generateSecureToken(length: number = 32): string {
  return crypto.randomBytes(length).toString('hex');
}

export function generateEmailVerificationToken(): string {
  return generateSecureToken(32);
}

export function generatePasswordResetToken(): string {
  return generateSecureToken(32);
}

export function generateMfaSecret(userEmail: string): { secret: string; backupCodes: string[] } {
  const secret = speakeasy.generateSecret({
    name: `GarHub (${userEmail})`,
    issuer: SECURITY_CONSTANTS.MFA_ISSUER,
    length: 32,
  });

  // Generate backup codes
  const backupCodes = Array.from({ length: 10 }, () =>
    crypto.randomBytes(4).toString('hex').toUpperCase()
  );

  return {
    secret: secret.base32,
    backupCodes,
  };
}

export async function generateMfaQrCode(secret: string, userEmail: string): Promise<string> {
  const otpauthUrl = speakeasy.otpauthURL({
    secret,
    label: `GarHub (${userEmail})`,
    issuer: SECURITY_CONSTANTS.MFA_ISSUER,
  });

  try {
    return await qrcode.toDataURL(otpauthUrl);
  } catch (error) {
    logger.error('QR code generation failed', { error: error.message, userEmail });
    throw new Error('Failed to generate MFA QR code');
  }
}

export function verifyTotpToken(secret: string, token: string): boolean {
  try {
    return speakeasy.totp.verify({
      secret,
      encoding: 'base32',
      token,
      window: SECURITY_CONSTANTS.MFA_WINDOW,
    });
  } catch (error) {
    logger.error('TOTP verification failed', { error: error.message });
    return false;
  }
}

/**
 * Rate Limiting Functions
 */

export class RateLimiter {
  private attempts = new Map<string, { count: number; resetTime: number; blocked: boolean }>();

  constructor(
    private windowMs: number,
    private maxAttempts: number,
    private blockDuration: number = windowMs
  ) {}

  isAllowed(key: string): boolean {
    const now = Date.now();
    const record = this.attempts.get(key);

    if (!record || now > record.resetTime) {
      // First attempt or window reset
      this.attempts.set(key, {
        count: 1,
        resetTime: now + this.windowMs,
        blocked: false,
      });
      return true;
    }

    if (record.blocked && now < record.resetTime) {
      return false; // Still blocked
    }

    if (record.count >= this.maxAttempts) {
      // Block the key
      this.attempts.set(key, {
        count: record.count,
        resetTime: now + this.blockDuration,
        blocked: true,
      });
      return false;
    }

    record.count++;
    return true;
  }

  getRemainingAttempts(key: string): number {
    const record = this.attempts.get(key);
    if (!record) return this.maxAttempts;
    return Math.max(0, this.maxAttempts - record.count);
  }

  getResetTime(key: string): number | null {
    const record = this.attempts.get(key);
    return record ? record.resetTime : null;
  }

  reset(key: string): void {
    this.attempts.delete(key);
  }

  // Clean up expired entries
  cleanup(): void {
    const now = Date.now();
    for (const [key, record] of this.attempts.entries()) {
      if (now > record.resetTime) {
        this.attempts.delete(key);
      }
    }
  }
}

/**
 * Input Sanitization Functions
 */

export function sanitizeInput(input: string): string {
  if (!input) return '';

  return input
    .trim()
    .replace(/[<>]/g, '') // Remove potential HTML tags
    .replace(/javascript:/gi, '') // Remove javascript protocol
    .replace(/on\w+=/gi, '') // Remove event handlers
    .substring(0, 1000); // Limit length
}

export function sanitizeEmail(email: string): string {
  const sanitized = email.toLowerCase().trim();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(sanitized)) {
    throw new Error('Invalid email format');
  }

  return sanitized;
}

export function sanitizePhoneNumber(phone: string): string {
  // Remove all non-numeric characters
  const cleaned = phone.replace(/\D/g, '');

  // Validate UAE phone numbers (starts with 5, 7 digits)
  if (cleaned.length === 10 && cleaned.startsWith('5')) {
    return cleaned;
  }

  // Validate international format
  if (cleaned.length >= 10 && cleaned.length <= 15) {
    return cleaned;
  }

  throw new Error('Invalid phone number format');
}

/**
 * Security Event Logging
 */

export function logSecurityEvent(event: Omit<SecurityEvent, 'timestamp'>): void {
  const securityEvent: SecurityEvent = {
    ...event,
    timestamp: new Date(),
  };

  logger.warn('Security Event', {
    type: securityEvent.type,
    userId: securityEvent.userId,
    email: securityEvent.email,
    ip: securityEvent.ip,
    userAgent: securityEvent.userAgent,
    severity: securityEvent.severity,
    details: securityEvent.details,
    timestamp: securityEvent.timestamp.toISOString(),
  });

  // In production, send to security monitoring system
  if (process.env.NODE_ENV === 'production') {
    // TODO: Send to SIEM or security monitoring service
    console.log('SECURITY_ALERT:', JSON.stringify(securityEvent));
  }
}

/**
 * Account Lockout Management
 */

export class AccountLockoutManager {
  private failedAttempts = new Map<string, { count: number; lastAttempt: Date; lockUntil?: Date }>();

  recordFailedAttempt(identifier: string): { isLocked: boolean; lockoutDuration?: number } {
    const now = new Date();
    const record = this.failedAttempts.get(identifier);

    if (!record) {
      this.failedAttempts.set(identifier, { count: 1, lastAttempt: now });
      return { isLocked: false };
    }

    // Check if currently locked
    if (record.lockUntil && now < record.lockUntil) {
      const remainingTime = record.lockUntil.getTime() - now.getTime();
      return {
        isLocked: true,
        lockoutDuration: remainingTime
      };
    }

    // Calculate new lockout duration (progressive)
    const newCount = record.count + 1;
    const lockoutDuration = this.calculateLockoutDuration(newCount);
    const lockUntil = newCount >= SECURITY_CONSTANTS.MAX_LOGIN_ATTEMPTS
      ? new Date(now.getTime() + lockoutDuration)
      : undefined;

    this.failedAttempts.set(identifier, {
      count: newCount,
      lastAttempt: now,
      lockUntil,
    });

    return {
      isLocked: !!lockUntil,
      lockoutDuration: lockUntil ? lockoutDuration : undefined,
    };
  }

  recordSuccessfulAttempt(identifier: string): void {
    this.failedAttempts.delete(identifier);
  }

  isLocked(identifier: string): boolean {
    const record = this.failedAttempts.get(identifier);
    if (!record || !record.lockUntil) return false;

    const now = new Date();
    if (now >= record.lockUntil) {
      this.failedAttempts.delete(identifier);
      return false;
    }

    return true;
  }

  getRemainingAttempts(identifier: string): number {
    const record = this.failedAttempts.get(identifier);
    if (!record) return SECURITY_CONSTANTS.MAX_LOGIN_ATTEMPTS;

    return Math.max(0, SECURITY_CONSTANTS.MAX_LOGIN_ATTEMPTS - record.count);
  }

  private calculateLockoutDuration(attemptCount: number): number {
    const baseDuration = SECURITY_CONSTANTS.LOCKOUT_DURATION;
    const multiplier = Math.pow(
      SECURITY_CONSTANTS.PROGRESSIVE_LOCKOUT_MULTIPLIER,
      Math.floor(attemptCount / SECURITY_CONSTANTS.MAX_LOGIN_ATTEMPTS)
    );
    return baseDuration * multiplier;
  }

  // Clean up old records
  cleanup(): void {
    const now = new Date();
    for (const [key, record] of this.failedAttempts.entries()) {
      const age = now.getTime() - record.lastAttempt.getTime();
      const maxAge = 24 * 60 * 60 * 1000; // 24 hours

      if (age > maxAge && !record.lockUntil) {
        this.failedAttempts.delete(key);
      }
    }
  }
}

/**
 * Session Management
 */

export class SessionManager {
  private sessions = new Map<string, {
    userId: string;
    createdAt: Date;
    lastActivity: Date;
    ip: string;
    userAgent: string;
  }>();

  createSession(sessionId: string, userId: string, ip: string, userAgent: string): void {
    this.sessions.set(sessionId, {
      userId,
      createdAt: new Date(),
      lastActivity: new Date(),
      ip,
      userAgent,
    });

    this.cleanupExpiredSessions();
  }

  validateSession(sessionId: string): { isValid: boolean; userId?: string } {
    const session = this.sessions.get(sessionId);
    if (!session) return { isValid: false };

    const now = new Date();
    const inactiveTime = now.getTime() - session.lastActivity.getTime();

    if (inactiveTime > SECURITY_CONSTANTS.SESSION_TIMEOUT) {
      this.sessions.delete(sessionId);
      return { isValid: false };
    }

    // Update last activity
    session.lastActivity = now;
    return { isValid: true, userId: session.userId };
  }

  destroySession(sessionId: string): void {
    this.sessions.delete(sessionId);
  }

  destroyAllUserSessions(userId: string): number {
    let count = 0;
    for (const [sessionId, session] of this.sessions.entries()) {
      if (session.userId === userId) {
        this.sessions.delete(sessionId);
        count++;
      }
    }
    return count;
  }

  getUserSessionCount(userId: string): number {
    let count = 0;
    for (const session of this.sessions.values()) {
      if (session.userId === userId) count++;
    }
    return count;
  }

  private cleanupExpiredSessions(): void {
    const now = new Date();
    for (const [sessionId, session] of this.sessions.entries()) {
      const inactiveTime = now.getTime() - session.lastActivity.getTime();
      if (inactiveTime > SECURITY_CONSTANTS.SESSION_TIMEOUT) {
        this.sessions.delete(sessionId);
      }
    }
  }
}

// Global instances
export const accountLockoutManager = new AccountLockoutManager();
export const sessionManager = new SessionManager();

// Rate limiters for different operations
export const authRateLimiter = new RateLimiter(
  SECURITY_CONSTANTS.RATE_LIMIT_WINDOWS.AUTH,
  SECURITY_CONSTANTS.RATE_LIMITS.AUTH_ATTEMPTS
);

export const passwordResetRateLimiter = new RateLimiter(
  SECURITY_CONSTANTS.RATE_LIMIT_WINDOWS.PASSWORD_RESET,
  SECURITY_CONSTANTS.RATE_LIMITS.PASSWORD_RESET_ATTEMPTS
);

export const registrationRateLimiter = new RateLimiter(
  SECURITY_CONSTANTS.RATE_LIMIT_WINDOWS.REGISTRATION,
  SECURITY_CONSTANTS.RATE_LIMITS.REGISTRATION_ATTEMPTS
);

export const emailVerificationRateLimiter = new RateLimiter(
  SECURITY_CONSTANTS.RATE_LIMIT_WINDOWS.EMAIL_VERIFICATION,
  SECURITY_CONSTANTS.RATE_LIMITS.EMAIL_VERIFICATION_ATTEMPTS
);

// Cleanup intervals
setInterval(() => {
  accountLockoutManager.cleanup();
  authRateLimiter.cleanup();
  passwordResetRateLimiter.cleanup();
  registrationRateLimiter.cleanup();
  emailVerificationRateLimiter.cleanup();
}, 15 * 60 * 1000); // Every 15 minutes