// Application Constants
export const APP_CONFIG = {
  NAME: 'GarHub',
  VERSION: '1.0.0',
  DESCRIPTION: 'Professional Automotive Parts Marketplace',
  AUTHOR: 'GarHub Team',
  HOMEPAGE: 'https://garhub.com',
  SUPPORT_EMAIL: 'support@garhub.com',
  SUPPORT_PHONE: '+966 12 345 6789',
} as const;

// API Endpoints
export const API_ENDPOINTS = {
  // Auth Service (Port 3001)
  AUTH: {
    BASE: process.env.VITE_AUTH_BASE_URL || 'http://localhost:3001',
    LOGIN: '/auth/login',
    REGISTER: '/auth/register',
    LOGOUT: '/auth/logout',
    REFRESH: '/auth/refresh',
    FORGOT_PASSWORD: '/auth/forgot-password',
    RESET_PASSWORD: '/auth/reset-password',
    CHANGE_PASSWORD: '/auth/change-password',
    VERIFY_EMAIL: '/auth/verify-email',
    TWO_FACTOR_SETUP: '/auth/2fa/setup',
    TWO_FACTOR_VERIFY: '/auth/2fa/verify',
    TWO_FACTOR_DISABLE: '/auth/2fa/disable',
    PROFILE: '/auth/profile',
    SETTINGS: '/auth/settings',
  },

  // Vehicle Service (Port 3002)
  VEHICLE: {
    BASE: process.env.VITE_VEHICLE_BASE_URL || 'http://localhost:3002',
    DECODE_VIN: '/vehicle/decode',
    COMPATIBILITY_CHECK: '/vehicle/compatibility',
    MAKES: '/vehicle/makes',
    MODELS: '/vehicle/models',
    YEARS: '/vehicle/years',
    TRIMS: '/vehicle/trims',
    ENGINES: '/vehicle/engines',
  },

  // Inventory Service (Port 3003)
  INVENTORY: {
    BASE: process.env.VITE_INVENTORY_BASE_URL || 'http://localhost:3003',
    PRODUCTS: '/inventory/products',
    STOCK: '/inventory/stock',
    ADJUSTMENTS: '/inventory/adjustments',
    LOCATIONS: '/inventory/locations',
    LOW_STOCK: '/inventory/low-stock',
    IMPORT: '/inventory/import',
    EXPORT: '/inventory/export',
    BULK_OPERATIONS: '/inventory/bulk',
  },

  // Search Service (Port 3004)
  SEARCH: {
    BASE: process.env.VITE_SEARCH_BASE_URL || 'http://localhost:3004',
    PARTS: '/search/parts',
    DEALERS: '/search/dealers',
    SUGGESTIONS: '/search/suggestions',
    FACETS: '/search/facets',
    INDEX: '/search/index',
  },

  // Parts Service (Port 3005)
  PARTS: {
    BASE: process.env.VITE_API_BASE_URL || 'http://localhost:3005',
    PARTS: '/parts',
    CATEGORIES: '/parts/categories',
    BRANDS: '/parts/brands',
    SPECIFICATIONS: '/parts/specifications',
    IMAGES: '/parts/images',
    REVIEWS: '/parts/reviews',
    COMPARISONS: '/parts/comparisons',
  },
} as const;

// WebSocket Configuration
export const WEBSOCKET_CONFIG = {
  URL: process.env.VITE_WS_URL || 'ws://localhost:3003',
  RECONNECT_ATTEMPTS: 5,
  RECONNECT_DELAY: 3000,
  HEARTBEAT_INTERVAL: 30000,
  HEARTBEAT_TIMEOUT: 5000,
  MAX_MESSAGE_SIZE: 1024 * 1024, // 1MB
} as const;

// Storage Keys
export const STORAGE_KEYS = {
  AUTH_TOKEN: 'garhub_auth_token',
  REFRESH_TOKEN: 'garhub_refresh_token',
  USER: 'garhub_user',
  LANGUAGE: 'garhub_language',
  THEME: 'garhub_theme',
  PREFERENCES: 'garhub_preferences',
  CART: 'garhub_cart',
  COMPARE: 'garhub_compare',
  FAVORITES: 'garhub_favorites',
  RECENT_SEARCHES: 'garhub_recent_searches',
  VIEWED_PARTS: 'garhub_viewed_parts',
} as const;

// Currency Configuration
export const CURRENCIES = {
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', precision: 2 },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', precision: 2 },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', precision: 2 },
  SAR: { code: 'SAR', symbol: '﷼', name: 'Saudi Riyal', precision: 2 },
  AED: { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', precision: 2 },
  KWD: { code: 'KWD', symbol: 'د.ك', name: 'Kuwaiti Dinar', precision: 3 },
  QAR: { code: 'QAR', symbol: 'ر.ق', name: 'Qatari Riyal', precision: 2 },
  BHD: { code: 'BHD', symbol: '.د.ب', name: 'Bahraini Dinar', precision: 3 },
  OMR: { code: 'OMR', symbol: 'ر.ع', name: 'Omani Rial', precision: 3 },
  JOD: { code: 'JOD', symbol: 'د.ا', name: 'Jordanian Dinar', precision: 3 },
} as const;

// Language Configuration
export const LANGUAGES = {
  EN: { code: 'en', name: 'English', direction: 'ltr', flag: '🇺🇸' },
  AR: { code: 'ar', name: 'العربية', direction: 'rtl', flag: '🇸🇦' },
} as const;

// Theme Configuration
export const THEMES = {
  LIGHT: 'light',
  DARK: 'dark',
  AUTO: 'auto',
} as const;

// Breakpoints
export const BREAKPOINTS = {
  XS: 475,
  SM: 640,
  MD: 768,
  LG: 1024,
  XL: 1280,
  '2XL': 1536,
  '3XL': 1600,
} as const;

// Pagination
export const PAGINATION = {
  DEFAULT_PAGE_SIZE: 20,
  PAGE_SIZES: [10, 20, 50, 100],
  MAX_PAGE_SIZE: 100,
} as const;

// File Upload
export const FILE_UPLOAD = {
  MAX_FILE_SIZE: 10 * 1024 * 1024, // 10MB
  ALLOWED_IMAGE_TYPES: ['image/jpeg', 'image/png', 'image/gif', 'image/webp'],
  ALLOWED_DOCUMENT_TYPES: ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  CHUNK_SIZE: 1024 * 1024, // 1MB
  MAX_CONCURRENT_UPLOADS: 3,
} as const;

// Validation Patterns
export const VALIDATION_PATTERNS = {
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  PHONE: /^\+?[\d\s\-\(\)]+$/,
  VIN: /^[A-HJ-NPR-Z0-9]{17}$/,
  PART_NUMBER: /^[A-Z0-9\-\s]+$/,
  PASSWORD: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/,
  URL: /^https?:\/\/[^\s/$.?#].[^\s]*$/,
  PRICE: /^\d+(\.\d{1,2})?$/,
  QUANTITY: /^\d+$/,
} as const;

// Error Codes
export const ERROR_CODES = {
  // Network errors
  NETWORK_ERROR: 'NETWORK_ERROR',
  TIMEOUT: 'TIMEOUT',
  CONNECTION_REFUSED: 'CONNECTION_REFUSED',
  DNS_ERROR: 'DNS_ERROR',

  // Authentication errors
  UNAUTHORIZED: 'UNAUTHORIZED',
  FORBIDDEN: 'FORBIDDEN',
  TOKEN_EXPIRED: 'TOKEN_EXPIRED',
  INVALID_TOKEN: 'INVALID_TOKEN',
  INVALID_CREDENTIALS: 'INVALID_CREDENTIALS',

  // Validation errors
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  REQUIRED_FIELD: 'REQUIRED_FIELD',
  INVALID_FORMAT: 'INVALID_FORMAT',

  // Business logic errors
  PART_NOT_FOUND: 'PART_NOT_FOUND',
  INSUFFICIENT_STOCK: 'INSUFFICIENT_STOCK',
  INVALID_COMPATIBILITY: 'INVALID_COMPATIBILITY',
  DUPLICATE_ORDER: 'DUPLICATE_ORDER',

  // Rate limiting
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',

  // Server errors
  INTERNAL_SERVER_ERROR: 'INTERNAL_SERVER_ERROR',
  SERVICE_UNAVAILABLE: 'SERVICE_UNAVAILABLE',
  MAINTENANCE_MODE: 'MAINTENANCE_MODE',
} as const;

// HTTP Status Codes
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  NO_CONTENT: 204,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  CONFLICT: 409,
  UNPROCESSABLE_ENTITY: 422,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
  GATEWAY_TIMEOUT: 504,
} as const;

// Date Formats
export const DATE_FORMATS = {
  ISO: 'YYYY-MM-DD',
  US: 'MM/DD/YYYY',
  EU: 'DD/MM/YYYY',
  LONG: 'DD MMM YYYY',
  FULL: 'DD MMMM YYYY',
  TIME: 'HH:mm:ss',
  DATETIME: 'YYYY-MM-DD HH:mm:ss',
  DATETIME_LOCAL: 'YYYY-MM-DDTHH:mm:ss',
} as const;

// Timezones
export const TIMEZONES = {
  UTC: 'UTC',
  EASTERN: 'America/New_York',
  CENTRAL: 'America/Chicago',
  MOUNTAIN: 'America/Denver',
  PACIFIC: 'America/Los_Angeles',
  GMT: 'Europe/London',
  CET: 'Europe/Paris',
  IST: 'Asia/Kolkata',
  CST: 'Asia/Shanghai',
  JST: 'Asia/Tokyo',
  AST: 'Asia/Riyadh',
} as const;

// Animations
export const ANIMATIONS = {
  DURATIONS: {
    FAST: 150,
    NORMAL: 300,
    SLOW: 500,
  },
  EASINGS: {
    EASE_IN: 'ease-in',
    EASE_OUT: 'ease-out',
    EASE_IN_OUT: 'ease-in-out',
    LINEAR: 'linear',
  },
} as const;

// Toast Configuration
export const TOAST_CONFIG = {
  DURATION: 5000,
  POSITION: 'top-right' as const,
  MAX_TOASTS: 5,
  GUTTER: 8,
} as const;

// Modal Configuration
export const MODAL_CONFIG = {
  CLOSE_ON_ESCAPE: true,
  CLOSE_ON_BACKDROP: true,
  BLOCK_SCROLL: true,
  FOCUS_TRAP: true,
  RESTORE_FOCUS: true,
} as const;

// Table Configuration
export const TABLE_CONFIG = {
  DEFAULT_PAGE_SIZE: 20,
  MIN_PAGE_SIZE: 5,
  MAX_PAGE_SIZE: 100,
  ROW_HEIGHT: 56,
  HEADER_HEIGHT: 48,
  RESIZE_THROTTLE: 50,
} as const;

// Form Configuration
export const FORM_CONFIG = {
  DEBOUNCE_DELAY: 300,
  AUTO_SAVE_DELAY: 2000,
  VALIDATION_ON_CHANGE: true,
  VALIDATION_ON_BLUR: true,
} as const;

// Performance Constants
export const PERFORMANCE = {
  DEBOUNCE_DELAY: 300,
  THROTTLE_DELAY: 100,
  VIRTUAL_LIST_THRESHOLD: 1000,
  IMAGE_LAZY_THRESHOLD: 200,
  ANALYTICS_BATCH_SIZE: 10,
  ANALYTICS_FLUSH_INTERVAL: 5000,
} as const;

// Security Constants
export const SECURITY = {
  SESSION_TIMEOUT: 30 * 60 * 1000, // 30 minutes
  IDLE_TIMEOUT: 15 * 60 * 1000, // 15 minutes
  MAX_LOGIN_ATTEMPTS: 5,
  LOCKOUT_DURATION: 15 * 60 * 1000, // 15 minutes
  PASSWORD_MIN_LENGTH: 8,
  PASSWORD_MAX_LENGTH: 128,
} as const;