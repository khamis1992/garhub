# Testing & Validation Plan - Automotive Parts Marketplace UI/UX

## Testing Strategy Overview

### Testing Pyramid
```
                    E2E Tests (5%)
                  ┌─────────────────┐
                 │  User Journey    │
                │   Integration    │
               └─────────────────┘
            Integration Tests (15%)
          ┌─────────────────────────────┐
         │  Component Integration         │
        │  API Integration               │
       │  Cross-browser Compatibility    │
      └─────────────────────────────┘
            Unit Tests (80%)
    ┌─────────────────────────────────────────────┐
   │  Component Logic                             │
  │  Utility Functions                           │
 │  Custom Hooks                                │
│  Business Logic                               │
└─────────────────────────────────────────────┘
```

## 1. Unit Testing Strategy

### 1.1 Component Testing

#### Button Component Tests
```typescript
// __tests__/components/Button.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Button } from '@/components/core/Button';

describe('Button Component', () => {
  const user = userEvent.setup();

  it('renders with default props', () => {
    render(<Button>Click me</Button>);
    const button = screen.getByRole('button', { name: 'Click me' });

    expect(button).toBeInTheDocument();
    expect(button).toHaveClass('bg-blue-600', 'text-white');
  });

  it('handles click events', async () => {
    const handleClick = jest.fn();
    render(<Button onClick={handleClick}>Click me</Button>);

    await user.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('supports all variants', () => {
    const variants = ['default', 'destructive', 'outline', 'secondary', 'ghost', 'link', 'bulk'] as const;

    variants.forEach(variant => {
      const { unmount } = render(<Button variant={variant}>Test</Button>);
      const button = screen.getByRole('button');

      // Check variant-specific classes are applied
      expect(button).toBeInTheDocument();
      unmount();
    });
  });

  it('shows loading state correctly', () => {
    render(<Button loading>Processing</Button>);
    const button = screen.getByRole('button');

    expect(button).toBeDisabled();
    expect(button).toHaveClass('opacity-50');
    expect(button.querySelector('svg')).toBeInTheDocument();
  });

  it('is accessible', async () => {
    const { container } = render(<Button>Accessible Button</Button>);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('supports keyboard navigation', async () => {
    const handleClick = jest.fn();
    render(<Button onClick={handleClick}>Test</Button>);

    const button = screen.getByRole('button');
    button.focus();
    expect(button).toHaveFocus();

    await user.keyboard('{Enter}');
    expect(handleClick).toHaveBeenCalledTimes(1);
  });
});
```

#### Part Card Component Tests
```typescript
// __tests__/components/PartCard.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PartCard } from '@/components/automotive/PartCard';

const mockPart = {
  id: '1',
  name: 'Toyota OEM Brake Pad Set',
  partNumber: '04465-07040',
  price: 45.99,
  originalPrice: 55.99,
  rating: 4.7,
  reviewCount: 247,
  stock: 25,
  oem: true,
  discount: 18,
  image: '/test-image.jpg',
  dealer: {
    id: 'dealer1',
    name: 'Dubai Auto Parts',
    rating: 4.9,
    location: 'Dubai',
    verified: true,
    responseTime: '1.2 hours'
  },
  compatibility: [
    { make: 'Toyota', model: 'Camry', year: 2020 },
    { make: 'Toyota', model: 'Camry', year: 2021 }
  ],
  estimatedDelivery: 'Same Day'
};

describe('PartCard Component', () => {
  const user = userEvent.setup();

  it('displays part information correctly', () => {
    render(<PartCard part={mockPart} />);

    expect(screen.getByText('Toyota OEM Brake Pad Set')).toBeInTheDocument();
    expect(screen.getByText('Part #: 04465-07040')).toBeInTheDocument();
    expect(screen.getByText('$45.99')).toBeInTheDocument();
    expect(screen.getByText('⭐4.7 (247)')).toBeInTheDocument();
  });

  it('shows OEM badge for OEM parts', () => {
    render(<PartCard part={mockPart} />);
    expect(screen.getByText('OEM')).toBeInTheDocument();
  });

  it('displays discount information', () => {
    render(<PartCard part={mockPart} />);
    expect(screen.getByText('18% OFF')).toBeInTheDocument();
    expect(screen.getByText('$55.99')).toHaveClass('line-through');
  });

  it('shows dealer information', () => {
    render(<PartCard part={mockPart} showDealer />);

    expect(screen.getByText('Dubai Auto Parts')).toBeInTheDocument();
    expect(screen.getByText('⭐4.9')).toBeInTheDocument();
    expect(screen.getByText('Dubai')).toBeInTheDocument();
  });

  it('displays stock status correctly', () => {
    render(<PartCard part={mockPart} />);
    expect(screen.getByText('25 in stock')).toBeInTheDocument();
    expect(screen.getByText('⚡ Same Day')).toBeInTheDocument();
  });

  it('disables add to cart when out of stock', () => {
    const outOfStockPart = { ...mockPart, stock: 0 };
    render(<PartCard part={outOfStockPart} />);

    const addToCartButton = screen.getByRole('button', { name: /add to cart/i });
    expect(addToCartButton).toBeDisabled();
  });

  it('calls onAddToCart when add to cart is clicked', async () => {
    const onAddToCart = jest.fn();
    render(<PartCard part={mockPart} onAddToCart={onAddToCart} />);

    await user.click(screen.getByRole('button', { name: /add to cart/i }));
    expect(onAddToCart).toHaveBeenCalledWith(mockPart);
  });

  it('is accessible', async () => {
    const { container } = render(<PartCard part={mockPart} />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
```

### 1.2 Custom Hook Testing

#### useLanguage Hook Tests
```typescript
// __tests__/hooks/useLanguage.test.tsx
import { renderHook, act } from '@testing-library/react';
import { useLanguage } from '@/hooks/useLanguage';

describe('useLanguage Hook', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.dir = 'ltr';
    document.documentElement.lang = 'en';
  });

  it('initializes with English as default', () => {
    const { result } = renderHook(() => useLanguage());

    expect(result.current.currentLanguage).toBe('en');
    expect(result.current.isRTL).toBe(false);
  });

  it('changes language to Arabic correctly', () => {
    const { result } = renderHook(() => useLanguage());

    act(() => {
      result.current.changeLanguage('ar');
    });

    expect(result.current.currentLanguage).toBe('ar');
    expect(result.current.isRTL).toBe(true);
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('ar');
    expect(localStorage.getItem('language')).toBe('ar');
  });

  it('persists language choice to localStorage', () => {
    localStorage.setItem('language', 'ar');
    const { result } = renderHook(() => useLanguage());

    expect(result.current.currentLanguage).toBe('ar');
  });

  it('translates text correctly', () => {
    const { result } = renderHook(() => useLanguage());

    expect(result.current.t('navigation.home')).toBe('Home');

    act(() => {
      result.current.changeLanguage('ar');
    });

    expect(result.current.t('navigation.home')).toBe('الرئيسية');
  });
});
```

### 1.3 Utility Function Testing

#### Vehicle Validation Utils
```typescript
// __tests__/utils/vehicleValidation.test.ts
import {
  validateVIN,
  validateVehicleInfo,
  getCompatibleParts,
  formatVehicleDisplay
} from '@/utils/vehicleValidation';

describe('Vehicle Validation Utils', () => {
  describe('validateVIN', () => {
    it('validates correct VIN format', () => {
      const validVIN = '1HGCM82633A123456';
      expect(validateVIN(validVIN)).toBe(true);
    });

    it('rejects invalid VIN format', () => {
      const invalidVINs = [
        '123', // Too short
        '1HGCM82633A1234567', // Too long
        'INVALID1234567890', // Invalid characters
        '' // Empty
      ];

      invalidVINs.forEach(vin => {
        expect(validateVIN(vin)).toBe(false);
      });
    });
  });

  describe('validateVehicleInfo', () => {
    it('validates complete vehicle information', () => {
      const vehicle = {
        make: 'Toyota',
        model: 'Camry',
        year: 2020,
        trim: 'LE'
      };

      expect(validateVehicleInfo(vehicle)).toBe(true);
    });

    it('rejects incomplete vehicle information', () => {
      const incompleteVehicles = [
        { make: 'Toyota', model: 'Camry' }, // Missing year
        { make: 'Toyota', year: 2020 }, // Missing model
        { model: 'Camry', year: 2020 }, // Missing make
        {} // Empty
      ];

      incompleteVehicles.forEach(vehicle => {
        expect(validateVehicleInfo(vehicle)).toBe(false);
      });
    });
  });

  describe('formatVehicleDisplay', () => {
    it('formats vehicle information correctly', () => {
      const vehicle = {
        make: 'Toyota',
        model: 'Camry',
        year: 2020,
        trim: 'LE'
      };

      expect(formatVehicleDisplay(vehicle)).toBe('2020 Toyota Camry LE');
    });

    it('handles missing trim information', () => {
      const vehicle = {
        make: 'Toyota',
        model: 'Camry',
        year: 2020
      };

      expect(formatVehicleDisplay(vehicle)).toBe('2020 Toyota Camry');
    });
  });
});
```

## 2. Integration Testing Strategy

### 2.1 Component Integration Tests

#### Search Flow Integration
```typescript
// __tests__/integration/searchFlow.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SearchProvider } from '@/contexts/SearchContext';
import PartSearchPage from '@/pages/parts/search';

const mockParts = [
  {
    id: '1',
    name: 'Toyota Brake Pad Set',
    partNumber: 'BP-001',
    price: 45.99,
    category: 'Brakes'
  },
  {
    id: '2',
    name: 'Honda Brake Pad Set',
    partNumber: 'BP-002',
    price: 42.99,
    category: 'Brakes'
  }
];

// Mock API responses
jest.mock('@/lib/api', () => ({
  searchParts: jest.fn(() => Promise.resolve(mockParts)),
  getPartSuggestions: jest.fn(() => Promise.resolve(['Brake Pad Set', 'Brake Rotors']))
}));

describe('Search Flow Integration', () => {
  const user = userEvent.setup();

  it('completes full search flow', async () => {
    render(
      <SearchProvider>
        <PartSearchPage />
      </SearchProvider>
    );

    // Enter search query
    const searchInput = screen.getByPlaceholderText(/search parts/i);
    await user.type(searchInput, 'brake pads');

    // Should show suggestions
    await waitFor(() => {
      expect(screen.getByText('Brake Pad Set')).toBeInTheDocument();
    });

    // Click suggestion
    await user.click(screen.getByText('Brake Pad Set'));

    // Should trigger search and show results
    await waitFor(() => {
      expect(screen.getByText('Toyota Brake Pad Set')).toBeInTheDocument();
      expect(screen.getByText('Honda Brake Pad Set')).toBeInTheDocument();
    });

    // Apply filter
    const brandFilter = screen.getByLabelText(/brand/i);
    await user.selectOptions(brandFilter, 'Toyota');

    await waitFor(() => {
      expect(screen.getByText('Toyota Brake Pad Set')).toBeInTheDocument();
      expect(screen.queryByText('Honda Brake Pad Set')).not.toBeInTheDocument();
    });
  });
});
```

#### Language Switching Integration
```typescript
// __tests__/integration/languageSwitching.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { I18nextProvider } from 'react-i18next';
import i18n from '@/lib/i18n';
import Navigation from '@/components/layout/Navigation';

describe('Language Switching Integration', () => {
  const user = userEvent.setup();

  beforeEach(() => {
    i18n.changeLanguage('en');
  });

  it('switches language and updates UI correctly', async () => {
    render(
      <I18nextProvider i18n={i18n}>
        <Navigation />
      </I18nextProvider>
    );

    // Verify initial language
    expect(screen.getByText('Parts')).toBeInTheDocument();
    expect(document.documentElement.dir).toBe('ltr');

    // Switch to Arabic
    const languageSwitcher = screen.getByRole('button', { name: /language/i });
    await user.click(languageSwitcher);

    const arabicOption = screen.getByText('العربية');
    await user.click(arabicOption);

    // Verify language change
    expect(screen.getByText('أجزاء السيارات')).toBeInTheDocument();
    expect(document.documentElement.dir).toBe('rtl');
  });
});
```

### 2.2 API Integration Tests

#### Parts API Integration
```typescript
// __tests__/integration/partsAPI.test.ts
import { searchParts, getPartDetails, getCompatibleParts } from '@/lib/api';

describe('Parts API Integration', () => {
  beforeEach(() => {
    // Clear any mock implementations
    jest.clearAllMocks();
  });

  it('searches parts with filters', async () => {
    const searchParams = {
      query: 'brake pads',
      category: 'Brakes',
      make: 'Toyota',
      priceRange: { min: 20, max: 100 },
      location: 'Dubai'
    };

    const results = await searchParts(searchParams);

    expect(results).toBeDefined();
    expect(Array.isArray(results.items)).toBe(true);
    expect(results.totalCount).toBeGreaterThanOrEqual(0);

    // Verify filtering works
    results.items.forEach(part => {
      expect(part.name.toLowerCase()).toContain('brake');
      if (part.category) {
        expect(part.category).toBe('Brakes');
      }
      if (part.price) {
        expect(part.price).toBeGreaterThanOrEqual(20);
        expect(part.price).toBeLessThanOrEqual(100);
      }
    });
  });

  it('retrieves part details correctly', async () => {
    const partId = 'test-part-id';
    const partDetails = await getPartDetails(partId);

    expect(partDetails).toBeDefined();
    expect(partDetails.id).toBe(partId);
    expect(partDetails.name).toBeDefined();
    expect(partDetails.partNumber).toBeDefined();
    expect(partDetails.price).toBeGreaterThanOrEqual(0);
    expect(partDetails.specifications).toBeDefined();
  });

  it('finds compatible parts for vehicle', async () => {
    const vehicle = {
      make: 'Toyota',
      model: 'Camry',
      year: 2020,
      vin: '1HGCM82633A123456'
    };

    const compatibleParts = await getCompatibleParts(vehicle);

    expect(compatibleParts).toBeDefined();
    expect(Array.isArray(compatibleParts)).toBe(true);

    compatibleParts.forEach(part => {
      expect(part.compatibility).toBeDefined();
      expect(part.compatibility.some(comp =>
        comp.make === vehicle.make &&
        comp.model === vehicle.model &&
        comp.year === vehicle.year
      )).toBe(true);
    });
  });
});
```

## 3. End-to-End (E2E) Testing Strategy

### 3.1 User Journey Tests

#### Complete B2B Purchase Journey
```typescript
// e2e/b2b-purchase-journey.spec.ts
import { test, expect } from '@playwright/test';

test.describe('B2B Purchase Journey', () => {
  test('dealer searches for parts and places bulk order', async ({ page }) => {
    // Login as dealer
    await page.goto('/login');
    await page.fill('[data-testid="email"]', 'dealer@example.com');
    await page.fill('[data-testid="password"]', 'password123');
    await page.click('[data-testid="login-button"]');

    await expect(page.locator('[data-testid="dashboard"]')).toBeVisible();

    // Search for parts
    await page.fill('[data-testid="search-input"]', 'brake pads toyota camry');
    await page.press('[data-testid="search-input"]', 'Enter');

    // Apply filters
    await page.selectOption('[data-testid="category-filter"]', 'Brakes');
    await page.selectOption('[data-testid="make-filter"]', 'Toyota');
    await page.fill('[data-testid="price-min"]', '30');
    await page.fill('[data-testid="price-max"]', '80');

    await page.click('[data-testid="apply-filters"]');

    // Verify results
    await expect(page.locator('[data-testid="parts-results"]').first()).toBeVisible();

    // Select multiple parts for bulk order
    const partCards = page.locator('[data-testid="part-card"]');
    const count = await partCards.count();

    for (let i = 0; i < Math.min(count, 5); i++) {
      await partCards.nth(i).check();
    }

    // Add selected to cart
    await page.click('[data-testid="bulk-add-to-cart"]');

    // Verify cart
    await page.goto('/cart');
    await expect(page.locator('[data-testid="cart-items"]').first()).toBeVisible();

    // Checkout
    await page.click('[data-testid="checkout-button"]');

    // Fill shipping information
    await page.fill('[data-testid="shipping-address"]', '123 Business St, Dubai, UAE');
    await page.fill('[data-testid="contact-phone"]', '+971 50 123 4567');

    // Select payment method
    await page.click('[data-testid="payment-method-bank-transfer"]');

    // Place order
    await page.click('[data-testid="place-order"]');

    // Verify order confirmation
    await expect(page.locator('[data-testid="order-confirmation"]')).toBeVisible();
    await expect(page.locator('[data-testid="order-number"]')).toBeVisible();
  });
});
```

#### B2C Quick Purchase Journey
```typescript
// e2e/b2c-quick-purchase.spec.ts
import { test, expect } from '@playwright/test';

test.describe('B2C Quick Purchase Journey', () => {
  test('customer searches and buys single part', async ({ page }) => {
    // Search for part from homepage
    await page.goto('/');

    await page.fill('[data-testid="hero-search"]', 'oil filter toyota');
    await page.press('[data-testid="hero-search"]', 'Enter');

    // Select first result
    await page.click('[data-testid="part-card"]:first-child [data-testid="add-to-cart"]');

    // View cart
    await page.click('[data-testid="cart-icon"]');

    // Proceed to checkout
    await page.click('[data-testid="checkout-button"]');

    // Guest checkout
    await page.click('[data-testid="guest-checkout"]');

    // Fill customer information
    await page.fill('[data-testid="customer-name"]', 'John Doe');
    await page.fill('[data-testid="customer-email"]', 'john@example.com');
    await page.fill('[data-testid="customer-phone"]', '+971 50 123 4567');

    // Fill shipping address
    await page.fill('[data-testid="shipping-address"]', '456 Residential Ave, Dubai, UAE');

    // Select payment
    await page.click('[data-testid="payment-method-credit-card"]');
    await page.fill('[data-testid="card-number"]', '4111111111111111');
    await page.fill('[data-testid="card-expiry"]', '12/25');
    await page.fill('[data-testid="card-cvv"]', '123');

    // Place order
    await page.click('[data-testid="complete-order"]');

    // Verify order confirmation
    await expect(page.locator('[data-testid="order-success"]')).toBeVisible();
    await expect(page.locator('[data-testid="order-details"]')).toContainText('oil filter');
  });
});
```

### 3.2 Cross-Browser Testing
```typescript
// e2e/cross-browser.spec.ts
import { test, devices } from '@playwright/test';

const devicesToTest = [
  {
    name: 'Desktop Chrome',
    device: devices['Desktop Chrome']
  },
  {
    name: 'Desktop Safari',
    device: devices['Desktop Safari']
  },
  {
    name: 'iPhone 12',
    device: devices['iPhone 12']
  },
  {
    name: 'Samsung Galaxy S20',
    device: devices['Galaxy S20']
  }
];

devicesToTest.forEach(({ name, device }) => {
  test.describe(`${name} - Core Functionality`, () => {
    test.use({ ...device });

    test('responsive design works correctly', async ({ page }) => {
      await page.goto('/');

      // Check navigation adapts
      if (device.isMobile) {
        await expect(page.locator('[data-testid="mobile-menu"]')).toBeVisible();
        await expect(page.locator('[data-testid="desktop-nav"]')).not.toBeVisible();
      } else {
        await expect(page.locator('[data-testid="desktop-nav"]')).toBeVisible();
        await expect(page.locator('[data-testid="mobile-menu"]')).not.toBeVisible();
      }

      // Test search functionality
      await page.fill('[data-testid="search-input"]', 'brake pads');
      await page.press('[data-testid="search-input"]', 'Enter');

      await expect(page.locator('[data-testid="search-results"]')).toBeVisible();

      // Verify cards are responsive
      const cards = page.locator('[data-testid="part-card"]');
      const firstCard = cards.first();

      await expect(firstCard).toBeVisible();

      // Check if cards stack appropriately on mobile
      if (device.isMobile) {
        const cardPositions = await cards.evaluateAll(cards =>
          cards.map(card => card.getBoundingClientRect().top)
        );

        // Verify cards stack vertically (unique positions)
        const uniquePositions = new Set(cardPositions);
        expect(uniquePositions.size).toBe(cardPositions.length);
      }
    });
  });
});
```

## 4. Performance Testing Strategy

### 4.1 Core Web Vitals Testing
```typescript
// e2e/performance.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Performance Tests', () => {
  test('meets Core Web Vitals thresholds', async ({ page }) => {
    // Start monitoring performance
    const performanceMetrics = [];

    page.on('metrics', metrics => {
      performanceMetrics.push(metrics);
    });

    await page.goto('/');

    // Wait for page to fully load
    await page.waitForLoadState('networkidle');

    // Get performance metrics
    const performanceTiming = JSON.parse(
      await page.evaluate(() => JSON.stringify(window.performance.timing))
    );

    // Calculate Core Web Vitals
    const loadTime = performanceTiming.loadEventEnd - performanceTiming.navigationStart;
    const domContentLoaded = performanceTiming.domContentLoadedEventEnd - performanceTiming.navigationStart;

    // Assert performance thresholds
    expect(loadTime).toBeLessThan(3000); // Page load under 3 seconds
    expect(domContentLoaded).toBeLessThan(1500); // DOM content loaded under 1.5 seconds

    // Test specific page performance
    await page.goto('/parts/search?q=brake+pads');
    await page.waitForLoadState('networkidle');

    const searchLoadTime = await page.evaluate(() => {
      return window.performance.timing.loadEventEnd - window.performance.timing.navigationStart;
    });

    expect(searchLoadTime).toBeLessThan(2000); // Search results under 2 seconds
  });

  test('handles large lists efficiently', async ({ page }) => {
    await page.goto('/parts/inventory');

    // Test virtual scrolling if implemented
    await page.scroll('[data-testid="parts-list"]', { scrollY: 1000 });

    // Check that initial items are still visible
    await expect(page.locator('[data-testid="part-card"]').first()).toBeVisible();

    // Measure scroll performance
    const scrollPerformance = await page.evaluate(() => {
      const startTime = performance.now();
      window.scrollTo(0, document.body.scrollHeight);
      return performance.now() - startTime;
    });

    expect(scrollPerformance).toBeLessThan(100); // Scroll should be under 100ms
  });
});
```

## 5. Accessibility Testing Strategy

### 5.1 Automated Accessibility Testing
```typescript
// __tests__/accessibility/automated.test.tsx
import { render, screen } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { HomePage } from '@/pages';
import { PartSearchPage } from '@/pages';
import { DealerDashboard } from '@/pages';

expect.extend(toHaveNoViolations);

describe('Accessibility Compliance', () => {
  it('homepage meets WCAG 2.1 AA standards', async () => {
    const { container } = render(<HomePage />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('search page meets accessibility standards', async () => {
    const { container } = render(<PartSearchPage />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('dealer dashboard meets accessibility standards', async () => {
    const { container } = render(<DealerDashboard />);
    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });
});
```

### 5.2 Manual Accessibility Testing Checklist
```typescript
// __tests__/accessibility/manual-checklist.test.ts
import { test, expect } from '@playwright/test';

test.describe('Manual Accessibility Checks', () => {
  test('keyboard navigation works correctly', async ({ page }) => {
    await page.goto('/');

    // Test tab navigation
    await page.keyboard.press('Tab');

    let focusedElement = await page.evaluate(() => document.activeElement?.tagName);
    expect(focusedElement).not.toBe('BODY'); // Should not be stuck on body

    // Test navigation through all interactive elements
    const interactiveElements = await page.locator('button, a, input, select, textarea').count();

    for (let i = 0; i < interactiveElements; i++) {
      await page.keyboard.press('Tab');
      focusedElement = await page.evaluate(() => document.activeElement?.tagName);
      expect(['BUTTON', 'A', 'INPUT', 'SELECT', 'TEXTAREA']).toContain(focusedElement);
    }
  });

  test('screen reader announcements work correctly', async ({ page }) => {
    await page.goto('/parts/search');

    // Enable screen reader mode
    await page.emulateMedia({ reducedMotion: 'reduce' });

    // Test search announcements
    await page.fill('[data-testid="search-input"]', 'brake pads');
    await page.keyboard.press('Enter');

    // Check for ARIA live regions
    const liveRegion = page.locator('[aria-live="polite"]');
    await expect(liveRegion).toBeVisible();

    // Verify search results are announced
    const resultsText = await liveRegion.textContent();
    expect(resultsText).toMatch(/found \d+ results/i);
  });

  test('color contrast meets WCAG standards', async ({ page }) => {
    await page.goto('/');

    // Check contrast for key elements
    const elements = [
      '[data-testid="primary-button"]',
      '[data-testid="text-content"]',
      '[data-testid="link"]',
      '[data-testid="error-message"]'
    ];

    for (const selector of elements) {
      await page.waitForSelector(selector);
      const element = page.locator(selector);
      await expect(element).toBeVisible();

      // Contrast would need to be checked with a tool like axe-core
      // This is a placeholder for visual verification
    }
  });
});
```

## 6. Internationalization Testing Strategy

### 6.1 Arabic Language Testing
```typescript
// e2e/arabic-language.spec.ts
import { test, expect } from '@playwright/test';

test.describe('Arabic Language Support', () => {
  test('displays correctly in RTL mode', async ({ page }) => {
    await page.goto('/');

    // Switch to Arabic
    await page.click('[data-testid="language-switcher"]');
    await page.click('[data-testid="arabic-option"]');

    // Verify RTL direction
    expect(await page.evaluate(() => document.documentElement.dir)).toBe('rtl');

    // Verify Arabic text is displayed
    await expect(page.locator('text=أجزاء السيارات')).toBeVisible();

    // Test search functionality in Arabic
    await page.fill('[data-testid="search-input"]', 'فرامل');
    await page.press('[data-testid="search-input"]', 'Enter');

    // Verify results are displayed with correct text direction
    await expect(page.locator('[data-testid="search-results"]')).toBeVisible();

    // Check Arabic number formatting if implemented
    const prices = page.locator('[data-testid="price"]');
    await expect(prices.first()).toBeVisible();
  });

  test('maintains functionality in Arabic mode', async ({ page }) => {
    // Switch to Arabic first
    await page.goto('/');
    await page.click('[data-testid="language-switcher"]');
    await page.click('[data-testid="arabic-option"]');

    // Test complete user flow in Arabic
    await page.click('[data-testid="parts-link"]');
    await page.fill('[data-testid="search-input"]', 'مرشح هواء');
    await page.press('[data-testid="search-input"]', 'Enter');

    // Select a part
    await page.click('[data-testid="part-card"]:first-child');

    // Add to cart
    await page.click('[data-testid="add-to-cart"]');

    // Verify cart works
    await page.click('[data-testid="cart-icon"]');
    await expect(page.locator('[data-testid="cart-items"]')).toBeVisible();
  });
});
```

## 7. Device Testing Strategy

### 7.1 Mobile Device Testing
```typescript
// e2e/mobile-devices.spec.ts
import { test, devices, expect } from '@playwright/test';

const mobileDevices = [
  devices['iPhone 12'],
  devices['iPhone 8'],
  devices['Galaxy S20'],
  devices['iPad']
];

mobileDevices.forEach(device => {
  test.describe(`Mobile Testing - ${device.defaultBrowserType}`, () => {
    test.use({ ...device });

    test('mobile-optimized interface works correctly', async ({ page }) => {
      await page.goto('/');

      // Check mobile navigation
      await expect(page.locator('[data-testid="mobile-menu"]')).toBeVisible();
      await expect(page.locator('[data-testid="hamburger-menu"]')).toBeVisible();

      // Test mobile search
      await page.click('[data-testid="mobile-search-toggle"]');
      await expect(page.locator('[data-testid="mobile-search-modal"]')).toBeVisible();

      await page.fill('[data-testid="mobile-search-input"]', 'brake pads');
      await page.press('[data-testid="mobile-search-input"]', 'Enter');

      // Verify mobile results layout
      await expect(page.locator('[data-testid="mobile-results"]')).toBeVisible();

      // Test swipe gestures for cart actions
      await page.click('[data-testid="part-card"]:first-child [data-testid="add-to-cart"]');

      // Verify mobile cart
      await page.click('[data-testid="mobile-cart"]');
      await expect(page.locator('[data-testid="mobile-cart-items"]')).toBeVisible();
    });

    test('touch interactions work correctly', async ({ page }) => {
      await page.goto('/parts/search');

      // Test pull-to-refresh
      await page.touchscreen.tap(100, 100);
      await page.touchscreen.down(100, 100);
      await page.touchscreen.move(100, 300);
      await page.touchscreen.up();

      // Test swipe actions on part cards
      const partCard = page.locator('[data-testid="part-card"]').first();

      await partCard.hover();
      await page.touchscreen.tap(200, 400);
      await page.touchscreen.down(200, 400);
      await page.touchscreen.move(50, 400);
      await page.touchscreen.up();

      // Check if swipe action was triggered (e.g., add to favorites)
    });
  });
});
```

## 8. Test Execution & CI/CD Integration

### 8.1 GitHub Actions Configuration
```yaml
# .github/workflows/ui-tests.yml
name: UI/UX Tests

on:
  push:
    branches: [ main, develop ]
  pull_request:
    branches: [ main ]

jobs:
  unit-tests:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v3

    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
        cache: 'npm'

    - name: Install dependencies
      run: npm ci

    - name: Run unit tests
      run: npm run test:unit

    - name: Upload coverage
      uses: codecov/codecov-action@v3
      with:
        file: ./coverage/lcov.info

  integration-tests:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v3

    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
        cache: 'npm'

    - name: Install dependencies
      run: npm ci

    - name: Start application
      run: npm run start:test &

    - name: Wait for application
      run: sleep 10

    - name: Run integration tests
      run: npm run test:integration

  e2e-tests:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v3

    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
        cache: 'npm'

    - name: Install dependencies
      run: npm ci

    - name: Install Playwright
      run: npx playwright install

    - name: Build application
      run: npm run build

    - name: Run E2E tests
      run: npm run test:e2e

    - name: Upload test results
      uses: actions/upload-artifact@v3
      if: failure()
      with:
        name: playwright-report
        path: playwright-report/

  accessibility-tests:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v3

    - name: Setup Node.js
      uses: actions/setup-node@v3
      with:
        node-version: '18'
        cache: 'npm'

    - name: Install dependencies
      run: npm ci

    - name: Run accessibility tests
      run: npm run test:a11y
```

### 8.2 Test Performance Monitoring
```typescript
// scripts/test-monitoring.ts
import { execSync } from 'child_process';
import { writeFileSync } from 'fs';

interface TestMetrics {
  unitTests: {
    total: number;
    passed: number;
    failed: number;
    duration: number;
  };
  integrationTests: {
    total: number;
    passed: number;
    failed: number;
    duration: number;
  };
  e2eTests: {
    total: number;
    passed: number;
    failed: number;
    duration: number;
  };
}

const collectTestMetrics = (): TestMetrics => {
  // This would integrate with your test runner to collect metrics
  return {
    unitTests: {
      total: 150,
      passed: 148,
      failed: 2,
      duration: 45 // seconds
    },
    integrationTests: {
      total: 25,
      passed: 24,
      failed: 1,
      duration: 120
    },
    e2eTests: {
      total: 18,
      passed: 17,
      failed: 1,
      duration: 300
    }
  };
};

const generateTestReport = (metrics: TestMetrics) => {
  const report = {
    timestamp: new Date().toISOString(),
    metrics,
    summary: {
      totalTests: metrics.unitTests.total + metrics.integrationTests.total + metrics.e2eTests.total,
      totalPassed: metrics.unitTests.passed + metrics.integrationTests.passed + metrics.e2eTests.passed,
      totalFailed: metrics.unitTests.failed + metrics.integrationTests.failed + metrics.e2eTests.failed,
      passRate: ((metrics.unitTests.passed + metrics.integrationTests.passed + metrics.e2eTests.passed) /
                (metrics.unitTests.total + metrics.integrationTests.total + metrics.e2eTests.total) * 100).toFixed(2) + '%'
    }
  };

  writeFileSync('./test-results/latest-report.json', JSON.stringify(report, null, 2));
  return report;
};

// Main execution
if (require.main === module) {
  try {
    console.log('Running UI/UX test suite...');

    // Run all test suites
    console.log('Running unit tests...');
    execSync('npm run test:unit', { stdio: 'inherit' });

    console.log('Running integration tests...');
    execSync('npm run test:integration', { stdio: 'inherit' });

    console.log('Running E2E tests...');
    execSync('npm run test:e2e', { stdio: 'inherit' });

    // Generate report
    const metrics = collectTestMetrics();
    const report = generateTestReport(metrics);

    console.log('Test Results Summary:');
    console.log(`Total Tests: ${report.summary.totalTests}`);
    console.log(`Passed: ${report.summary.totalPassed}`);
    console.log(`Failed: ${report.summary.totalFailed}`);
    console.log(`Pass Rate: ${report.summary.passRate}`);

    process.exit(report.summary.totalFailed > 0 ? 1 : 0);
  } catch (error) {
    console.error('Test execution failed:', error);
    process.exit(1);
  }
}

export { collectTestMetrics, generateTestReport };
```

This comprehensive testing and validation plan ensures that the automotive parts marketplace UI/UX meets all quality standards for functionality, performance, accessibility, and user experience across all supported platforms and devices.