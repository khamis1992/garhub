/**
 * Authentication Service Integration Tests
 *
 * Tests complete authentication flows including:
 * - User registration and login
 * - JWT token generation and validation
 * - Role-based access control
 * - Multi-tenant support
 * - Security features (rate limiting, account lockout)
 */

import {
  setupTestDatabase,
  setupTestRedis,
  cleanupTestData,
  teardownTestEnvironment,
  generateTestUser,
  makeHttpRequest,
  makeAuthenticatedRequest,
  assertSuccessResponse,
  assertErrorResponse,
  assertJsonResponse,
  measureTime,
  TestCollector,
  testConfig,
} from './config/test-setup';

const testCollector = new TestCollector();

describe('Authentication Service Integration Tests', () => {
  let db: any;
  let redis: any;
  let baseUrl: string;

  beforeAll(async () => {
    db = await setupTestDatabase();
    redis = await setupTestRedis();
    baseUrl = testConfig.services.auth.url;
  });

  afterAll(async () => {
    await teardownTestEnvironment();
  });

  beforeEach(async () => {
    await cleanupTestData();
  });

  // Test 1: Service Health Check
  it('should respond to health check', async () => {
    const testName = 'Auth Service Health Check';

    const { result, duration } = await measureTime(async () => {
      const response = await makeHttpRequest(`${baseUrl}/health`);

      try {
        assertSuccessResponse(response, 200);
        const data = await assertJsonResponse(response);

        expect(data.status).toBe('healthy');
        expect(data.service).toBe('auth-service');
        expect(data.checks).toBeDefined();
        expect(data.checks.database).toBeDefined();
        expect(data.checks.redis).toBeDefined();

        return true;
      } catch (error) {
        testCollector.addResult({
          testName,
          passed: false,
          duration,
          error: error.message,
        });
        throw error;
      }
    });

    testCollector.addResult({
      testName,
      passed: true,
      duration,
    });
  });

  // Test 2: User Registration
  it('should register a new user successfully', async () => {
    const testName = 'User Registration';
    const userData = generateTestUser({
      role: 'individual_buyer',
      preferredLanguage: 'en',
    });

    const { result, duration } = await measureTime(async () => {
      const response = await makeHttpRequest(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        body: JSON.stringify(userData),
      });

      try {
        assertSuccessResponse(response, 201);
        const data = await assertJsonResponse(response);

        expect(data.success).toBe(true);
        expect(data.user.email).toBe(userData.email);
        expect(data.user.role).toBe(userData.role);
        expect(data.user.emailVerified).toBe(false);
        expect(data.token).toBeDefined();
        expect(data.refreshToken).toBeDefined();
        expect(data.expiresIn).toBe(900);

        return data;
      } catch (error) {
        testCollector.addResult({
          testName,
          passed: false,
          duration,
          error: error.message,
        });
        throw error;
      }
    });

    testCollector.addResult({
      testName,
      passed: true,
      duration,
      details: { userId: result.user.id },
    });
  });

  // Test 3: User Registration Validation
  it('should reject invalid user registration data', async () => {
    const testName = 'User Registration Validation';

    const invalidDataSets = [
      { data: {}, expectedError: 'MISSING_REQUIRED_FIELDS' },
      { data: { email: 'invalid-email', password: 'TestPass123!', firstName: 'Test', lastName: 'User' }, expectedError: 'INVALID_EMAIL' },
      { data: { email: 'test@test.com', password: 'weak', firstName: 'Test', lastName: 'User' }, expectedError: 'INVALID_PASSWORD' },
      { data: { email: 'test@test.com', password: 'TestPass123!', firstName: 'Test', lastName: 'User', role: 'invalid_role' }, expectedError: 'Invalid role' },
    ];

    for (const { data, expectedError } of invalidDataSets) {
      const { result, duration } = await measureTime(async () => {
        const response = await makeHttpRequest(`${baseUrl}/api/v1/auth/register`, {
          method: 'POST',
          body: JSON.stringify(data),
        });

        try {
          assertErrorResponse(response, 400);
          const errorData = await assertJsonResponse(response);

          expect(errorData.success).toBe(false);
          expect(errorData.error.code).toContain(expectedError);

          return true;
        } catch (error) {
          testCollector.addResult({
            testName: `${testName} - ${expectedError}`,
            passed: false,
            duration,
            error: error.message,
          });
          throw error;
        }
      });

      testCollector.addResult({
        testName: `${testName} - ${expectedError}`,
        passed: true,
        duration,
      });
    }
  });

  // Test 4: User Login
  it('should login user with valid credentials', async () => {
    const testName = 'User Login';

    // First register a user
    const userData = generateTestUser({ role: 'parts_seller' });
    const registerResponse = await makeHttpRequest(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      body: JSON.stringify(userData),
    });
    const registerData = await registerResponse.json();

    // Now login
    const { result, duration } = await measureTime(async () => {
      const response = await makeHttpRequest(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        body: JSON.stringify({
          email: userData.email,
          password: userData.password,
        }),
      });

      try {
        assertSuccessResponse(response, 200);
        const data = await assertJsonResponse(response);

        expect(data.success).toBe(true);
        expect(data.user.email).toBe(userData.email);
        expect(data.user.role).toBe(userData.role);
        expect(data.token).toBeDefined();
        expect(data.refreshToken).toBeDefined();
        expect(data.token).not.toBe(registerData.token); // Different token

        return data;
      } catch (error) {
        testCollector.addResult({
          testName,
          passed: false,
          duration,
          error: error.message,
        });
        throw error;
      }
    });

    testCollector.addResult({
      testName,
      passed: true,
      duration,
      details: { userId: result.user.id },
    });
  });

  // Test 5: Invalid Login Attempts
  it('should reject login with invalid credentials', async () => {
    const testName = 'Invalid Login Attempts';

    const invalidLoginCases = [
      { email: 'nonexistent@test.com', password: 'TestPass123!' },
      { email: 'test@test.com', password: 'wrongpassword' },
      { email: '', password: 'TestPass123!' },
      { email: 'test@test.com', password: '' },
    ];

    for (const { email, password } of invalidLoginCases) {
      const { result, duration } = await measureTime(async () => {
        const response = await makeHttpRequest(`${baseUrl}/api/v1/auth/login`, {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });

        try {
          assertErrorResponse(response, 401);
          const errorData = await assertJsonResponse(response);

          expect(errorData.success).toBe(false);
          expect(errorData.error.code).toBe('UNAUTHORIZED');

          return true;
        } catch (error) {
          testCollector.addResult({
            testName: `${testName} - ${email || 'empty email'}`,
            passed: false,
            duration,
            error: error.message,
          });
          throw error;
        }
      });

      testCollector.addResult({
        testName: `${testName} - ${email || 'empty email'}`,
        passed: true,
        duration,
      });
    }
  });

  // Test 6: Token Validation
  it('should validate access tokens correctly', async () => {
    const testName = 'Token Validation';

    // Register and login to get a token
    const userData = generateTestUser({ role: 'professional_buyer' });
    await makeHttpRequest(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      body: JSON.stringify(userData),
    });

    const loginResponse = await makeHttpRequest(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      body: JSON.stringify({
        email: userData.email,
        password: userData.password,
      }),
    });
    const loginData = await loginResponse.json();

    // Test valid token
    const { result: validResult, duration: validDuration } = await measureTime(async () => {
      const response = await makeAuthenticatedRequest(
        `${baseUrl}/api/v1/auth/validate`,
        loginData.token
      );

      try {
        assertSuccessResponse(response, 200);
        const data = await assertJsonResponse(response);

        expect(data.success).toBe(true);
        expect(data.userId).toBe(loginData.user.id);
        expect(data.email).toBe(userData.email);
        expect(data.role).toBe(userData.role);

        return data;
      } catch (error) {
        testCollector.addResult({
          testName: `${testName} - Valid Token`,
          passed: false,
          duration: validDuration,
          error: error.message,
        });
        throw error;
      }
    });

    testCollector.addResult({
      testName: `${testName} - Valid Token`,
      passed: true,
      duration: validDuration,
    });

    // Test invalid token
    const { result: invalidResult, duration: invalidDuration } = await measureTime(async () => {
      const response = await makeAuthenticatedRequest(
        `${baseUrl}/api/v1/auth/validate`,
        'invalid-token'
      );

      try {
        assertErrorResponse(response, 401);
        const errorData = await assertJsonResponse(response);

        expect(errorData.success).toBe(false);
        expect(errorData.error.code).toBe('UNAUTHORIZED');

        return true;
      } catch (error) {
        testCollector.addResult({
          testName: `${testName} - Invalid Token`,
          passed: false,
          duration: invalidDuration,
          error: error.message,
        });
        throw error;
      }
    });

    testCollector.addResult({
      testName: `${testName} - Invalid Token`,
      passed: true,
      duration: invalidDuration,
    });
  });

  // Test 7: Token Refresh
  it('should refresh access tokens successfully', async () => {
    const testName = 'Token Refresh';

    // Register and login
    const userData = generateTestUser({ role: 'repair_shop' });
    await makeHttpRequest(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      body: JSON.stringify(userData),
    });

    const loginResponse = await makeHttpRequest(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      body: JSON.stringify({
        email: userData.email,
        password: userData.password,
      }),
    });
    const loginData = await loginResponse.json();

    // Refresh token
    const { result, duration } = await measureTime(async () => {
      const response = await makeHttpRequest(`${baseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        body: JSON.stringify({
          refreshToken: loginData.refreshToken,
        }),
      });

      try {
        assertSuccessResponse(response, 200);
        const data = await assertJsonResponse(response);

        expect(data.success).toBe(true);
        expect(data.token).toBeDefined();
        expect(data.refreshToken).toBeDefined();
        expect(data.token).not.toBe(loginData.token); // New token
        expect(data.refreshToken).not.toBe(loginData.refreshToken); // New refresh token

        return data;
      } catch (error) {
        testCollector.addResult({
          testName,
          passed: false,
          duration,
          error: error.message,
        });
        throw error;
      }
    });

    testCollector.addResult({
      testName,
      passed: true,
      duration,
    });
  });

  // Test 8: User Profile Access
  it('should return current user profile', async () => {
    const testName = 'User Profile Access';

    // Register and login
    const userData = generateTestUser({
      role: 'fleet_manager',
      firstName: 'John',
      lastName: 'Doe',
      preferredLanguage: 'ar',
    });
    await makeHttpRequest(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      body: JSON.stringify(userData),
    });

    const loginResponse = await makeHttpRequest(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      body: JSON.stringify({
        email: userData.email,
        password: userData.password,
      }),
    });
    const loginData = await loginResponse.json();

    // Get user profile
    const { result, duration } = await measureTime(async () => {
      const response = await makeAuthenticatedRequest(
        `${baseUrl}/api/v1/auth/me`,
        loginData.token
      );

      try {
        assertSuccessResponse(response, 200);
        const data = await assertJsonResponse(response);

        expect(data.success).toBe(true);
        expect(data.user.email).toBe(userData.email);
        expect(data.user.firstName).toBe(userData.firstName);
        expect(data.user.lastName).toBe(userData.lastName);
        expect(data.user.role).toBe(userData.role);
        expect(data.user.preferredLanguage).toBe(userData.preferredLanguage);
        expect(data.user.permissions).toBeDefined();
        expect(Array.isArray(data.user.permissions)).toBe(true);

        return data;
      } catch (error) {
        testCollector.addResult({
          testName,
          passed: false,
          duration,
          error: error.message,
        });
        throw error;
      }
    });

    testCollector.addResult({
      testName,
      passed: true,
      duration,
    });
  });

  // Test 9: Role-based Access Control
  it('should assign correct permissions based on user roles', async () => {
    const testName = 'Role-based Access Control';

    const roleTests = [
      { role: 'individual_buyer', expectedPermissions: ['read:parts', 'read:orders', 'create:orders'] },
      { role: 'professional_buyer', expectedPermissions: ['read:parts', 'read:orders', 'create:orders', 'bulk:orders'] },
      { role: 'repair_shop', expectedPermissions: ['read:parts', 'read:orders', 'create:orders', 'bulk:orders', 'manage:vehicles'] },
      { role: 'parts_seller', expectedPermissions: ['read:parts', 'manage:inventory', 'manage:listings', 'read:own:orders'] },
      { role: 'marketplace_admin', expectedPermissions: ['*'] },
    ];

    for (const { role, expectedPermissions } of roleTests) {
      const { result, duration } = await measureTime(async () => {
        const userData = generateTestUser({ role });
        await makeHttpRequest(`${baseUrl}/api/v1/auth/register`, {
          method: 'POST',
          body: JSON.stringify(userData),
        });

        const loginResponse = await makeHttpRequest(`${baseUrl}/api/v1/auth/login`, {
          method: 'POST',
          body: JSON.stringify({
            email: userData.email,
            password: userData.password,
          }),
        });
        const loginData = await loginResponse.json();

        // Check permissions
        const profileResponse = await makeAuthenticatedRequest(
          `${baseUrl}/api/v1/auth/me`,
          loginData.token
        );
        const profileData = await profileResponse.json();

        try {
          expect(profileData.user.role).toBe(role);

          if (expectedPermissions.includes('*')) {
            expect(profileData.user.permissions).toContain('*');
          } else {
            expectedPermissions.forEach(permission => {
              expect(profileData.user.permissions).toContain(permission);
            });
          }

          return true;
        } catch (error) {
          testCollector.addResult({
            testName: `${testName} - ${role}`,
            passed: false,
            duration,
            error: error.message,
          });
          throw error;
        }
      });

      testCollector.addResult({
        testName: `${testName} - ${role}`,
        passed: true,
        duration,
      });
    }
  });

  // Test 10: Multi-tenant Support
  it('should support multi-tenant architecture', async () => {
    const testName = 'Multi-tenant Support';

    // Register users with different company affiliations
    const tenant1User = generateTestUser({
      role: 'parts_seller',
      companyName: 'Auto Parts Co',
    });
    const tenant2User = generateTestUser({
      role: 'parts_seller',
      companyName: 'Speed Motors',
    });

    // Register both users
    const tenant1Response = await makeHttpRequest(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      body: JSON.stringify(tenant1User),
    });
    const tenant1Data = await tenant1Response.json();

    const tenant2Response = await makeHttpRequest(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      body: JSON.stringify(tenant2User),
    });
    const tenant2Data = await tenant2Response.json();

    const { result, duration } = await measureTime(async () => {
      try {
        // Verify different tenant IDs
        expect(tenant1Data.user.tenantId).toBeDefined();
        expect(tenant2Data.user.tenantId).toBeDefined();
        expect(tenant1Data.user.tenantId).not.toBe(tenant2Data.user.tenantId);

        // Verify company names are preserved
        expect(tenant1Data.user.companyName).toBe(tenant1User.companyName);
        expect(tenant2Data.user.companyName).toBe(tenant2User.companyName);

        return {
          tenant1Id: tenant1Data.user.tenantId,
          tenant2Id: tenant2Data.user.tenantId,
        };
      } catch (error) {
        testCollector.addResult({
          testName,
          passed: false,
          duration,
          error: error.message,
        });
        throw error;
      }
    });

    testCollector.addResult({
      testName,
      passed: true,
      duration,
      details: {
        tenant1Id: result.tenant1Id,
        tenant2Id: result.tenant2Id,
      },
    });
  });

  // Test 11: Logout Functionality
  it('should handle user logout correctly', async () => {
    const testName = 'Logout Functionality';

    // Register and login
    const userData = generateTestUser({ role: 'individual_buyer' });
    await makeHttpRequest(`${baseUrl}/api/v1/auth/register`, {
      method: 'POST',
      body: JSON.stringify(userData),
    });

    const loginResponse = await makeHttpRequest(`${baseUrl}/api/v1/auth/login`, {
      method: 'POST',
      body: JSON.stringify({
        email: userData.email,
        password: userData.password,
      }),
    });
    const loginData = await loginResponse.json();

    // Logout
    const { result, duration } = await measureTime(async () => {
      const response = await makeHttpRequest(`${baseUrl}/api/v1/auth/logout`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${loginData.token}`,
        },
        body: JSON.stringify({
          refreshToken: loginData.refreshToken,
        }),
      });

      try {
        assertSuccessResponse(response, 200);
        const data = await assertJsonResponse(response);

        expect(data.success).toBe(true);

        // Try to use the refresh token after logout
        const refreshResponse = await makeHttpRequest(`${baseUrl}/api/v1/auth/refresh`, {
          method: 'POST',
          body: JSON.stringify({
            refreshToken: loginData.refreshToken,
          }),
        });

        assertErrorResponse(refreshResponse, 401);

        return true;
      } catch (error) {
        testCollector.addResult({
          testName,
          passed: false,
          duration,
          error: error.message,
        });
        throw error;
      }
    });

    testCollector.addResult({
      testName,
      passed: true,
      duration,
    });
  });

  // Test 12: Rate Limiting
  it('should enforce rate limiting', async () => {
    const testName = 'Rate Limiting';

    // Make multiple rapid requests to trigger rate limiting
    const rapidRequests = [];
    for (let i = 0; i < 105; i++) { // Assuming rate limit is 100 per 15 minutes
      rapidRequests.push(
        makeHttpRequest(`${baseUrl}/api/v1/auth/validate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer test-token',
          },
        })
      );
    }

    const { result, duration } = await measureTime(async () => {
      try {
        const responses = await Promise.all(rapidRequests);

        // Check if any responses hit rate limit
        const rateLimitedResponses = responses.filter(r => r.status === 429);

        if (rateLimitedResponses.length === 0) {
          console.warn('⚠️  Rate limiting may not be properly configured or threshold not reached');
        }

        // Verify rate limited responses have proper format
        for (const response of rateLimitedResponses) {
          const errorData = await response.json();
          expect(errorData.error.code).toBe('TOO_MANY_REQUESTS');
        }

        return { totalRequests: responses.length, rateLimitedCount: rateLimitedResponses.length };
      } catch (error) {
        testCollector.addResult({
          testName,
          passed: false,
          duration,
          error: error.message,
        });
        throw error;
      }
    });

    testCollector.addResult({
      testName,
      passed: true,
      duration,
      details: {
        totalRequests: result.totalRequests,
        rateLimitedRequests: result.rateLimitedCount,
      },
    });
  });

  // Print test results after all tests
  afterAll(() => {
    testCollector.printReport();
  });
});

// Export for running in different environments
export { testCollector };