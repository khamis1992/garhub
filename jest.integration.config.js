module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: [
    '<rootDir>/tests/integration'
  ],
  testMatch: [
    '**/integration/**/*.test.ts',
    '**/integration/**/*.spec.ts'
  ],
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  collectCoverageFrom: [
    'tests/integration/**/*.{ts,js}'
  ],
  coverageDirectory: 'coverage/integration',
  coverageReporters: [
    'text',
    'lcov',
    'html'
  ],
  setupFilesAfterEnv: [
    '<rootDir>/tests/setup/integration.ts'
  ],
  testTimeout: 60000,
  verbose: true,
  maxWorkers: 1, // Sequential execution for integration tests
  globalSetup: '<rootDir>/tests/setup/global-setup.ts',
  globalTeardown: '<rootDir>/tests/setup/global-teardown.ts',
  testEnvironmentOptions: {
    url: 'http://localhost:3001'
  },
  moduleNameMapping: {
    '^@/(.*)$': '<rootDir>/$1',
    '^@shared/(.*)$': '<rootDir>/shared/$1',
    '^@services/(.*)$': '<rootDir>/services/$1'
  },
  projects: [
    {
      displayName: 'api-integration',
      testMatch: ['<rootDir>/tests/integration/api/**/*.test.ts'],
      setupFilesAfterEnv: ['<rootDir>/tests/setup/api-integration.ts']
    },
    {
      displayName: 'database-integration',
      testMatch: ['<rootDir>/tests/integration/database/**/*.test.ts'],
      setupFilesAfterEnv: ['<rootDir>/tests/setup/database-integration.ts']
    },
    {
      displayName: 'service-integration',
      testMatch: ['<rootDir>/tests/integration/services/**/*.test.ts'],
      setupFilesAfterEnv: ['<rootDir>/tests/setup/service-integration.ts']
    }
  ]
};