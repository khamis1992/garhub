/**
 * Integration Tests Configuration
 *
 * Sets up the testing environment for GarHub integration testing
 */

import { Pool } from 'pg';
import Redis from 'ioredis';
import dotenv from 'dotenv';

// Load test environment variables
dotenv.config({ path: '../.env.test' });

export interface TestConfig {
  database: {
    host: string;
    port: number;
    database: string;
    user: string;
    password: string;
  };
  redis: {
    host: string;
    port: number;
    password?: string;
  };
  services: {
    auth: { port: number; url: string };
    vehicle: { port: number; url: string };
    parts: { port: number; url: string };
  };
  testTimeout: number;
  testData: {
    testUsers: number;
    testVehicles: number;
    testParts: number;
  };
}

export const testConfig: TestConfig = {
  database: {
    host: process.env.TEST_DB_HOST || 'localhost',
    port: parseInt(process.env.TEST_DB_PORT || '5432'),
    database: process.env.TEST_DB_NAME || 'garhub_test',
    user: process.env.TEST_DB_USER || 'test',
    password: process.env.TEST_DB_PASSWORD || 'test123',
  },
  redis: {
    host: process.env.TEST_REDIS_HOST || 'localhost',
    port: parseInt(process.env.TEST_REDIS_PORT || '6379'),
    password: process.env.TEST_REDIS_PASSWORD || 'test123',
  },
  services: {
    auth: {
      port: parseInt(process.env.AUTH_SERVICE_PORT || '3001'),
      url: process.env.AUTH_SERVICE_URL || 'http://localhost:3001',
    },
    vehicle: {
      port: parseInt(process.env.VEHICLE_SERVICE_PORT || '3003'),
      url: process.env.VEHICLE_SERVICE_URL || 'http://localhost:3003',
    },
    parts: {
      port: parseInt(process.env.PARTS_SERVICE_PORT || '3004'),
      url: process.env.PARTS_SERVICE_URL || 'http://localhost:3004',
    },
  },
  testTimeout: parseInt(process.env.TEST_TIMEOUT || '30000'),
  testData: {
    testUsers: parseInt(process.env.TEST_USERS_COUNT || '50'),
    testVehicles: parseInt(process.env.TEST_VEHICLES_COUNT || '100'),
    testParts: parseInt(process.env.TEST_PARTS_COUNT || '500'),
  },
};

// Database connection for tests
let testDb: Pool;

export async function setupTestDatabase(): Promise<Pool> {
  testDb = new Pool({
    host: testConfig.database.host,
    port: testConfig.database.port,
    database: testConfig.database.database,
    user: testConfig.database.user,
    password: testConfig.database.password,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 2000,
  });

  // Test connection
  try {
    await testDb.query('SELECT NOW()');
    console.log('✅ Test database connected successfully');
  } catch (error) {
    console.error('❌ Failed to connect to test database:', error);
    throw error;
  }

  return testDb;
}

// Redis connection for tests
let testRedis: Redis;

export async function setupTestRedis(): Promise<Redis> {
  testRedis = new Redis({
    host: testConfig.redis.host,
    port: testConfig.redis.port,
    password: testConfig.redis.password,
    retryDelayOnFailover: 100,
    maxRetriesPerRequest: 3,
  });

  // Test connection
  try {
    await testRedis.ping();
    console.log('✅ Test Redis connected successfully');
  } catch (error) {
    console.error('❌ Failed to connect to test Redis:', error);
    throw error;
  }

  return testRedis;
}

// Cleanup test data
export async function cleanupTestData(): Promise<void> {
  if (testDb) {
    // Clean up tables in correct order (respecting foreign keys)
    const cleanupOrder = [
      'audit_logs',
      'order_items',
      'orders',
      'inventory_items',
      'parts_listings',
      'parts_compatibility',
      'parts',
      'vehicle_trims',
      'vehicle_models',
      'vehicle_makes',
      'users',
      'tenants',
    ];

    for (const table of cleanupOrder) {
      try {
        await testDb.query(`DELETE FROM ${table} WHERE 1=1`);
        console.log(`✅ Cleaned table: ${table}`);
      } catch (error) {
        console.log(`⚠️  Could not clean table ${table}:`, error.message);
      }
    }
  }

  if (testRedis) {
    try {
      await testRedis.flushdb();
      console.log('✅ Cleaned Redis cache');
    } catch (error) {
      console.error('❌ Failed to clean Redis:', error);
    }
  }
}

// Close connections
export async function teardownTestEnvironment(): Promise<void> {
  if (testDb) {
    await testDb.end();
    console.log('✅ Test database connection closed');
  }

  if (testRedis) {
    await testRedis.quit();
    console.log('✅ Test Redis connection closed');
  }
}

// Test data generators
export function generateTestUser(overrides: any = {}) {
  const roles = ['individual_buyer', 'professional_buyer', 'repair_shop', 'parts_seller'];
  const randomRole = roles[Math.floor(Math.random() * roles.length)];

  return {
    email: `test-${Date.now()}-${Math.random().toString(36).substring(7)}@test.com`,
    password: 'TestPass123!',
    firstName: 'Test',
    lastName: 'User',
    role: randomRole,
    preferredLanguage: Math.random() > 0.5 ? 'en' : 'ar',
    phone: `+9715${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`,
    companyName: `Test Company ${Date.now()}`,
    businessType: 'auto_parts',
    ...overrides,
  };
}

export function generateTestVehicleData(overrides: any = {}) {
  return {
    vin: `1HGCM82633A${Math.floor(Math.random() * 100000).toString().padStart(5, '0')}`,
    make: 'Toyota',
    model: 'Camry',
    year: 2020 + Math.floor(Math.random() * 4),
    trim: 'LE',
    engine: '2.5L I4',
    transmission: 'Automatic',
    ...overrides,
  };
}

export function generateTestPartData(overrides: any = {}) {
  return {
    partNumber: `PART-${Date.now()}-${Math.random().toString(36).substring(7).toUpperCase()}`,
    brand: 'Bosch',
    name: 'Oil Filter',
    category: 'engine',
    subcategory: 'oil_filter',
    description: 'High-quality oil filter for engine protection',
    price: Math.floor(Math.random() * 500) + 10,
    weight: Math.floor(Math.random() * 10) + 0.5,
    ...overrides,
  };
}

// HTTP test helpers
export async function makeHttpRequest(url: string, options: RequestInit = {}): Promise<Response> {
  const defaultOptions = {
    headers: {
      'Content-Type': 'application/json',
      'X-Request-ID': `test-${Date.now()}-${Math.random().toString(36).substring(7)}`,
    },
  };

  const response = await fetch(url, { ...defaultOptions, ...options });
  return response;
}

export async function makeAuthenticatedRequest(
  url: string,
  token: string,
  options: RequestInit = {}
): Promise<Response> {
  const defaultOptions = {
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${token}`,
      'X-Request-ID': `test-${Date.now()}-${Math.random().toString(36).substring(7)}`,
    },
  };

  const response = await fetch(url, { ...defaultOptions, ...options });
  return response;
}

// Test assertions
export function assertSuccessResponse(response: Response, expectedStatus = 200) {
  if (response.status !== expectedStatus) {
    throw new Error(`Expected status ${expectedStatus}, got ${response.status}`);
  }
}

export function assertErrorResponse(response: Response, expectedStatus: number) {
  if (response.status !== expectedStatus) {
    throw new Error(`Expected error status ${expectedStatus}, got ${response.status}`);
  }
}

export async function assertJsonResponse(response: Response) {
  const contentType = response.headers.get('content-type');
  if (!contentType || !contentType.includes('application/json')) {
    throw new Error('Expected JSON response');
  }
  return response.json();
}

export function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Performance measurement
export function measureTime<T>(fn: () => Promise<T>): Promise<{ result: T; duration: number }> {
  return new Promise(async (resolve) => {
    const start = Date.now();
    try {
      const result = await fn();
      const duration = Date.now() - start;
      resolve({ result, duration });
    } catch (error) {
      const duration = Date.now() - start;
      resolve({ result: null, duration });
      throw error;
    }
  });
}

// Test result collector
export interface TestResult {
  testName: string;
  passed: boolean;
  duration: number;
  error?: string;
  details?: any;
}

export class TestCollector {
  private results: TestResult[] = [];

  addResult(result: TestResult) {
    this.results.push(result);
  }

  getResults(): TestResult[] {
    return this.results;
  }

  getSummary(): { passed: number; failed: number; total: number; totalTime: number } {
    const passed = this.results.filter(r => r.passed).length;
    const failed = this.results.length - passed;
    const totalTime = this.results.reduce((sum, r) => sum + r.duration, 0);

    return {
      passed,
      failed,
      total: this.results.length,
      totalTime,
    };
  }

  printReport() {
    const summary = this.getSummary();

    console.log('\n' + '='.repeat(80));
    console.log('🧪 GARHUB INTEGRATION TEST REPORT');
    console.log('='.repeat(80));
    console.log(`✅ Passed: ${summary.passed}`);
    console.log(`❌ Failed: ${summary.failed}`);
    console.log(`📊 Total: ${summary.total}`);
    console.log(`⏱️  Total Time: ${summary.totalTime}ms`);
    console.log('='.repeat(80));

    if (summary.failed > 0) {
      console.log('\n❌ Failed Tests:');
      this.results
        .filter(r => !r.passed)
        .forEach(r => {
          console.log(`  - ${r.testName}: ${r.error}`);
        });
    }

    console.log('\n📝 Detailed Results:');
    this.results.forEach(r => {
      const status = r.passed ? '✅' : '❌';
      console.log(`  ${status} ${r.testName} (${r.duration}ms)`);
      if (!r.passed && r.error) {
        console.log(`    Error: ${r.error}`);
      }
    });
    console.log('='.repeat(80) + '\n');
  }
}