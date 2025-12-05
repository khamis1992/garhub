/**
 * Vehicle Service Integration Tests
 *
 * Tests vehicle-related functionality including:
 * - VIN decoding and validation
 * - Vehicle compatibility checking
 * - Vehicle data management
 * - GCC market support
 * - Performance optimization
 */

import {
  setupTestDatabase,
  setupTestRedis,
  cleanupTestData,
  teardownTestEnvironment,
  generateTestVehicleData,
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

describe('Vehicle Service Integration Tests', () => {
  let db: any;
  let redis: any;
  let baseUrl: string;
  let authToken: string;
  let testUser: any;

  beforeAll(async () => {
    db = await setupTestDatabase();
    redis = await setupTestRedis();
    baseUrl = testConfig.services.vehicle.url;

    // Setup authenticated user for vehicle service tests
    const authUrl = testConfig.services.auth.url;
    const userData = generateTestUser({ role: 'repair_shop' });

    // Register user
    await makeHttpRequest(`${authUrl}/api/v1/auth/register`, {
      method: 'POST',
      body: JSON.stringify(userData),
    });

    // Login to get token
    const loginResponse = await makeHttpRequest(`${authUrl}/api/v1/auth/login`, {
      method: 'POST',
      body: JSON.stringify({
        email: userData.email,
        password: userData.password,
      }),
    });
    const loginData = await loginResponse.json();
    authToken = loginData.token;
    testUser = loginData.user;
  });

  afterAll(async () => {
    await teardownTestEnvironment();
  });

  beforeEach(async () => {
    await cleanupTestData();
  });

  // Test 1: Service Health Check
  it('should respond to health check', async () => {
    const testName = 'Vehicle Service Health Check';

    const { result, duration } = await measureTime(async () => {
      const response = await makeHttpRequest(`${baseUrl}/health`);

      try {
        assertSuccessResponse(response, 200);
        const data = await assertJsonResponse(response);

        expect(data.status).toBe('healthy');
        expect(data.service).toBe('vehicle-service');
        expect(data.checks).toBeDefined();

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

  // Test 2: VIN Validation
  it('should validate VIN format correctly', async () => {
    const testName = 'VIN Validation';

    const testCases = [
      { vin: '1HGCM82633A004352', valid: true, description: 'Valid US VIN' },
      { vin: 'JH4KA9650MC001234', valid: true, description: 'Valid Japanese VIN' },
      { vin: 'WBA0A12050A123456', valid: true, description: 'Valid European VIN' },
      { vin: '12345678901234567', valid: true, description: 'Valid 17-character VIN' },
      { vin: '1HGCM82633A00435', valid: false, description: 'Too short (16 chars)' },
      { vin: '1HGCM82633A0043521', valid: false, description: 'Too long (18 chars)' },
      { vin: '1HGCM8263A004352', valid: false, description: 'Invalid format' },
      { vin: '', valid: false, description: 'Empty VIN' },
      { vin: 'I', valid: false, description: 'Single character' },
    ];

    for (const { vin, valid, description } of testCases) {
      const { result, duration } = await measureTime(async () => {
        const response = await makeAuthenticatedRequest(
          `${baseUrl}/api/v1/vehicles/validate-vin`,
          authToken,
          {
            method: 'POST',
            body: JSON.stringify({ vin }),
          }
        );

        try {
          if (valid) {
            assertSuccessResponse(response, 200);
          } else {
            assertErrorResponse(response, 400);
          }

          const data = await assertJsonResponse(response);
          expect(data.valid).toBe(valid);

          return true;
        } catch (error) {
          testCollector.addResult({
            testName: `${testName} - ${description}`,
            passed: false,
            duration,
            error: error.message,
          });
          throw error;
        }
      });

      testCollector.addResult({
        testName: `${testName} - ${description}`,
        passed: true,
        duration,
      });
    }
  });

  // Test 3: VIN Decoding
  it('should decode VIN and extract vehicle information', async () => {
    const testName = 'VIN Decoding';

    const testVins = [
      '1HGCM82633A004352', // Honda Accord
      '1FTFW1ET5DFC12345', // Ford F-150
      '2C3CDYAG3EH123456', // Dodge Charger
      'JH4KA9650MC001234', // Acura Integra
    ];

    for (const vin of testVins) {
      const { result, duration } = await measureTime(async () => {
        const response = await makeAuthenticatedRequest(
          `${baseUrl}/api/v1/vehicles/decode-vin`,
          authToken,
          {
            method: 'POST',
            body: JSON.stringify({ vin }),
          }
        );

        try {
          assertSuccessResponse(response, 200);
          const data = await assertJsonResponse(response);

          expect(data.success).toBe(true);
          expect(data.vin).toBe(vin);
          expect(data.vehicle).toBeDefined();
          expect(data.vehicle.make).toBeDefined();
          expect(data.vehicle.model).toBeDefined();
          expect(data.vehicle.year).toBeDefined();
          expect(data.vehicle.trim).toBeDefined();
          expect(data.decodedAt).toBeDefined();

          // Check for cached result
          if (data.cached) {
            expect(data.cacheHit).toBe(true);
          }

          return data;
        } catch (error) {
          testCollector.addResult({
            testName: `${testName} - ${vin}`,
            passed: false,
            duration,
            error: error.message,
          });
          throw error;
        }
      });

      testCollector.addResult({
        testName: `${testName} - ${vin}`,
        passed: true,
        duration,
        details: { cached: result?.cached },
      });
    }
  });

  // Test 4: Vehicle Creation
  it('should create vehicle records from VIN data', async () => {
    const testName = 'Vehicle Creation from VIN';

    const vehicleData = generateTestVehicleData({
      vin: '1HGCM82633A004352',
      make: 'Honda',
      model: 'Accord',
      year: 2023,
      trim: 'EX-L',
      engine: '1.5L Turbo',
      transmission: 'CVT',
      drivetrain: 'FWD',
    });

    const { result, duration } = await measureTime(async () => {
      const response = await makeAuthenticatedRequest(
        `${baseUrl}/api/v1/vehicles`,
        authToken,
        {
          method: 'POST',
          body: JSON.stringify(vehicleData),
        }
      );

      try {
        assertSuccessResponse(response, 201);
        const data = await assertJsonResponse(response);

        expect(data.success).toBe(true);
        expect(data.vehicle.id).toBeDefined();
        expect(data.vehicle.vin).toBe(vehicleData.vin);
        expect(data.vehicle.make).toBe(vehicleData.make);
        expect(data.vehicle.model).toBe(vehicleData.model);
        expect(data.vehicle.year).toBe(vehicleData.year);
        expect(data.vehicle.tenantId).toBe(testUser.tenantId);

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
      details: { vehicleId: result.vehicle.id },
    });
  });

  // Test 5: Vehicle Search
  it('should search vehicles with filters', async () => {
    const testName = 'Vehicle Search';

    // Create test vehicles first
    const testVehicles = [
      { make: 'Toyota', model: 'Camry', year: 2022, trim: 'LE' },
      { make: 'Toyota', model: 'Corolla', year: 2023, trim: 'SE' },
      { make: 'Honda', model: 'Accord', year: 2022, trim: 'EX' },
      { make: 'Toyota', model: 'Camry', year: 2023, trim: 'XLE' },
    ];

    const createdVehicles = [];
    for (const vehicle of testVehicles) {
      const response = await makeAuthenticatedRequest(
        `${baseUrl}/api/v1/vehicles`,
        authToken,
        {
          method: 'POST',
          body: JSON.stringify(generateTestVehicleData(vehicle)),
        }
      );
      const data = await response.json();
      createdVehicles.push(data.vehicle);
    }

    // Test search filters
    const searchFilters = [
      { filter: { make: 'Toyota' }, expectedCount: 3 },
      { filter: { make: 'Toyota', model: 'Camry' }, expectedCount: 2 },
      { filter: { year: 2022 }, expectedCount: 2 },
      { filter: { make: 'Honda' }, expectedCount: 1 },
    ];

    for (const { filter, expectedCount } of searchFilters) {
      const { result, duration } = await measureTime(async () => {
        const params = new URLSearchParams(filter);
        const response = await makeAuthenticatedRequest(
          `${baseUrl}/api/v1/vehicles/search?${params}`,
          authToken
        );

        try {
          assertSuccessResponse(response, 200);
          const data = await assertJsonResponse(response);

          expect(data.success).toBe(true);
          expect(data.vehicles).toBeDefined();
          expect(data.vehicles.length).toBe(expectedCount);
          expect(data.pagination).toBeDefined();

          return data;
        } catch (error) {
          testCollector.addResult({
            testName: `${testName} - ${JSON.stringify(filter)}`,
            passed: false,
            duration,
            error: error.message,
          });
          throw error;
        }
      });

      testCollector.addResult({
        testName: `${testName} - ${JSON.stringify(filter)}`,
        passed: true,
        duration,
        details: { found: result?.vehicles?.length, expected: expectedCount },
      });
    }
  });

  // Test 6: Parts Compatibility Check
  it('should check parts compatibility for vehicles', async () => {
    const testName = 'Parts Compatibility Check';

    // Create a test vehicle
    const vehicleData = generateTestVehicleData({
      vin: '1HGCM82633A004352',
      make: 'Honda',
      model: 'Accord',
      year: 2023,
      trim: 'EX-L',
    });

    const vehicleResponse = await makeAuthenticatedRequest(
      `${baseUrl}/api/v1/vehicles`,
      authToken,
      {
        method: 'POST',
        body: JSON.stringify(vehicleData),
      }
    );
    const vehicleResult = await vehicleResponse.json();

    // Test compatibility with different parts
    const testParts = [
      { partNumber: '15400-PLM-A01', name: 'Oil Filter', expectedCompatible: true },
      { partNumber: '17950-5A0-A01', name: 'Air Filter', expectedCompatible: true },
      { partNumber: '89733-0402', name: 'Spark Plug', expectedCompatible: true },
      { partNumber: 'INVALID-PART', name: 'Invalid Part', expectedCompatible: false },
    ];

    for (const { partNumber, name, expectedCompatible } of testParts) {
      const { result, duration } = await measureTime(async () => {
        const response = await makeAuthenticatedRequest(
          `${baseUrl}/api/v1/vehicles/${vehicleResult.vehicle.id}/compatibility`,
          authToken,
          {
            method: 'POST',
            body: JSON.stringify({ partNumber }),
          }
        );

        try {
          assertSuccessResponse(response, 200);
          const data = await assertJsonResponse(response);

          expect(data.success).toBe(true);
          expect(data.partNumber).toBe(partNumber);
          expect(data.compatible).toBe(expectedCompatible);
          expect(data.confidence).toBeDefined();
          expect(data.checkedAt).toBeDefined();

          if (expectedCompatible) {
            expect(data.reasons).toBeDefined();
            expect(Array.isArray(data.reasons)).toBe(true);
          }

          return data;
        } catch (error) {
          testCollector.addResult({
            testName: `${testName} - ${name}`,
            passed: false,
            duration,
            error: error.message,
          });
          throw error;
        }
      });

      testCollector.addResult({
        testName: `${testName} - ${name}`,
        passed: true,
        duration,
        details: {
          compatible: result?.compatible,
          confidence: result?.confidence,
        },
      });
    }
  });

  // Test 7: GCC Market Support
  it('should support GCC market vehicle data', async () => {
    const testName = 'GCC Market Support';

    const gccVehicles = [
      {
        vin: 'JTDKB20U993123456',
        make: 'Toyota',
        model: 'Land Cruiser',
        year: 2023,
        trim: 'VXR',
        market: 'GCC',
        specifications: {
          fuelType: 'Petrol',
          engineCapacity: '4.0L',
          transmission: 'Automatic',
          drivetrain: '4WD',
          seating: 8,
        },
      },
      {
        vin: 'JMZKK6M36K1123456',
        make: 'Nissan',
        model: 'Patrol',
        year: 2023,
        trim: 'LE',
        market: 'GCC',
        specifications: {
          fuelType: 'Petrol',
          engineCapacity: '5.6L',
          transmission: 'Automatic',
          drivetrain: '4WD',
          seating: 7,
        },
      },
    ];

    for (const vehicle of gccVehicles) {
      const { result, duration } = await measureTime(async () => {
        const response = await makeAuthenticatedRequest(
          `${baseUrl}/api/v1/vehicles`,
          authToken,
          {
            method: 'POST',
            body: JSON.stringify(vehicle),
          }
        );

        try {
          assertSuccessResponse(response, 201);
          const data = await assertJsonResponse(response);

          expect(data.success).toBe(true);
          expect(data.vehicle.market).toBe(vehicle.market);
          expect(data.vehicle.specifications).toBeDefined();
          expect(data.vehicle.specifications.fuelType).toBe(vehicle.specifications.fuelType);

          return data;
        } catch (error) {
          testCollector.addResult({
            testName: `${testName} - ${vehicle.make} ${vehicle.model}`,
            passed: false,
            duration,
            error: error.message,
          });
          throw error;
        }
      });

      testCollector.addResult({
        testName: `${testName} - ${vehicle.make} ${vehicle.model}`,
        passed: true,
        duration,
      });
    }
  });

  // Test 8: Multi-language Support
  it('should support Arabic language for vehicle data', async () => {
    const testName = 'Multi-language Support (Arabic)';

    const arabicVehicleData = generateTestVehicleData({
      vin: '1HGCM82633A004352',
      make: 'تويوتا',
      model: 'كامري',
      trim: 'لي',
      description: 'سيارة سيدان فاخرة',
    });

    const { result, duration } = await measureTime(async () => {
      const response = await makeAuthenticatedRequest(
        `${baseUrl}/api/v1/vehicles`,
        authToken,
        {
          method: 'POST',
          body: JSON.stringify(arabicVehicleData),
          headers: {
            'Accept-Language': 'ar',
          },
        }
      );

      try {
        assertSuccessResponse(response, 201);
        const data = await assertJsonResponse(response);

        expect(data.success).toBe(true);
        expect(data.vehicle.make).toBe('تويوتا');
        expect(data.vehicle.model).toBe('كامري');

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

  // Test 9: Performance - VIN Decoding Cache
  it('should cache VIN decoding results for performance', async () => {
    const testName = 'VIN Decoding Performance Cache';

    const testVin = '1HGCM82633A004352';

    // First decode request (should be slower, may hit external API)
    const { result: firstResult, duration: firstDuration } = await measureTime(async () => {
      const response = await makeAuthenticatedRequest(
        `${baseUrl}/api/v1/vehicles/decode-vin`,
        authToken,
        {
          method: 'POST',
          body: JSON.stringify({ vin: testVin }),
        }
      );

      assertSuccessResponse(response, 200);
      return response.json();
    });

    // Second decode request (should be faster, from cache)
    const { result: secondResult, duration: secondDuration } = await measureTime(async () => {
      const response = await makeAuthenticatedRequest(
        `${baseUrl}/api/v1/vehicles/decode-vin`,
        authToken,
        {
          method: 'POST',
          body: JSON.stringify({ vin: testVin }),
        }
      );

      assertSuccessResponse(response, 200);
      return response.json();
    });

    try {
      // Verify both requests returned the same data
      expect(firstResult.vehicle.vin).toBe(testVin);
      expect(secondResult.vehicle.vin).toBe(testVin);
      expect(firstResult.vehicle.make).toBe(secondResult.vehicle.make);

      // Second request should be cached
      expect(secondResult.cached).toBe(true);

      // Second request should be significantly faster
      const speedImprovement = firstDuration - secondDuration;
      expect(speedImprovement).toBeGreaterThan(0);

      testCollector.addResult({
        testName,
        passed: true,
        duration: firstDuration + secondDuration,
        details: {
          firstRequest: firstDuration,
          secondRequest: secondDuration,
          speedImprovement,
          cacheWorking: secondResult.cached,
        },
      });
    } catch (error) {
      testCollector.addResult({
        testName,
        passed: false,
        duration: firstDuration + secondDuration,
        error: error.message,
      });
    }
  });

  // Test 10: Error Handling
  it('should handle errors gracefully', async () => {
    const testName = 'Error Handling';

    const errorCases = [
      {
        description: 'Invalid VIN format',
        endpoint: '/api/v1/vehicles/decode-vin',
        payload: { vin: 'INVALID' },
        expectedStatus: 400,
      },
      {
        description: 'Missing required fields',
        endpoint: '/api/v1/vehicles',
        payload: { make: 'Toyota' }, // Missing required fields
        expectedStatus: 400,
      },
      {
        description: 'Invalid vehicle ID',
        endpoint: '/api/v1/vehicles/invalid-id/compatibility',
        payload: { partNumber: 'TEST-PART' },
        expectedStatus: 404,
      },
      {
        description: 'Unauthorized access',
        endpoint: '/api/v1/vehicles',
        payload: { vin: '1HGCM82633A004352' },
        expectedStatus: 401,
        skipAuth: true,
      },
    ];

    for (const { description, endpoint, payload, expectedStatus, skipAuth } of errorCases) {
      const { result, duration } = await measureTime(async () => {
        let response;

        if (skipAuth) {
          response = await makeHttpRequest(`${baseUrl}${endpoint}`, {
            method: 'POST',
            body: JSON.stringify(payload),
          });
        } else {
          response = await makeAuthenticatedRequest(`${baseUrl}${endpoint}`, authToken, {
            method: 'POST',
            body: JSON.stringify(payload),
          });
        }

        try {
          assertErrorResponse(response, expectedStatus);
          const errorData = await assertJsonResponse(response);

          expect(errorData.success).toBe(false);
          expect(errorData.error).toBeDefined();
          expect(errorData.error.code).toBeDefined();

          return errorData;
        } catch (error) {
          testCollector.addResult({
            testName: `${testName} - ${description}`,
            passed: false,
            duration,
            error: error.message,
          });
          throw error;
        }
      });

      testCollector.addResult({
        testName: `${testName} - ${description}`,
        passed: true,
        duration,
      });
    }
  });

  // Test 11: Concurrent Requests
  it('should handle concurrent requests efficiently', async () => {
    const testName = 'Concurrent Requests Handling';

    const concurrentRequests = [];
    const requestCount = 10;

    // Create multiple simultaneous VIN decode requests
    for (let i = 0; i < requestCount; i++) {
      concurrentRequests.push(
        makeAuthenticatedRequest(
          `${baseUrl}/api/v1/vehicles/decode-vin`,
          authToken,
          {
            method: 'POST',
            body: JSON.stringify({
              vin: `1HGCM82633A00435${i}`,
            }),
          }
        )
      );
    }

    const { result, duration } = await measureTime(async () => {
      try {
        const responses = await Promise.all(concurrentRequests);

        // Check that all requests completed successfully
        for (const response of responses) {
          assertSuccessResponse(response, 200);
          const data = await assertJsonResponse(response);
          expect(data.success).toBe(true);
        }

        return { successCount: responses.length };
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
        totalRequests: requestCount,
        successfulRequests: result.successCount,
        averageTimePerRequest: duration / requestCount,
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