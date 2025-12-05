import dotenv from 'dotenv';
import { ServiceConfig } from '@garhub/shared/types';

// Load environment variables
dotenv.config();

// Parts Service configuration
export const config: ServiceConfig = {
  name: 'parts-service',
  port: parseInt(process.env.PORT || '3004'),
  environment: (process.env.NODE_ENV as 'development' | 'staging' | 'production') || 'development',

  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432'),
    database: process.env.DB_NAME || 'garhub_dev',
    username: process.env.DB_USER || 'dev',
    password: process.env.DB_PASSWORD || 'dev123',
    ssl: process.env.DB_SSL === 'true',
    maxConnections: parseInt(process.env.DB_MAX_CONNECTIONS || '20'),
    connectionTimeout: parseInt(process.env.DB_CONNECTION_TIMEOUT || '10000'),
    idleTimeout: parseInt(process.env.DB_IDLE_TIMEOUT || '30000'),
  },

  redis: {
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '6379'),
    password: process.env.REDIS_PASSWORD,
    db: parseInt(process.env.REDIS_DB || '1'),
    maxRetries: parseInt(process.env.REDIS_MAX_RETRIES || '3'),
    retryDelay: parseInt(process.env.REDIS_RETRY_DELAY || '1000'),
    keyPrefix: process.env.REDIS_KEY_PREFIX || 'garhub:parts:',
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'your-jwt-secret-change-in-production',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'your-jwt-refresh-secret-change-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },

  cors: {
    origins: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000', 'http://localhost:3001'],
    credentials: process.env.CORS_CREDENTIALS === 'true',
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_MAX || '100'), // limit each IP to 100 requests per windowMs
  },

  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: process.env.LOG_FORMAT || 'combined',
  },

  // Elasticsearch configuration for search
  elasticsearch: process.env.ELASTICSEARCH_NODES ? {
    nodes: process.env.ELASTICSEARCH_NODES.split(','),
    username: process.env.ELASTICSEARCH_USERNAME,
    password: process.env.ELASTICSEARCH_PASSWORD,
    maxRetries: parseInt(process.env.ELASTICSEARCH_MAX_RETRIES || '3'),
    requestTimeout: parseInt(process.env.ELASTICSEARCH_REQUEST_TIMEOUT || '30000'),
    sniffOnStart: process.env.ELASTICSEARCH_SNIFF_ON_START === 'true',
  } : undefined,

  // Parts service specific configuration
  partsService: {
    // Image upload configuration
    maxImageSize: parseInt(process.env.MAX_IMAGE_SIZE || '10485760'), // 10MB
    allowedImageTypes: process.env.ALLOWED_IMAGE_TYPES?.split(',') || ['image/jpeg', 'image/png', 'image/webp'],
    imageUploadPath: process.env.IMAGE_UPLOAD_PATH || './uploads/images',

    // Search configuration
    searchTimeout: parseInt(process.env.SEARCH_TIMEOUT || '5000'),
    maxSearchResults: parseInt(process.env.MAX_SEARCH_RESULTS || '100'),

    // Bulk operation configuration
    maxBulkItems: parseInt(process.env.MAX_BULK_ITEMS || '1000'),
    bulkOperationTimeout: parseInt(process.env.BULK_OPERATION_TIMEOUT || '300000'), // 5 minutes

    // Cache configuration
    cacheTimeout: parseInt(process.env.PARTS_CACHE_TIMEOUT || '3600'), // 1 hour
    compatibilityCacheTimeout: parseInt(process.env.COMPATIBILITY_CACHE_TIMEOUT || '86400'), // 24 hours
  }
};

// Validate required environment variables
const requiredEnvVars = ['DB_HOST', 'DB_USER', 'DB_PASSWORD'];
const missingEnvVars = requiredEnvVars.filter(varName => !process.env[varName]);

if (missingEnvVars.length > 0) {
  throw new Error(`Missing required environment variables: ${missingEnvVars.join(', ')}`);
}

export default config;