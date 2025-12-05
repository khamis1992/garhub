module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: [
    '<rootDir>/services',
    '<rootDir>/shared',
    '<rootDir>/tests/unit'
  ],
  testMatch: [
    '**/__tests__/**/*.ts',
    '**/?(*.)+(spec|test).ts'
  ],
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  collectCoverageFrom: [
    'services/*/src/**/*.{ts,js}',
    'shared/**/*.{ts,js}',
    '!**/node_modules/**',
    '!**/dist/**',
    '!**/*.d.ts',
    '!**/index.ts',
    '!**/config/**',
    '!**/migrations/**'
  ],
  coverageDirectory: 'coverage',
  coverageReporters: [
    'text',
    'lcov',
    'html',
    'json-summary'
  ],
  coverageThreshold: {
    global: {
      branches: 90,
      functions: 95,
      lines: 95,
      statements: 95
    },
    './services/auth/src/': {
      branches: 95,
      functions: 98,
      lines: 98,
      statements: 98
    },
    './shared/middleware/': {
      branches: 95,
      functions: 98,
      lines: 98,
      statements: 98
    }
  },
  setupFilesAfterEnv: [
    '<rootDir>/tests/setup.ts'
  ],
  testTimeout: 30000,
  verbose: true,
  bail: false,
  maxWorkers: '50%',
  projects: [
    {
      displayName: 'unit',
      testMatch: ['<rootDir>/tests/unit/**/*.test.ts'],
      setupFilesAfterEnv: ['<rootDir>/tests/setup/unit.ts']
    },
    {
      displayName: 'services',
      testMatch: ['<rootDir>/services/*/src/**/*.test.ts'],
      setupFilesAfterEnv: ['<rootDir>/tests/setup/services.ts']
    }
  ],
  moduleNameMapping: {
    '^@/(.*)$': '<rootDir>/$1',
    '^@shared/(.*)$': '<rootDir>/shared/$1',
    '^@services/(.*)$': '<rootDir>/services/$1'
  },
  testResultsProcessor: 'jest-sonar-reporter'
};