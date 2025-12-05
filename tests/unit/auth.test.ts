import { AuthService } from '../../services/auth/src/services/AuthService';
import { AuthController } from '../../services/auth/src/controllers/AuthController';
import { generateToken, verifyToken } from '../../services/auth/src/utils/jwt';
import { hashPassword, comparePassword } from '../../services/auth/src/utils/password';
import { validateEmail, validatePassword } from '../../services/auth/src/utils/validation';
import { AccountLockoutManager } from '../../services/auth/src/services/AccountLockoutManager';
import { SessionManager } from '../../services/auth/src/services/SessionManager';

// Mock dependencies
jest.mock('../../shared/config/database');
jest.mock('../../shared/config/redis');

describe('Authentication Service Unit Tests', () => {
  let authService: AuthService;
  let authController: AuthController;
  let mockDb: any;
  let mockRedis: any;

  beforeEach(() => {
    // Setup mocks
    mockDb = {
      query: jest.fn(),
      one: jest.fn(),
      none: jest.fn(),
      many: jest.fn(),
    };

    mockRedis = {
      get: jest.fn(),
      set: jest.fn(),
      del: jest.fn(),
      exists: jest.fn(),
    };

    authService = new AuthService(mockDb, mockRedis);
    authController = new AuthController(authService);
  });

  describe('Password Utilities', () => {
    describe('hashPassword', () => {
      test('should hash password with bcrypt', async () => {
        const password = 'TestPassword123!';
        const hashed = await hashPassword(password);

        expect(hashed).toBeDefined();
        expect(hashed).not.toBe(password);
        expect(hashed.length).toBeGreaterThan(50);
        expect(hashed.startsWith('$2b$12$')).toBe(true);
      });

      test('should generate different hashes for same password', async () => {
        const password = 'TestPassword123!';
        const hash1 = await hashPassword(password);
        const hash2 = await hashPassword(password);

        expect(hash1).not.toBe(hash2);
      });

      test('should handle empty password', async () => {
        await expect(hashPassword('')).rejects.toThrow();
      });
    });

    describe('comparePassword', () => {
      test('should verify correct password', async () => {
        const password = 'TestPassword123!';
        const hashed = await hashPassword(password);
        const isValid = await comparePassword(password, hashed);

        expect(isValid).toBe(true);
      });

      test('should reject incorrect password', async () => {
        const password = 'TestPassword123!';
        const wrongPassword = 'WrongPassword123!';
        const hashed = await hashPassword(password);
        const isValid = await comparePassword(wrongPassword, hashed);

        expect(isValid).toBe(false);
      });

      test('should reject empty password', async () => {
        const hashed = await hashPassword('TestPassword123!');
        const isValid = await comparePassword('', hashed);

        expect(isValid).toBe(false);
      });
    });
  });

  describe('JWT Utilities', () => {
    const testPayload = {
      userId: 'test-user-123',
      email: 'test@example.com',
      tenantId: 'test-tenant-1',
      role: 'dealer_manager'
    };

    describe('generateToken', () => {
      test('should generate valid JWT token', () => {
        const token = generateToken(testPayload);

        expect(token).toBeDefined();
        expect(typeof token).toBe('string');
        expect(token.split('.')).toHaveLength(3); // Header, payload, signature
      });

      test('should generate different tokens for different payloads', () => {
        const token1 = generateToken({ ...testPayload, userId: 'user1' });
        const token2 = generateToken({ ...testPayload, userId: 'user2' });

        expect(token1).not.toBe(token2);
      });

      test('should include correct expiration', () => {
        const token = generateToken(testPayload);
        const decoded = verifyToken(token);

        expect(decoded.exp).toBeDefined();
        expect(decoded.exp).toBeGreaterThan(Math.floor(Date.now() / 1000));
      });
    });

    describe('verifyToken', () => {
      test('should verify valid token', () => {
        const token = generateToken(testPayload);
        const decoded = verifyToken(token);

        expect(decoded.userId).toBe(testPayload.userId);
        expect(decoded.email).toBe(testPayload.email);
        expect(decoded.tenantId).toBe(testPayload.tenantId);
        expect(decoded.role).toBe(testPayload.role);
      });

      test('should reject invalid token', () => {
        const invalidToken = 'invalid.token.here';

        expect(() => verifyToken(invalidToken)).toThrow();
      });

      test('should reject expired token', () => {
        // Create token with past expiration
        const expiredPayload = {
          ...testPayload,
          exp: Math.floor(Date.now() / 1000) - 3600 // 1 hour ago
        };
        const token = generateToken(expiredPayload);

        expect(() => verifyToken(token)).toThrow();
      });
    });
  });

  describe('Validation Utilities', () => {
    describe('validateEmail', () => {
      test('should accept valid email addresses', () => {
        const validEmails = [
          'test@example.com',
          'user.name@domain.co.uk',
          'user+tag@example.org',
          'test123@example-domain.com'
        ];

        validEmails.forEach(email => {
          expect(validateEmail(email)).toBe(true);
        });
      });

      test('should reject invalid email addresses', () => {
        const invalidEmails = [
          '',
          'invalid-email',
          '@example.com',
          'test@',
          'test.example.com',
          'test@.com',
          'test@example.',
          'test space@example.com'
        ];

        invalidEmails.forEach(email => {
          expect(validateEmail(email)).toBe(false);
        });
      });
    });

    describe('validatePassword', () => {
      test('should accept valid passwords', () => {
        const validPasswords = [
          'TestPassword123!',
          'StrongP@ssw0rd',
          'MySecureP@ss2024',
          'Complex123!@#'
        ];

        validPasswords.forEach(password => {
          expect(validatePassword(password)).toBe(true);
        });
      });

      test('should reject passwords that are too short', () => {
        expect(validatePassword('Short1!')).toBe(false);
      });

      test('should reject passwords without uppercase letters', () => {
        expect(validatePassword('lowercase123!')).toBe(false);
      });

      test('should reject passwords without lowercase letters', () => {
        expect(validatePassword('UPPERCASE123!')).toBe(false);
      });

      test('should reject passwords without numbers', () => {
        expect(validatePassword('NoNumbers!')).toBe(false);
      });

      test('should reject passwords without special characters', () => {
        expect(validatePassword('NoSpecialChars123')).toBe(false);
      });

      test('should reject common patterns', () => {
        expect(validatePassword('Password123!')).toBe(false);
        expect(validatePassword('Qwerty123!')).toBe(false);
      });
    });
  });

  describe('AccountLockoutManager', () => {
    let lockoutManager: AccountLockoutManager;

    beforeEach(() => {
      lockoutManager = new AccountLockoutManager(mockRedis);
    });

    describe('recordFailedAttempt', () => {
      test('should record failed attempt and return lockout status', async () => {
        mockRedis.exists.mockResolvedValue(0);
        mockRedis.incr.mockResolvedValue(3);
        mockRedis.expire.mockResolvedValue(1);

        const result = await lockoutManager.recordFailedAttempt('test@example.com');

        expect(result.isLocked).toBe(true);
        expect(result.lockoutDuration).toBeGreaterThan(0);
      });

      test('should not lock out on first failed attempts', async () => {
        mockRedis.exists.mockResolvedValue(0);
        mockRedis.incr.mockResolvedValue(1);

        const result = await lockoutManager.recordFailedAttempt('test@example.com');

        expect(result.isLocked).toBe(false);
        expect(result.lockoutDuration).toBeUndefined();
      });

      test('should handle progressive lockout durations', async () => {
        const attempts = [3, 5, 8];
        const expectedDurations = [900, 1800, 3600]; // 15min, 30min, 60min

        for (let i = 0; i < attempts.length; i++) {
          mockRedis.incr.mockResolvedValue(attempts[i]);
          mockRedis.exists.mockResolvedValue(0);

          const result = await lockoutManager.recordFailedAttempt('test@example.com');

          if (result.isLocked) {
            expect(result.lockoutDuration).toBe(expectedDurations[i]);
          }
        }
      });
    });

    describe('isAccountLocked', () => {
      test('should return false for non-locked account', async () => {
        mockRedis.exists.mockResolvedValue(0);

        const result = await lockoutManager.isAccountLocked('test@example.com');

        expect(result).toBe(false);
      });

      test('should return true for locked account', async () => {
        mockRedis.exists.mockResolvedValue(1);
        mockRedis.ttl.mockResolvedValue(900);

        const result = await lockoutManager.isAccountLocked('test@example.com');

        expect(result).toBe(true);
      });
    });

    describe('clearFailedAttempts', () => {
      test('should clear failed attempts after successful login', async () => {
        mockRedis.del.mockResolvedValue(1);

        await lockoutManager.clearFailedAttempts('test@example.com');

        expect(mockRedis.del).toHaveBeenCalledWith('auth:failed:test@example.com');
      });
    });
  });

  describe('SessionManager', () => {
    let sessionManager: SessionManager;

    beforeEach(() => {
      sessionManager = new SessionManager(mockRedis);
    });

    describe('createSession', () => {
      test('should create session with proper data', async () => {
        const sessionId = 'session-123';
        const userId = 'user-123';
        const ip = '192.168.1.1';
        const userAgent = 'Mozilla/5.0...';

        mockRedis.set.mockResolvedValue('OK');
        mockRedis.expire.mockResolvedValue(1);

        await sessionManager.createSession(sessionId, userId, ip, userAgent);

        expect(mockRedis.set).toHaveBeenCalledWith(
          `session:${sessionId}`,
          expect.stringContaining(userId),
          'EX',
          1800 // 30 minutes
        );
      });
    });

    describe('validateSession', () => {
      test('should validate existing session', async () => {
        const sessionId = 'session-123';
        const sessionData = JSON.stringify({
          userId: 'user-123',
          ip: '192.168.1.1',
          userAgent: 'Mozilla/5.0...',
          createdAt: new Date().toISOString()
        });

        mockRedis.get.mockResolvedValue(sessionData);

        const result = await sessionManager.validateSession(sessionId);

        expect(result.isValid).toBe(true);
        expect(result.userId).toBe('user-123');
      });

      test('should invalidate non-existent session', async () => {
        mockRedis.get.mockResolvedValue(null);

        const result = await sessionManager.validateSession('invalid-session');

        expect(result.isValid).toBe(false);
        expect(result.userId).toBeUndefined();
      });
    });

    describe('destroySession', () => {
      test('should destroy session', async () => {
        mockRedis.del.mockResolvedValue(1);

        await sessionManager.destroySession('session-123');

        expect(mockRedis.del).toHaveBeenCalledWith('session:session-123');
      });
    });

    describe('getUserSessionCount', () => {
      test('should count user sessions', async () => {
        const userId = 'user-123';
        const sessionKeys = ['session:1', 'session:2', 'session:3'];
        const sessionData = [
          JSON.stringify({ userId }),
          JSON.stringify({ userId }),
          JSON.stringify({ userId: 'other-user' })
        ];

        mockRedis.keys.mockResolvedValue(sessionKeys);
        mockRedis.mget.mockResolvedValue(sessionData);

        const count = await sessionManager.getUserSessionCount(userId);

        expect(count).toBe(2); // Only 2 sessions belong to the user
      });
    });
  });

  describe('AuthService Core Functionality', () => {
    describe('register', () => {
      test('should register new user successfully', async () => {
        const userData = {
          email: 'test@example.com',
          password: 'TestPassword123!',
          firstName: 'Test',
          lastName: 'User',
          tenantId: 'test-tenant-1'
        };

        mockDb.one.mockResolvedValue({ id: 'user-123' });

        const result = await authService.register(userData);

        expect(result).toBeDefined();
        expect(result.tokens).toBeDefined();
        expect(result.user.email).toBe(userData.email);
      });

      test('should reject registration with existing email', async () => {
        const userData = {
          email: 'existing@example.com',
          password: 'TestPassword123!',
          firstName: 'Test',
          lastName: 'User'
        };

        mockDb.one.mockRejectedValue(new Error('Email already exists'));

        await expect(authService.register(userData)).rejects.toThrow('Email already exists');
      });

      test('should reject weak passwords', async () => {
        const userData = {
          email: 'test@example.com',
          password: 'weak',
          firstName: 'Test',
          lastName: 'User'
        };

        await expect(authService.register(userData)).rejects.toThrow('Password does not meet requirements');
      });
    });

    describe('login', () => {
      test('should login with valid credentials', async () => {
        const loginData = {
          email: 'test@example.com',
          password: 'TestPassword123!'
        };

        const mockUser = {
          id: 'user-123',
          email: loginData.email,
          passwordHash: await hashPassword(loginData.password),
          isActive: true,
          emailVerified: true
        };

        mockDb.one.mockResolvedValue(mockUser);

        const result = await authService.login(loginData);

        expect(result).toBeDefined();
        expect(result.tokens).toBeDefined();
        expect(result.user.email).toBe(loginData.email);
      });

      test('should reject login with invalid credentials', async () => {
        const loginData = {
          email: 'test@example.com',
          password: 'wrongpassword'
        };

        mockDb.one.mockResolvedValue({
          id: 'user-123',
          email: loginData.email,
          passwordHash: await hashPassword('correctpassword'),
          isActive: true,
          emailVerified: true
        });

        await expect(authService.login(loginData)).rejects.toThrow('Invalid email or password');
      });

      test('should reject login for inactive user', async () => {
        const loginData = {
          email: 'inactive@example.com',
          password: 'TestPassword123!'
        };

        mockDb.one.mockResolvedValue({
          id: 'user-123',
          email: loginData.email,
          passwordHash: await hashPassword(loginData.password),
          isActive: false,
          emailVerified: true
        });

        await expect(authService.login(loginData)).rejects.toThrow('Account is inactive');
      });

      test('should handle account lockout', async () => {
        const loginData = {
          email: 'locked@example.com',
          password: 'TestPassword123!'
        };

        // Mock account locked
        mockRedis.exists.mockResolvedValue(1);

        await expect(authService.login(loginData)).rejects.toThrow('Account is temporarily locked');
      });
    });

    describe('refreshToken', () => {
      test('should refresh tokens with valid refresh token', async () => {
        const mockUser = {
          id: 'user-123',
          email: 'test@example.com',
          tenantId: 'test-tenant-1',
          role: 'dealer_manager'
        };

        const refreshData = {
          refreshToken: generateToken(mockUser, 'refresh'),
          userId: mockUser.id
        };

        mockDb.one.mockResolvedValue(mockUser);

        const result = await authService.refreshToken(refreshData);

        expect(result).toBeDefined();
        expect(result.tokens).toBeDefined();
        expect(result.tokens.accessToken).toBeDefined();
        expect(result.tokens.refreshToken).toBeDefined();
      });

      test('should reject invalid refresh token', async () => {
        const refreshData = {
          refreshToken: 'invalid-token',
          userId: 'user-123'
        };

        await expect(authService.refreshToken(refreshData)).rejects.toThrow('Invalid refresh token');
      });
    });

    describe('logout', () => {
      test('should logout user and destroy sessions', async () => {
        const userId = 'user-123';
        const sessionIds = ['session-1', 'session-2'];

        mockRedis.keys.mockResolvedValue(sessionIds.map(id => `session:${id}`));
        mockRedis.del.mockResolvedValue(1);

        await authService.logout(userId);

        expect(mockRedis.del).toHaveBeenCalledTimes(sessionIds.length + 1);
      });
    });
  });

  describe('Security and Edge Cases', () => {
    test('should handle database connection errors gracefully', async () => {
      mockDb.one.mockRejectedValue(new Error('Database connection failed'));

      const loginData = {
        email: 'test@example.com',
        password: 'TestPassword123!'
      };

      await expect(authService.login(loginData)).rejects.toThrow('Service temporarily unavailable');
    });

    test('should prevent timing attacks', async () => {
      const loginData = {
        email: 'nonexistent@example.com',
        password: 'TestPassword123!'
      };

      // Mock user not found
      mockDb.one.mockRejectedValue(new Error('User not found'));

      const startTime = Date.now();
      await expect(authService.login(loginData)).rejects.toThrow();
      const endTime = Date.now();

      // Should take reasonable time (prevent timing attacks)
      expect(endTime - startTime).toBeGreaterThan(100);
    });

    test('should handle Redis connection errors', async () => {
      mockRedis.get.mockRejectedValue(new Error('Redis connection failed'));

      const sessionId = 'session-123';
      const result = await authService.validateSession(sessionId);

      // Should fallback gracefully
      expect(result.isValid).toBe(false);
    });
  });
});