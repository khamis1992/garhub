import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30 * 1000,
  expect: {
    timeout: 5000
  },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ['html'],
    ['json', { outputFile: 'test-results/e2e-results.json' }],
    ['junit', { outputFile: 'test-results/e2e-junit.xml' }],
    ['line']
  ],
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 10000,
    navigationTimeout: 30000,
    ignoreHTTPSErrors: true,
    bypassCSP: true
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },

    {
      name: 'firefox',
      use: { ...devices['Desktop Firefox'] },
    },

    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'] },
    },

    /* Test against mobile viewports. */
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'Mobile Safari',
      use: { ...devices['iPhone 12'] },
    },

    /* Test against branded browsers. */
    {
      name: 'Microsoft Edge',
      use: { ...devices['Desktop Edge'], channel: 'msedge' },
    },
    {
      name: 'Google Chrome',
      use: { ...devices['Desktop Chrome'], channel: 'chrome' },
    },

    // Arabic Language Testing
    {
      name: 'Arabic Chrome',
      use: {
        ...devices['Desktop Chrome'],
        locale: 'ar-AE',
        timezoneId: 'Asia/Dubai'
      },
      testMatch: '**/arabic/**/*.spec.ts',
    },

    // Multi-tenant Testing
    {
      name: 'Multi-tenant',
      use: { ...devices['Desktop Chrome'] },
      testMatch: '**/multitenant/**/*.spec.ts',
      testOptions: {
        contextOptions: {
          extraHTTPHeaders: {
            'X-Tenant-ID': process.env.TEST_TENANT_ID || 'test-tenant-1'
          }
        }
      }
    }
  ],

  /* Run your local dev server before starting the tests */
  webServer: {
    command: 'npm run start:test',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
  },

  /* Global setup and teardown */
  globalSetup: require.resolve('./tests/e2e/global-setup.ts'),
  globalTeardown: require.resolve('./tests/e2e/global-teardown.ts'),

  /* Output directory */
  outputDir: 'test-results/e2e',

  /* Test metadata */
  metadata: {
    'Test Environment': process.env.NODE_ENV || 'test',
    'Browser Stack': process.env.BROWSERSTACK || 'local',
    'Base URL': process.env.BASE_URL || 'http://localhost:3000'
  }
});