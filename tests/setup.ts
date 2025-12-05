import { config } from 'dotenv';

// Load test environment variables
config({ path: '.env.test' });

// Global test configuration
process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error';

// Set up global test timeout
jest.setTimeout(30000);

// Mock console methods to reduce noise in tests
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};

// Global test utilities
global.testUtils = {
  generateTestEmail: () => `test-${Date.now()}@example.com`,
  generateTestPhone: () => `+971${Math.floor(Math.random() * 9000000000) + 1000000000}`,
  generateTestVIN: () => `1HGCM82633A${Math.floor(Math.random() * 100000).toString().padStart(5, '0')}`,
  generateUUID: () => `test-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,

  wait: (ms: number) => new Promise(resolve => setTimeout(resolve, ms)),

  createTestUser: () => ({
    email: global.testUtils.generateTestEmail(),
    password: 'TestPassword123!',
    firstName: 'Test',
    lastName: 'User',
    phone: global.testUtils.generateTestPhone(),
    businessName: 'Test Business',
    businessLicense: 'TEST-LICENSE-123',
    tenantId: 'test-tenant-1'
  }),

  createTestPart: () => ({
    partNumber: `TEST-${Date.now()}`,
    name: 'Test Part',
    description: 'Test Part Description',
    brand: 'TestBrand',
    category: 'Engine',
    price: 100.00,
    quantity: 50,
    compatibility: {
      makes: ['Toyota', 'Honda'],
      models: ['Camry', 'Accord'],
      years: [2020, 2021, 2022, 2023, 2024]
    }
  })
};

// Setup and teardown hooks
beforeAll(async () => {
  // Global setup before all tests
  console.log('🧪 Starting test suite...');
});

afterAll(async () => {
  // Global cleanup after all tests
  console.log('🧹 Test suite completed');
});

beforeEach(async () => {
  // Setup before each test
  jest.clearAllMocks();
});

afterEach(async () => {
  // Cleanup after each test
  jest.restoreAllMocks();
});