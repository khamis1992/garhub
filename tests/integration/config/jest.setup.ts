/**
 * Jest Configuration Setup for Integration Tests
 */

import { config } from 'dotenv';

// Load test environment variables
config({ path: '../../.env.test' });

// Set test timeout for async operations
jest.setTimeout(60000);

// Global test configuration
global.console = {
  ...console,
  // Uncomment to silence console.log during tests
  // log: jest.fn(),
  // warn: jest.fn(),
  // error: jest.fn(),
};

// Global test utilities
global.testUtils = {
  generateRequestId: () => `test-${Date.now()}-${Math.random().toString(36).substring(7)}`,
  delay: (ms: number) => new Promise(resolve => setTimeout(resolve, ms)),
  generateRandomEmail: () => `test-${Date.now()}-${Math.random().toString(36).substring(7)}@test.com`,
  generateRandomString: (length: number) => Math.random().toString(36).substring(2, 2 + length),
};

// Setup and teardown hooks
beforeAll(async () => {
  console.log('🚀 Starting integration test suite...');
  console.log(`📅 Test Date: ${new Date().toISOString()}`);
  console.log(`🌍 Test Environment: ${process.env.NODE_ENV || 'test'}`);

  // Test database connection could be verified here
  // Test Redis connection could be verified here
});

afterAll(async () => {
  console.log('🏁 Integration test suite completed');

  // Cleanup test data
  // Close database connections
  // Close Redis connections
});

// Each test setup
beforeEach(async () => {
  // Clean test data before each test
});

afterEach(async () => {
  // Clean up after each test
});

// Error handling for unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection in tests:', reason);
  console.error('Promise:', promise);
});

// Error handling for uncaught exceptions
process.on('uncaughtException', (error) => {
  console.error('💥 Uncaught Exception in tests:', error);
  process.exit(1);
});