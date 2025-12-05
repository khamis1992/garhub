import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const configSchema = z.object({
  // Service Configuration
  PORT: z.string().default('3006'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  SERVICE_NAME: z.string().default('orders-service'),

  // Database Configuration
  DATABASE_HOST: z.string(),
  DATABASE_PORT: z.string().default('5432'),
  DATABASE_NAME: z.string(),
  DATABASE_USER: z.string(),
  DATABASE_PASSWORD: z.string(),
  DATABASE_SSL: z.string().default('false'),
  DATABASE_POOL_MIN: z.string().default('2'),
  DATABASE_POOL_MAX: z.string().default('10'),

  // Redis Configuration
  REDIS_HOST: z.string(),
  REDIS_PORT: z.string().default('6379'),
  REDIS_PASSWORD: z.string().optional(),
  REDIS_DB: z.string().default('0'),

  // JWT Configuration
  JWT_SECRET: z.string(),
  JWT_REFRESH_SECRET: z.string(),
  JWT_EXPIRE: z.string().default('1h'),
  JWT_REFRESH_EXPIRE: z.string().default('7d'),

  // Payment Gateway Configuration
  MOYASAR_API_KEY: z.string().optional(),
  MOYASAR_SECRET_KEY: z.string().optional(),
  MOYASAR_WEBHOOK_SECRET: z.string().optional(),

  TAP_SECRET_KEY: z.string().optional(),
  TAP_API_KEY: z.string().optional(),
  TAP_WEBHOOK_SECRET: z.string().optional(),

  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),

  // Email Configuration
  SMTP_HOST: z.string(),
  SMTP_PORT: z.string().default('587'),
  SMTP_SECURE: z.string().default('false'),
  SMTP_USER: z.string(),
  SMTP_PASSWORD: z.string(),
  SMTP_FROM: z.string(),

  // SMS Configuration
  TWILIO_ACCOUNT_SID: z.string(),
  TWILIO_AUTH_TOKEN: z.string(),
  TWILIO_PHONE_NUMBER: z.string(),

  // Service URLs
  AUTH_SERVICE_URL: z.string(),
  INVENTORY_SERVICE_URL: z.string(),
  PARTS_SERVICE_URL: z.string(),
  SEARCH_SERVICE_URL: z.string(),
  NOTIFICATIONS_SERVICE_URL: z.string().optional(),

  // Security Configuration
  ALLOWED_ORIGINS: z.string().default('http://localhost:3000,http://localhost:3001'),
  RATE_LIMIT_WINDOW_MS: z.string().default('900000'),
  RATE_LIMIT_MAX_REQUESTS: z.string().default('100'),

  // Order Configuration
  ORDER_NUMBER_PREFIX: z.string().default('ORD'),
  QUOTE_NUMBER_PREFIX: z.string().default('QTE'),
  INVOICE_NUMBER_PREFIX: z.string().default('INV'),

  // Tax Configuration (UAE/GCC)
  DEFAULT_TAX_RATE: z.string().default('0.05'), // 5% VAT
  TAX_INCLUDED: z.string().default('true'),

  // Currency Configuration
  DEFAULT_CURRENCY: z.string().default('AED'),
  SUPPORTED_CURRENCIES: z.string().default('AED,SAR,KWD,BHD,QAR,OMR'),

  // Shipping Configuration
  DEFAULT_SHIPPING_COST: z.string().default('0.00'),
  FREE_SHIPPING_THRESHOLD: z.string().default('500.00'),

  // File Upload Configuration
  UPLOAD_MAX_SIZE: z.string().default('10485760'), // 10MB
  UPLOAD_ALLOWED_TYPES: z.string().default('jpg,jpeg,png,pdf,doc,docx'),

  // Logging Configuration
  LOG_LEVEL: z.string().default('info'),
  LOG_FORMAT: z.string().default('json'),

  // Monitoring Configuration
  METRICS_ENABLED: z.string().default('true'),
  HEALTH_CHECK_INTERVAL: z.string().default('30000'),
});

const config = configSchema.parse(process.env);

export const getConfig = () => {
  return {
    port: parseInt(config.PORT),
    nodeEnv: config.NODE_ENV,
    serviceName: config.SERVICE_NAME,

    database: {
      host: config.DATABASE_HOST,
      port: parseInt(config.DATABASE_PORT),
      name: config.DATABASE_NAME,
      user: config.DATABASE_USER,
      password: config.DATABASE_PASSWORD,
      ssl: config.DATABASE_SSL === 'true',
      pool: {
        min: parseInt(config.DATABASE_POOL_MIN),
        max: parseInt(config.DATABASE_POOL_MAX),
      },
    },

    redis: {
      host: config.REDIS_HOST,
      port: parseInt(config.REDIS_PORT),
      password: config.REDIS_PASSWORD,
      db: parseInt(config.REDIS_DB),
    },

    jwt: {
      secret: config.JWT_SECRET,
      refreshSecret: config.JWT_REFRESH_SECRET,
      expire: config.JWT_EXPIRE,
      refreshExpire: config.JWT_REFRESH_EXPIRE,
    },

    paymentGateways: {
      moyasar: {
        apiKey: config.MOYASAR_API_KEY,
        secretKey: config.MOYASAR_SECRET_KEY,
        webhookSecret: config.MOYASAR_WEBHOOK_SECRET,
        enabled: !!config.MOYASAR_API_KEY,
      },
      tap: {
        apiKey: config.TAP_API_KEY,
        secretKey: config.TAP_SECRET_KEY,
        webhookSecret: config.TAP_WEBHOOK_SECRET,
        enabled: !!config.TAP_SECRET_KEY,
      },
      stripe: {
        secretKey: config.STRIPE_SECRET_KEY,
        webhookSecret: config.STRIPE_WEBHOOK_SECRET,
        enabled: !!config.STRIPE_SECRET_KEY,
      },
    },

    email: {
      host: config.SMTP_HOST,
      port: parseInt(config.SMTP_PORT),
      secure: config.SMTP_SECURE === 'true',
      user: config.SMTP_USER,
      password: config.SMTP_PASSWORD,
      from: config.SMTP_FROM,
    },

    sms: {
      accountSid: config.TWILIO_ACCOUNT_SID,
      authToken: config.TWILIO_AUTH_TOKEN,
      phoneNumber: config.TWILIO_PHONE_NUMBER,
    },

    services: {
      auth: config.AUTH_SERVICE_URL,
      inventory: config.INVENTORY_SERVICE_URL,
      parts: config.PARTS_SERVICE_URL,
      search: config.SEARCH_SERVICE_URL,
      notifications: config.NOTIFICATIONS_SERVICE_URL,
    },

    security: {
      allowedOrigins: config.ALLOWED_ORIGINS.split(','),
      rateLimitWindowMs: parseInt(config.RATE_LIMIT_WINDOW_MS),
      rateLimitMaxRequests: parseInt(config.RATE_LIMIT_MAX_REQUESTS),
    },

    orders: {
      orderNumberPrefix: config.ORDER_NUMBER_PREFIX,
      quoteNumberPrefix: config.QUOTE_NUMBER_PREFIX,
      invoiceNumberPrefix: config.INVOICE_NUMBER_PREFIX,
    },

    tax: {
      defaultRate: parseFloat(config.DEFAULT_TAX_RATE),
      included: config.TAX_INCLUDED === 'true',
    },

    currency: {
      default: config.DEFAULT_CURRENCY,
      supported: config.SUPPORTED_CURRENCIES.split(','),
    },

    shipping: {
      defaultCost: parseFloat(config.DEFAULT_SHIPPING_COST),
      freeShippingThreshold: parseFloat(config.FREE_SHIPPING_THRESHOLD),
    },

    upload: {
      maxSize: parseInt(config.UPLOAD_MAX_SIZE),
      allowedTypes: config.UPLOAD_ALLOWED_TYPES.split(','),
    },

    logging: {
      level: config.LOG_LEVEL,
      format: config.LOG_FORMAT,
    },

    monitoring: {
      metricsEnabled: config.METRICS_ENABLED === 'true',
      healthCheckInterval: parseInt(config.HEALTH_CHECK_INTERVAL),
    },
  };
};

export type Config = ReturnType<typeof getConfig>;