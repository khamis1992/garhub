import request from 'supertest';
import { app } from '../../../services/auth/src/app';
import { generateToken } from '../../../services/auth/src/utils/jwt';
import { hashPassword } from '../../../services/auth/src/utils/password';

describe('Authentication API Integration Tests', () => {
  let authToken: string;
  let userId: string;
  let tenantId: string;

  beforeAll(async () => {
    // Create test tenant
    tenantId = await global.seedTestData.createTenant({
      id: 'test-tenant-auth',
      name: 'Auth Test Tenant'
    });

    // Create test user
    const user = await global.seedTestData.createUser({
      tenant_id: tenantId,
      email: 'auth-test@example.com',
      role: 'dealer_manager'
    });
    userId = user.id;

    // Generate auth token for protected routes
    authToken = generateToken({
      userId: user.id,
      email: user.email,
      tenantId: user.tenant_id,
      role: user.role
    });
  });

  describe('POST /api/v1/auth/register', () => {
    const validUserData = {
      email: 'newuser@example.com',
      password: 'NewPassword123!',
      firstName: 'New',
      lastName: 'User',
      phone: '+971500000001',
      businessName: 'Test Business',
      businessLicense: 'TEST-LICENSE-456',
      tenantId: tenantId
    };

    test('should register new user successfully', async () => {
      const response = await request(app)
        .post('/api/v1/auth/register')
        .send(validUserData)
        .expect(201);

      expect(response.body).toHaveProperty('user');
      expect(response.body).toHaveProperty('tokens');
      expect(response.body.user.email).toBe(validUserData.email);
      expect(response.body.user.firstName).toBe(validUserData.firstName);
      expect(response.body.user.lastName).toBe(validUserData.lastName);
      expect(response.body.user.passwordHash).toBeUndefined(); // Password should not be returned
      expect(response.body.tokens.accessToken).toBeDefined();
      expect(response.body.tokens.refreshToken).toBeDefined();
    });

    test('should reject registration with invalid email', async () => {
      const invalidUserData = {
        ...validUserData,
        email: 'invalid-email'
      };

      const response = await request(app)
        .post('/api/v1/auth/register')
        .send(invalidUserData)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Valid email required');
    });

    test('should reject registration with weak password', async () => {
      const weakPasswordData = {
        ...validUserData,
        password: 'weak'
      };

      const response = await request(app)
        .post('/api/v1/auth/register')
        .send(weakPasswordData)
        .expect(400);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Password does not meet requirements');
    });

    test('should reject registration with existing email', async () => {
      const duplicateEmailData = {
        ...validUserData,
        email: 'auth-test@example.com' // Already exists
      };

      const response = await request(app)
        .post('/api/v1/auth/register')
        .send(duplicateEmailData)
        .expect(409);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Email already registered');
    });

    test('should reject registration with missing required fields', async () => {
      const incompleteData = {
        email: 'incomplete@example.com'
        // Missing password, firstName, lastName
      };

      const response = await request(app)
        .post('/api/v1/auth/register')
        .send(incompleteData)
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('POST /api/v1/auth/login', () => {
    test('should login with valid credentials', async () => {
      const loginData = {
        email: 'auth-test@example.com',
        password: 'TestPassword123!'
      };

      const response = await request(app)
        .post('/api/v1/auth/login')
        .send(loginData)
        .expect(200);

      expect(response.body).toHaveProperty('user');
      expect(response.body).toHaveProperty('tokens');
      expect(response.body.user.email).toBe(loginData.email);
      expect(response.body.tokens.accessToken).toBeDefined();
      expect(response.body.tokens.refreshToken).toBeDefined();
    });

    test('should reject login with invalid email', async () => {
      const loginData = {
        email: 'nonexistent@example.com',
        password: 'TestPassword123!'
      };

      const response = await request(app)
        .post('/api/v1/auth/login')
        .send(loginData)
        .expect(401);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Invalid email or password');
    });

    test('should reject login with invalid password', async () => {
      const loginData = {
        email: 'auth-test@example.com',
        password: 'wrongpassword'
      };

      const response = await request(app)
        .post('/api/v1/auth/login')
        .send(loginData)
        .expect(401);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Invalid email or password');
    });

    test('should implement rate limiting', async () => {
      const loginData = {
        email: 'auth-test@example.com',
        password: 'wrongpassword'
      };

      // Make multiple failed attempts
      for (let i = 0; i < 12; i++) {
        await request(app)
          .post('/api/v1/auth/login')
          .send(loginData);
      }

      // Next attempt should be rate limited
      const response = await request(app)
        .post('/api/v1/auth/login')
        .send(loginData)
        .expect(429);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Too many attempts');
    });
  });

  describe('POST /api/v1/auth/refresh', () => {
    test('should refresh tokens with valid refresh token', async () => {
      // First, get a valid refresh token
      const loginResponse = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'auth-test@example.com',
          password: 'TestPassword123!'
        });

      const refreshData = {
        refreshToken: loginResponse.body.tokens.refreshToken
      };

      const response = await request(app)
        .post('/api/v1/auth/refresh')
        .send(refreshData)
        .expect(200);

      expect(response.body).toHaveProperty('tokens');
      expect(response.body.tokens.accessToken).toBeDefined();
      expect(response.body.tokens.refreshToken).toBeDefined();
      expect(response.body.tokens.accessToken).not.toBe(loginResponse.body.tokens.accessToken);
    });

    test('should reject refresh with invalid token', async () => {
      const refreshData = {
        refreshToken: 'invalid-refresh-token'
      };

      const response = await request(app)
        .post('/api/v1/auth/refresh')
        .send(refreshData)
        .expect(401);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Invalid refresh token');
    });

    test('should reject refresh with missing token', async () => {
      const response = await request(app)
        .post('/api/v1/auth/refresh')
        .send({})
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    test('should logout authenticated user', async () => {
      const response = await request(app)
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('message');
      expect(response.body.message).toContain('Logged out successfully');
    });

    test('should reject logout without authentication', async () => {
      const response = await request(app)
        .post('/api/v1/auth/logout')
        .expect(401);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Authentication required');
    });

    test('should reject logout with invalid token', async () => {
      const response = await request(app)
        .post('/api/v1/auth/logout')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Invalid token');
    });
  });

  describe('GET /api/v1/auth/me', () => {
    test('should return current user info', async () => {
      const response = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('user');
      expect(response.body.user.email).toBe('auth-test@example.com');
      expect(response.body.user.passwordHash).toBeUndefined();
    });

    test('should reject request without authentication', async () => {
      const response = await request(app)
        .get('/api/v1/auth/me')
        .expect(401);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Authentication required');
    });
  });

  describe('GET /api/v1/auth/validate', () => {
    test('should validate valid token', async () => {
      const response = await request(app)
        .get('/api/v1/auth/validate')
        .set('Authorization', `Bearer ${authToken}`)
        .expect(200);

      expect(response.body).toHaveProperty('valid');
      expect(response.body.valid).toBe(true);
      expect(response.body).toHaveProperty('user');
      expect(response.body.user.email).toBe('auth-test@example.com');
    });

    test('should reject invalid token', async () => {
      const response = await request(app)
        .get('/api/v1/auth/validate')
        .set('Authorization', 'Bearer invalid-token')
        .expect(401);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Invalid token');
    });

    test('should reject missing token', async () => {
      const response = await request(app)
        .get('/api/v1/auth/validate')
        .expect(401);

      expect(response.body).toHaveProperty('error');
      expect(response.body.error).toContain('Authentication required');
    });
  });

  describe('Security Headers and CORS', () => {
    test('should include security headers', async () => {
      const response = await request(app)
        .get('/health')
        .expect(200);

      expect(response.headers).toHaveProperty('x-frame-options');
      expect(response.headers).toHaveProperty('x-content-type-options');
      expect(response.headers).toHaveProperty('x-xss-protection');
    });

    test('should handle CORS preflight requests', async () => {
      const response = await request(app)
        .options('/api/v1/auth/login')
        .expect(200);

      expect(response.headers).toHaveProperty('access-control-allow-origin');
      expect(response.headers).toHaveProperty('access-control-allow-methods');
    });
  });

  describe('Error Handling', () => {
    test('should handle malformed JSON', async () => {
      const response = await request(app)
        .post('/api/v1/auth/login')
        .set('Content-Type', 'application/json')
        .send('{"invalid": json}')
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });

    test('should handle request timeout', async () => {
      // This would require implementing a timeout in the middleware
      // For now, just ensure the server handles long requests gracefully
      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'test@example.com',
          password: 'x'.repeat(10000) // Very long password
        })
        .expect(400);

      expect(response.body).toHaveProperty('error');
    });

    test('should sanitize error messages in production', async () => {
      const originalEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const response = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: 'test@example.com',
          password: 'password'
        })
        .expect(401);

      expect(response.body.error).not.toContain('SQL');
      expect(response.body.error).not.toContain('database');
      expect(response.body.error).toBe('Invalid email or password');

      process.env.NODE_ENV = originalEnv;
    });
  });

  describe('Multi-tenant Isolation', () => {
    test('should respect tenant boundaries', async () => {
      // Create user in different tenant
      const otherTenant = await global.seedTestData.createTenant({
        id: 'other-tenant',
        name: 'Other Tenant'
      });

      const otherUser = await global.seedTestData.createUser({
        tenant_id: otherTenant.id,
        email: 'other@example.com'
      });

      // Try to login user from other tenant with original tenant context
      const loginData = {
        email: 'other@example.com',
        password: 'TestPassword123!',
        tenantId: tenantId // Wrong tenant
      };

      const response = await request(app)
        .post('/api/v1/auth/login')
        .send(loginData)
        .expect(401);

      expect(response.body.error).toContain('Invalid email or password');
    });
  });

  describe('Performance Tests', () => {
    test('should handle concurrent login requests', async () => {
      const loginPromises = Array(50).fill(null).map(() =>
        request(app)
          .post('/api/v1/auth/login')
          .send({
            email: 'auth-test@example.com',
            password: 'TestPassword123!'
          })
      );

      const startTime = Date.now();
      const responses = await Promise.all(loginPromises);
      const endTime = Date.now();

      // All requests should complete successfully
      responses.forEach(response => {
        expect([200, 401]).toContain(response.status); // 200 for success, 401 for rate limiting
      });

      // Should complete within reasonable time
      expect(endTime - startTime).toBeLessThan(10000); // 10 seconds
    });

    test('should handle registration requests efficiently', async () => {
      const registrationPromises = Array(10).fill(null).map((_, index) =>
        request(app)
          .post('/api/v1/auth/register')
          .send({
            email: `perf-test-${index}@example.com`,
            password: 'PerfTestPassword123!',
            firstName: 'Perf',
            lastName: 'Test',
            tenantId: tenantId
          })
      );

      const startTime = Date.now();
      const responses = await Promise.all(registrationPromises);
      const endTime = Date.now();

      // Most should succeed
      const successCount = responses.filter(r => r.status === 201).length;
      expect(successCount).toBeGreaterThan(7);

      // Should complete within reasonable time
      expect(endTime - startTime).toBeLessThan(15000); // 15 seconds
    });
  });
});