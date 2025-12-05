# Implementation Guide - Automotive Parts Marketplace UI/UX

## Development Setup

### Prerequisites
- Node.js 18+
- React 18+ with TypeScript
- Tailwind CSS 3+
- Storybook for component development
- Jest + React Testing Library for testing

### Project Structure
```
src/
├── components/           # Reusable UI components
│   ├── core/           # Basic primitives (Button, Input, etc.)
│   ├── layout/         # Layout components (Navigation, Grid, etc.)
│   ├── data/           # Data display (Table, Card, List, etc.)
│   ├── forms/          # Form components and validation
│   ├── automotive/     # Domain-specific components
│   └── patterns/       # Complex UI patterns
├── tokens/             # Design tokens and configuration
│   ├── colors.ts
│   ├── typography.ts
│   ├── spacing.ts
│   └── index.ts
├── hooks/              # Custom React hooks
├── utils/              # Utility functions
├── styles/             # Global styles and themes
│   ├── globals.css
│   └── themes.css
├── pages/              # Next.js pages or React Router routes
└── lib/                # External library configurations
```

## Design Tokens Implementation

### 1. Color System
```typescript
// tokens/colors.ts
export const colors = {
  // Primary Colors
  primary: {
    50: '#eff6ff',
    100: '#dbeafe',
    200: '#bfdbfe',
    300: '#93c5fd',
    400: '#60a5fa',
    500: '#3b82f6',
    600: '#1e3a5f',  // Primary blue for trust
    700: '#1e40af',
    800: '#1e3a8a',
    900: '#172554',
  },

  // Secondary Colors
  secondary: {
    50: '#f8fafc',
    100: '#f1f5f9',
    200: '#e2e8f0',
    300: '#cbd5e1',
    400: '#94a3b8',
    500: '#64748b',
    600: '#475569',
    700: '#334155',
    800: '#1e293b',
    900: '#0f172a',
  },

  // Accent Colors
  accent: {
    gold: {
      50: '#fffbeb',
      100: '#fef3c7',
      200: '#fde68a',
      300: '#fcd34d',
      400: '#fbbf24',
      500: '#d4af37',  // UAE gold
      600: '#d97706',
      700: '#b45309',
      800: '#92400e',
      900: '#78350f',
    },
    teal: {
      50: '#f0fdfa',
      100: '#ccfbf1',
      200: '#99f6e4',
      300: '#5eead4',
      400: '#2dd4bf',
      500: '#0d9488',  // Success/Bulk actions
      600: '#0f766e',
      700: '#115e59',
      800: '#134e4a',
      900: '#0f4a45',
    }
  },

  // Semantic Colors
  semantic: {
    success: '#10b981',
    warning: '#f59e0b',
    error: '#ef4444',
    info: '#3b82f6',
  },

  // Neutral Grays
  neutral: {
    50: '#f9fafb',
    100: '#f3f4f6',
    200: '#e5e7eb',
    300: '#d1d5db',
    400: '#9ca3af',
    500: '#6b7280',
    600: '#4b5563',
    700: '#374151',
    800: '#1f2937',
    900: '#111827',
  }
};

// Tailwind CSS extension
export const tailwindColors = {
  ...colors.primary,
  ...colors.secondary,
  gold: colors.accent.gold,
  teal: colors.accent.teal,
  success: colors.semantic.success,
  warning: colors.semantic.warning,
  error: colors.semantic.error,
  info: colors.semantic.info,
};
```

### 2. Typography System
```typescript
// tokens/typography.ts
export const typography = {
  fontFamily: {
    sans: ['Inter', 'SF Pro Display', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
    arabic: ['Cairo', 'Tahoma', 'sans-serif'],
    mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
    display: ['Clash Display', 'Inter', 'sans-serif'],
  },

  fontSize: {
    xs: ['0.6875rem', { lineHeight: '1rem' }],    // 11px
    sm: ['0.75rem', { lineHeight: '1.125rem' }],  // 12px
    base: ['0.875rem', { lineHeight: '1.25rem' }], // 14px
    lg: ['1rem', { lineHeight: '1.5rem' }],       // 16px
    xl: ['1.125rem', { lineHeight: '1.75rem' }],  // 18px
    '2xl': ['1.25rem', { lineHeight: '1.75rem' }], // 20px
    '3xl': ['1.5rem', { lineHeight: '2rem' }],    // 24px
    '4xl': ['2rem', { lineHeight: '2.5rem' }],    // 32px
    '5xl': ['2.5rem', { lineHeight: '3rem' }],    // 40px
  },

  fontWeight: {
    thin: '100',
    light: '300',
    normal: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
    extrabold: '800',
  },

  letterSpacing: {
    tighter: '-0.05em',
    tight: '-0.025em',
    normal: '0em',
    wide: '0.025em',
    wider: '0.05em',
    widest: '0.1em',
  }
};
```

### 3. Spacing System
```typescript
// tokens/spacing.ts
export const spacing = {
  0: '0',
  1: '0.25rem',   // 4px
  2: '0.5rem',    // 8px
  3: '0.75rem',   // 12px
  4: '1rem',      // 16px
  5: '1.25rem',   // 20px
  6: '1.5rem',    // 24px
  8: '2rem',      // 32px
  10: '2.5rem',   // 40px
  12: '3rem',     // 48px
  16: '4rem',     // 64px
  20: '5rem',     // 80px
  24: '6rem',     // 96px
  32: '8rem',     // 128px
};

// Semantic spacing
export const semanticSpacing = {
  gap: {
    component: spacing[4],    // 16px between components
    section: spacing[12],     // 48px between sections
    page: spacing[16],        // 64px between pages
  },
  padding: {
    container: spacing[6],    // 24px container padding
    page: spacing[8],         // 32px page padding
    section: spacing[12],     // 48px section padding
  },
  margin: {
    section: spacing[16],     // 64px section margins
    component: spacing[4],    // 16px component margins
  }
};
```

## Tailwind CSS Configuration

### tailwind.config.js
```javascript
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        ...require('./src/tokens/colors').tailwindColors,
      },
      fontFamily: {
        ...require('./src/tokens/typography').fontFamily,
      },
      fontSize: {
        ...require('./src/tokens/typography').fontSize,
      },
      fontWeight: {
        ...require('./src/tokens/typography').fontWeight,
      },
      spacing: {
        ...require('./src/tokens/spacing'),
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-in-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { transform: 'translateY(10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      },
      screens: {
        'xs': '475px',  // Extra small mobile
        '3xl': '1600px', // Extra large desktop
      },
      aspectRatio: {
        '4/3': '4 / 3',
        '3/2': '3 / 2',
        '2/1': '2 / 1',
        '9/16': '9 / 16',
      }
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
    require('@tailwindcss/typography'),
    require('@tailwindcss/aspect-ratio'),
    // Custom plugin for RTL support
    function({ addUtilities }) {
      const newUtilities = {
        '.rtl': {
          direction: 'rtl',
        },
        '.ltr': {
          direction: 'ltr',
        },
        '.text-align-start': {
          'text-align': 'start',
        },
        '.text-align-end': {
          'text-align': 'end',
        },
        '.float-start': {
          'float': 'left',
        },
        '.float-end': {
          'float': 'right',
        },
      }
      addUtilities(newUtilities, {
        variants: ['responsive', 'hover'],
      })
    },
  ],
}
```

## Global Styles

### styles/globals.css
```css
@tailwind base;
@tailwind components;
@tailwind utilities;

/* Import fonts */
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@100;300;400;500;600;700;800&display=swap');
@import url('https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;500;600;700;800&display=swap');

/* Base styles */
@layer base {
  html {
    font-family: 'Inter', system-ui, sans-serif;
    scroll-behavior: smooth;
  }

  html[dir="rtl"] {
    font-family: 'Cairo', system-ui, sans-serif;
  }

  body {
    @apply text-gray-900 bg-white antialiased;
  }

  /* Focus styles for accessibility */
  *:focus-visible {
    @apply outline-none ring-2 ring-blue-500 ring-offset-2;
  }

  /* Custom scrollbar */
  ::-webkit-scrollbar {
    width: 8px;
    height: 8px;
  }

  ::-webkit-scrollbar-track {
    @apply bg-gray-100;
  }

  ::-webkit-scrollbar-thumb {
    @apply bg-gray-300 rounded-full;
  }

  ::-webkit-scrollbar-thumb:hover {
    @apply bg-gray-400;
  }

  /* Print styles */
  @media print {
    .no-print {
      display: none !important;
    }
  }
}

/* Component styles */
@layer components {
  .btn-base {
    @apply inline-flex items-center justify-center font-medium rounded-lg transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed;
  }

  .input-base {
    @apply border rounded-lg px-3 py-2 text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-colors;
  }

  .card-base {
    @apply bg-white border border-gray-200 rounded-lg shadow-sm hover:shadow-md transition-shadow;
  }

  .container-responsive {
    @apply px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto;
  }

  /* Loading skeleton */
  .skeleton {
    @apply animate-pulse bg-gray-200 rounded;
  }

  /* B2B-specific styles */
  .bulk-action-bar {
    @apply bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-center justify-between;
  }

  .verification-badge {
    @apply inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800;
  }

  /* Automotive data display */
  .part-specs {
    @apply bg-gray-50 rounded-lg p-4 space-y-3;
  }

  .compatibility-indicator {
    @apply inline-flex items-center px-2 py-1 rounded text-xs font-medium;
  }

  .compatibility-indicator.compatible {
    @apply bg-green-100 text-green-800;
  }

  .compatibility-indicator.partial {
    @apply bg-yellow-100 text-yellow-800;
  }

  .compatibility-indicator.incompatible {
    @apply bg-red-100 text-red-800;
  }
}

/* Utility classes */
@layer utilities {
  .text-balance {
    text-wrap: balance;
  }

  .screen-reader-only {
    @apply absolute w-px h-px p-0 -m-px overflow-hidden whitespace-nowrap border-0;
  }

  /* RTL utilities */
  .safe-area-inset-top {
    padding-top: env(safe-area-inset-top);
  }

  .safe-area-inset-bottom {
    padding-bottom: env(safe-area-inset-bottom);
  }
}
```

## Component Implementation Examples

### 1. Button Component with Variants
```typescript
// components/core/Button.tsx
import React from 'react';
import { cn } from '@/utils/cn';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

const buttonVariants = cva(
  'inline-flex items-center justify-center whitespace-nowrap rounded-lg text-sm font-medium transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-blue-600 text-white hover:bg-blue-700 focus-visible:ring-blue-500',
        destructive: 'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-500',
        outline: 'border border-gray-300 bg-white hover:bg-gray-50 focus-visible:ring-blue-500',
        secondary: 'bg-gray-600 text-white hover:bg-gray-700 focus-visible:ring-gray-500',
        ghost: 'hover:bg-gray-100 focus-visible:ring-gray-500',
        link: 'text-blue-600 underline-offset-4 hover:underline focus-visible:ring-blue-500',
        bulk: 'bg-teal-600 text-white hover:bg-teal-700 focus-visible:ring-teal-500',
      },
      size: {
        default: 'h-10 px-4 py-2',
        sm: 'h-9 px-3',
        lg: 'h-11 px-8',
        icon: 'h-10 w-10',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, loading, children, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';

    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={loading || props.disabled}
        {...props}
      >
        {loading ? (
          <>
            <svg
              className="mr-2 h-4 w-4 animate-spin"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            {children}
          </>
        ) : (
          children
        )}
      </Comp>
    );
  }
);

Button.displayName = 'Button';

export { Button, buttonVariants };
```

### 2. Internationalization (i18n) Setup
```typescript
// lib/i18n.ts
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
      'navigation.home': 'Home',
      'navigation.parts': 'Parts',
      'navigation.dealers': 'Dealers',
      'navigation.rfq': 'RFQ Marketplace',
      'navigation.dashboard': 'Dashboard',
      'navigation.orders': 'Orders',
      'search.placeholder': 'Search parts by name, number, or VIN...',
      'part.addToCart': 'Add to Cart',
      'part.addToRFQ': 'Add to RFQ',
      'part.outOfStock': 'Out of Stock',
      'filter.priceRange': 'Price Range',
      'filter.brand': 'Brand',
      'filter.location': 'Location',
      'auth.login': 'Login',
      'auth.register': 'Register',
      'dealer.verified': 'Verified Dealer',
      'dealer.responseTime': 'Avg Response: {{time}}',
    },
  },
  ar: {
    translation: {
      'navigation.home': 'الرئيسية',
      'navigation.parts': 'أجزاء السيارات',
      'navigation.dealers': 'تجار الجملة',
      'navigation.rfq': 'سوق طلبات الأسعار',
      'navigation.dashboard': 'لوحة التحكم',
      'navigation.orders': 'الطلبات',
      'search.placeholder': 'ابحث عن قطع غيار بالاسم أو الرقم أو VIN...',
      'part.addToCart': 'أضف للسلة',
      'part.addToRFQ': 'أضف لطلب السعر',
      'part.outOfStock': 'نفذ المخزون',
      'filter.priceRange': 'نطاق السعر',
      'filter.brand': 'العلامة التجارية',
      'filter.location': 'الموقع',
      'auth.login': 'تسجيل الدخول',
      'auth.register': 'إنشاء حساب',
      'dealer.verified': 'تاجر موثق',
      'dealer.responseTime': 'متوسط الاستجابة: {{time}}',
    },
  },
};

i18n
  .use(initReactI18next)
  .init({
    resources,
    lng: 'en', // default language
    fallbackLng: 'en',
    interpolation: {
      escapeValue: false,
    },
    react: {
      useSuspense: false,
    },
  });

export default i18n;
```

### 3. RTL Language Support Hook
```typescript
// hooks/useLanguage.ts
import { useTranslation } from 'react-i18next';
import { useEffect } from 'react';

export const useLanguage = () => {
  const { i18n, t } = useTranslation();

  const changeLanguage = (lang: 'en' | 'ar') => {
    i18n.changeLanguage(lang);
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    localStorage.setItem('language', lang);
  };

  useEffect(() => {
    const savedLanguage = localStorage.getItem('language') as 'en' | 'ar' | null;
    if (savedLanguage) {
      changeLanguage(savedLanguage);
    }
  }, []);

  return {
    currentLanguage: i18n.language as 'en' | 'ar',
    changeLanguage,
    t,
    isRTL: i18n.language === 'ar',
  };
};
```

## Performance Optimizations

### 1. Image Optimization Component
```typescript
// components/OptimizedImage.tsx
import Image from 'next/image';
import { useState } from 'react';

interface OptimizedImageProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  className?: string;
  priority?: boolean;
}

export const OptimizedImage: React.FC<OptimizedImageProps> = ({
  src,
  alt,
  width,
  height,
  className,
  priority = false,
}) => {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);

  if (error) {
    return (
      <div className={cn('bg-gray-200 rounded-lg flex items-center justify-center', className)}>
        <svg className="h-12 w-12 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      </div>
    );
  }

  return (
    <div className={cn('relative overflow-hidden rounded-lg', className)}>
      <Image
        src={src}
        alt={alt}
        width={width}
        height={height}
        className={cn(
          'transition-opacity duration-300',
          isLoading ? 'opacity-0' : 'opacity-100'
        )}
        onLoadingComplete={() => setIsLoading(false)}
        onError={() => setError(true)}
        priority={priority}
        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
      />
      {isLoading && (
        <div className="absolute inset-0 bg-gray-200 animate-pulse" />
      )}
    </div>
  );
};
```

### 2. Virtual Scrolling for Large Lists
```typescript
// hooks/useVirtualization.ts
import { useMemo } from 'react';

interface UseVirtualizationProps {
  items: any[];
  itemHeight: number;
  containerHeight: number;
  overscan?: number;
}

export const useVirtualization = ({
  items,
  itemHeight,
  containerHeight,
  overscan = 5,
}: UseVirtualizationProps) => {
  const [scrollTop, setScrollTop] = useState(0);

  const visibleItems = useMemo(() => {
    const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan);
    const endIndex = Math.min(
      items.length - 1,
      Math.ceil((scrollTop + containerHeight) / itemHeight) + overscan
    );

    return {
      startIndex,
      endIndex,
      items: items.slice(startIndex, endIndex + 1),
      offsetY: startIndex * itemHeight,
    };
  }, [items, itemHeight, containerHeight, scrollTop, overscan]);

  return {
    visibleItems,
    totalHeight: items.length * itemHeight,
    onScroll: (e: React.UIEvent<HTMLDivElement>) => setScrollTop(e.currentTarget.scrollTop),
  };
};
```

## Testing Strategy

### 1. Component Testing Setup
```typescript
// __tests__/setup.ts
import '@testing-library/jest-dom';
import { configure } from '@testing-library/react';

configure({ testIdAttribute: 'data-testid' });

// Mock IntersectionObserver
global.IntersectionObserver = class IntersectionObserver {
  constructor() {}
  disconnect() {}
  observe() {}
  unobserve() {}
};

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
});
```

### 2. Accessibility Testing
```typescript
// __tests__/accessibility.test.tsx
import { render, screen } from '@testing-library/react';
import { axe, toHaveNoViolations } from 'jest-axe';
import { PartCard } from '@/components/automotive/PartCard';

expect.extend(toHaveNoViolations);

describe('PartCard Accessibility', () => {
  it('should not have accessibility violations', async () => {
    const { container } = render(
      <PartCard
        part={{
          id: '1',
          name: 'Brake Pad Set',
          partNumber: 'BP-001',
          price: 45.99,
          rating: 4.5,
          stock: 10,
        }}
      />
    );

    const results = await axe(container);
    expect(results).toHaveNoViolations();
  });

  it('should be keyboard navigable', () => {
    render(
      <PartCard
        part={{
          id: '1',
          name: 'Brake Pad Set',
          partNumber: 'BP-001',
          price: 45.99,
          rating: 4.5,
          stock: 10,
        }}
      />
    );

    const addToCartButton = screen.getByRole('button', { name: /add to cart/i });
    expect(addToCartButton).toHaveFocus();
  });
});
```

## Deployment Considerations

### 1. Environment Configuration
```typescript
// lib/env.ts
export const env = {
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  NEXT_PUBLIC_WS_URL: process.env.NEXT_PUBLIC_WS_URL,
  NEXT_PUBLIC_ENVIRONMENT: process.env.NEXT_PUBLIC_ENVIRONMENT,
  NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
} as const;

// Development checks
if (typeof window !== 'undefined' && env.NEXT_PUBLIC_ENVIRONMENT === 'development') {
  // Enable React DevTools
  if (typeof window !== 'undefined') {
    (window as any).__REACT_DEVTOOLS_GLOBAL_HOOK__?.onCommitFiberRoot;
  }
}
```

### 2. Error Boundaries
```typescript
// components/ErrorBoundary.tsx
import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  error?: Error;
}

export class ErrorBoundary extends React.Component<
  React.PropsWithChildren<{}>,
  ErrorBoundaryState
> {
  constructor(props: React.PropsWithChildren<{}>) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);

    // Send to error tracking service
    if (env.NEXT_PUBLIC_SENTRY_DSN) {
      // Sentry.captureException(error);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-4">
              Something went wrong
            </h1>
            <p className="text-gray-600 mb-6">
              We're sorry, but something unexpected happened. Please try again.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="btn-base bg-blue-600 text-white hover:bg-blue-700"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
```

This comprehensive implementation guide provides everything needed to successfully implement the automotive parts marketplace UI/UX design system with best practices for performance, accessibility, and maintainability.