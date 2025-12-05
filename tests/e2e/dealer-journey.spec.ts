import { test, expect } from '@playwright/test';

test.describe('Complete B2B Dealer Journey', () => {
  test.beforeEach(async ({ page }) => {
    // Set up test environment
    await page.goto('/');
  });

  test('Complete dealer registration to first order workflow', async ({ page }) => {
    // Step 1: Dealer Registration
    await page.goto('/register');

    await page.fill('[data-testid="business-name"]', 'Test Auto Parts LLC');
    await page.fill('[data-testid="business-license"]', 'TEST-LICENSE-12345');
    await page.fill('[data-testid="contact-name"]', 'John Dealer');
    await page.fill('[data-testid="contact-email"]', 'john.dealer@testautoparts.com');
    await page.fill('[data-testid="contact-phone"]', '+971500000001');
    await page.fill('[data-testid="password"]', 'SecurePassword123!');
    await page.fill('[data-testid="confirm-password"]', 'SecurePassword123!');

    // Select business type
    await page.selectOption('[data-testid="business-type"]', 'wholesaler');

    // Accept terms and conditions
    await page.check('[data-testid="terms-accepted"]');

    // Submit registration
    await page.click('[data-testid="register-button"]');

    // Verify successful registration
    await expect(page.locator('[data-testid="success-message"]')).toBeVisible();
    await expect(page.locator('[data-testid="success-message"]')).toContainText('Registration successful');

    // Step 2: Email Verification (Mock)
    await page.goto('/verify-email');
    await page.fill('[data-testid="verification-code"]', '123456');
    await page.click('[data-testid="verify-email-button"]');

    await expect(page.locator('[data-testid="verification-success"]')).toBeVisible();

    // Step 3: Complete Business Profile
    await page.goto('/business-profile');

    // Fill business details
    await page.fill('[data-testid="business-address"]', 'Dubai, United Arab Emirates');
    await page.fill('[data-testid="business-description"]', 'Leading auto parts wholesaler in the GCC region');
    await page.fill('[data-testid="website"]', 'https://testautoparts.com');

    // Upload business license
    await page.setInputFiles('[data-testid="license-upload"]', 'test-assets/business-license.pdf');

    // Submit business profile
    await page.click('[data-testid="save-profile-button"]');

    await expect(page.locator('[data-testid="profile-success"]')).toBeVisible();

    // Step 4: Parts Catalog Upload
    await page.goto('/parts/upload');

    // Upload parts catalog (Excel file)
    await page.setInputFiles('[data-testid="catalog-upload"]', 'test-assets/parts-catalog.xlsx');

    // Wait for file processing
    await expect(page.locator('[data-testid="upload-progress"]')).toBeVisible();
    await expect(page.locator('[data-testid="upload-complete"]')).toBeVisible({ timeout: 30000 });

    // Review uploaded parts
    await page.click('[data-testid="review-parts-button"]');

    // Verify parts data
    await expect(page.locator('[data-testid="parts-count"]')).toContainText('150');
    await expect(page.locator('[data-testid="validation-success"]')).toBeVisible();

    // Step 5: Set Pricing and Inventory
    await page.goto('/parts/manage');

    // Filter to first 5 parts for testing
    await page.click('[data-testid="bulk-select-button"]');
    await page.click('[data-testid="select-first-5"]');

    // Set pricing rules
    await page.click('[data-testid="set-pricing-button"]');
    await page.fill('[data-testid="markup-percentage"]', '25');
    await page.fill('[data-testid="min-quantity"]', '10');
    await page.click('[data-testid="apply-pricing-button"]');

    await expect(page.locator('[data-testid="pricing-applied"]')).toBeVisible();

    // Step 6: Search for Vehicle Parts
    await page.goto('/parts/search');

    // Search for Toyota Camry parts
    await page.selectOption('[data-testid="make-select"]', 'Toyota');
    await page.selectOption('[data-testid="model-select"]', 'Camry');
    await page.selectOption('[data-testid="year-select"]', '2022');

    await page.click('[data-testid="search-button"]');

    // Verify search results
    await expect(page.locator('[data-testid="search-results"]')).toBeVisible();
    await expect(page.locator('[data-testid="part-item"]')).toHaveCount.greaterThan(0);

    // Step 7: View Part Details
    await page.click('[data-testid="part-item"]:first-child');

    await expect(page.locator('[data-testid="part-details"]')).toBeVisible();
    await expect(page.locator('[data-testid="part-specifications"]')).toBeVisible();
    await expect(page.locator('[data-testid="compatibility-info"]')).toBeVisible();

    // Step 8: Customer RFQ Process
    await page.goto('/rfq/create');

    // Create RFQ for customer
    await page.fill('[data-testid="customer-name"]', 'Ahmed Customer');
    await page.fill('[data-testid="customer-email"]', 'ahmed@example.com');
    await page.fill('[data-testid="customer-phone"]', '+971500000002');

    // Add parts to RFQ
    await page.click('[data-testid="add-part-button"]');
    await page.fill('[data-testid="part-search"]', 'Brake Pads');
    await page.click('[data-testid="part-option"]:first-child');
    await page.fill('[data-testid="quantity"]', '4');
    await page.click('[data-testid="add-to-rfq"]');

    // Submit RFQ
    await page.click('[data-testid="submit-rfq-button"]');

    await expect(page.locator('[data-testid="rfq-success"]')).toBeVisible();
    await expect(page.locator('[data-testid="rfq-number"]')).toBeVisible();

    // Step 9: Convert RFQ to Order
    await page.goto('/rfq/manage');

    // Find the created RFQ
    await page.click('[data-testid="rfq-item"]:first-child');
    await page.click('[data-testid="convert-to-order"]');

    // Review order details
    await expect(page.locator('[data-testid="order-summary"]')).toBeVisible();

    // Calculate and set pricing
    await expect(page.locator('[data-testid="total-amount"]')).toBeVisible();

    // Submit order
    await page.click('[data-testid="confirm-order-button"]');

    await expect(page.locator('[data-testid="order-confirmed"]')).toBeVisible();
    await expect(page.locator('[data-testid="order-number"]')).toBeVisible();

    // Step 10: Payment Processing
    await page.click('[data-testid="process-payment"]');

    // Select payment method
    await page.selectOption('[data-testid="payment-method"]', 'bank-transfer');

    // Fill payment details
    await page.fill('[data-testid="payment-notes"]', 'Payment via wire transfer');

    await page.click('[data-testid="confirm-payment"]');

    await expect(page.locator('[data-testid="payment-processed"]')).toBeVisible();

    // Step 11: Invoice Generation
    await expect(page.locator('[data-testid="generate-invoice"]')).toBeVisible();
    await page.click('[data-testid="generate-invoice"]');

    await expect(page.locator('[data-testid="invoice-generated"]')).toBeVisible();

    // Download invoice
    const downloadPromise = page.waitForEvent('download');
    await page.click('[data-testid="download-invoice"]');
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain('invoice');

    // Step 12: Order Fulfillment
    await page.goto('/orders/fulfillment');

    // Find the order
    await page.click('[data-testid="order-item"]:first-child');

    // Update order status
    await page.selectOption('[data-testid="order-status"]', 'processing');
    await page.click('[data-testid="update-status"]');

    await expect(page.locator('[data-testid="status-updated"]')).toBeVisible();

    // Step 13: Dashboard Verification
    await page.goto('/dashboard');

    // Verify dashboard shows order statistics
    await expect(page.locator('[data-testid="total-orders"]')).toBeVisible();
    await expect(page.locator('[data-testid="total-revenue"]')).toBeVisible();
    await expect(page.locator="[data-testid='pending-orders']").toBeVisible();

    // Verify order appears in recent activity
    await expect(page.locator('[data-testid="recent-orders"]')).toContainText('Order #');

    // Step 14: Logout
    await page.click('[data-testid="user-menu"]');
    await page.click('[data-testid="logout-button"]');

    await expect(page.locator('[data-testid="login-form"]')).toBeVisible();
  });

  test('Arabic language support throughout journey', async ({ page }) => {
    // Switch to Arabic
    await page.click('[data-testid="language-selector"]');
    await page.click('[data-testid="lang-ar"]');

    // Verify RTL layout
    expect(await page.getAttribute('html', 'dir')).toBe('rtl');

    // Verify Arabic text in registration form
    await page.goto('/register');

    await expect(page.locator('[data-testid="business-name-label"]')).toContainText(/[\u0600-\u06FF]/);
    await expect(page.locator('[data-testid="contact-email-label"]')).toContainText(/[\u0600-\u06FF]/);

    // Complete registration in Arabic
    await page.fill('[data-testid="business-name"]', 'شركة قطع غيار السيارات المحدودة');
    await page.fill('[data-testid="contact-name"]', 'أحمد تاجر');
    await page.fill('[data-testid="contact-email"]', 'ahmed@arabicparts.com');
    await page.fill('[data-testid="password"]', 'كلمةالمرور123!');

    await page.click('[data-testid="register-button"]');

    // Verify success message in Arabic
    await expect(page.locator('[data-testid="success-message"]')).toContainText(/[\u0600-\u06FF]/);
  });

  test('Mobile responsive experience', async ({ page }) => {
    // Set mobile viewport
    await page.setViewportSize({ width: 375, height: 667 });

    // Test registration on mobile
    await page.goto('/register');

    // Verify mobile layout
    await expect(page.locator('[data-testid="mobile-menu"]')).toBeVisible();

    // Complete mobile registration
    await page.tap('[data-testid="business-name"]');
    await page.fill('[data-testid="business-name"]', 'Mobile Parts Co');
    await page.tap('[data-testid="contact-email"]');
    await page.fill('[data-testid="contact-email"]', 'mobile@parts.com');
    await page.tap('[data-testid="password"]');
    await page.fill('[data-testid="password"]', 'MobilePassword123!');

    // Submit using mobile button
    await page.tap('[data-testid="register-button"]');

    await expect(page.locator('[data-testid="success-message"]')).toBeVisible();

    // Test mobile navigation
    await page.tap('[data-testid="mobile-menu"]');
    await expect(page.locator('[data-testid="mobile-nav"]')).toBeVisible();
    await page.tap('[data-testid="dashboard-link"]');

    await expect(page.locator('[data-testid="dashboard"]')).toBeVisible();
  });

  test('Error handling and recovery', async ({ page }) => {
    // Test network error handling
    await page.route('**/api/v1/auth/register', route => route.abort());

    await page.goto('/register');

    await page.fill('[data-testid="business-name"]', 'Test Business');
    await page.fill('[data-testid="contact-email"]', 'test@example.com');
    await page.fill('[data-testid="password"]', 'TestPassword123!');

    await page.click('[data-testid="register-button"]');

    // Verify error message
    await expect(page.locator('[data-testid="error-message"]')).toBeVisible();
    await expect(page.locator('[data-testid="error-message"]')).toContainText('Network error');

    // Test retry functionality
    await page.unroute('**/api/v1/auth/register');

    await page.click('[data-testid="retry-button"]');

    // Should succeed after retry
    await expect(page.locator('[data-testid="success-message"]')).toBeVisible();
  });

  test('Multi-tenant isolation', async ({ page, context }) => {
    // Create two different tenant sessions
    const context1 = await context.browser().newContext();
    const page1 = await context1.newPage();

    const context2 = await context.browser().newContext();
    const page2 = await context2.newPage();

    // Login to different tenants
    await page1.goto('/login');
    await page1.fill('[data-testid="email"]', 'tenant1@parts.com');
    await page1.fill('[data-testid="password"]', 'Password123!');
    await page1.click('[data-testid="login-button"]');

    await page2.goto('/login');
    await page2.fill('[data-testid="email"]', 'tenant2@parts.com');
    await page2.fill('[data-testid="password"]', 'Password123!');
    await page2.click('[data-testid="login-button"]');

    // Verify data isolation
    await page1.goto('/parts/manage');
    const parts1 = await page1.locator('[data-testid="part-item"]').count();

    await page2.goto('/parts/manage');
    const parts2 = await page2.locator('[data-testid="part-item"]').count();

    // Each tenant should only see their own data
    expect(parts1).toBeGreaterThan(0);
    expect(parts2).toBeGreaterThan(0);

    // Add part to tenant 1
    await page1.goto('/parts/add');
    await page1.fill('[data-testid="part-name"]', 'Tenant 1 Exclusive Part');
    await page1.click('[data-testid="save-part"]');

    // Verify part is not visible to tenant 2
    await page2.goto('/parts/search');
    await page2.fill('[data-testid="search-input"]', 'Tenant 1 Exclusive Part');
    await page2.click('[data-testid="search-button"]');

    await expect(page2.locator('[data-testid="no-results"]')).toBeVisible();

    await context1.close();
    await context2.close();
  });
});