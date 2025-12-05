import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const configSchema = z.object({
  // Service Configuration
  PORT: z.string().default('3007'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  SERVICE_NAME: z.string().default('payments-service'),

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
  JWT_EXPIRE: z.string().default('1h'),

  // Payment Gateway Configuration
  MOYASAR_API_KEY: z.string().optional(),
  MOYASAR_SECRET_KEY: z.string().optional(),
  MOYASAR_PUBLISHABLE_KEY: z.string().optional(),
  MOYASAR_WEBHOOK_SECRET: z.string().optional(),
  MOYASAR_ENVIRONMENT: z.enum(['live', 'test']).default('test'),

  TAP_SECRET_KEY: z.string().optional(),
  TAP_API_KEY: z.string().optional(),
  TAP_PUBLISHABLE_KEY: z.string().optional(),
  TAP_WEBHOOK_SECRET: z.string().optional(),
  TAP_ENVIRONMENT: z.enum(['live', 'sandbox']).default('sandbox'),

  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_PUBLISHABLE_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_ENVIRONMENT: z.enum(['live', 'test']).default('test'),

  // Encryption Configuration
  ENCRYPTION_KEY: z.string(),

  // Service URLs
  ORDERS_SERVICE_URL: z.string(),
  NOTIFICATIONS_SERVICE_URL: z.string().optional(),

  // Security Configuration
  ALLOWED_ORIGINS: z.string().default('http://localhost:3000,http://localhost:3001'),
  RATE_LIMIT_WINDOW_MS: z.string().default('900000'),
  RATE_LIMIT_MAX_REQUESTS: z.string().default('100'),

  // Configuration
  DEFAULT_CURRENCY: z.string().default('AED'),
  SUPPORTED_CURRENCIES: z.string().default('AED,SAR,KWD,BHD,QAR,OMR'),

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
      expire: config.JWT_EXPIRE,
    },

    paymentGateways: {
      moyasar: {
        apiKey: config.MOYASAR_API_KEY,
        secretKey: config.MOYASAR_SECRET_KEY,
        publishableKey: config.MOYASAR_PUBLISHABLE_KEY,
        webhookSecret: config.MOYASAR_WEBHOOK_SECRET,
        environment: config.MOYASAR_ENVIRONMENT,
        enabled: !!config.MOYASAR_SECRET_KEY,
      },
      tap: {
        secretKey: config.TAP_SECRET_KEY,
        apiKey: config.TAP_API_KEY,
        publishableKey: config.TAP_PUBLISHABLE_KEY,
        webhookSecret: config.TAP_WEBHOOK_SECRET,
        environment: config.TAP_ENVIRONMENT,
        enabled: !!config.TAP_SECRET_KEY,
      },
      stripe: {
        secretKey: config.STRIPE_SECRET_KEY,
        publishableKey: config.STRIPE_PUBLISHABLE_KEY,
        webhookSecret: config.STRIPE_WEBHOOK_SECRET,
        environment: config.STRIPE_ENVIRONMENT,
        enabled: !!config.STRIPE_SECRET_KEY,
      },
    },

    encryption: {
      key: config.ENCRYPTION_KEY,
    },

    services: {
      orders: config.ORDERS_SERVICE_URL,
      notifications: config.NOTIFICATIONS_SERVICE_URL,
    },

    security: {
      allowedOrigins: config.ALLOWED_ORIGINS.split(','),
      rateLimitWindowMs: parseInt(config.RATE_LIMIT_WINDOW_MS),
      rateLimitMaxRequests: parseInt(config.RATE_LIMIT_MAX_REQUESTS),
    },

    currency: {
      default: config.DEFAULT_CURRENCY,
      supported: config.SUPPORTED_CURRENCIES.split(','),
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