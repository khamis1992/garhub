import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

interface Config {
  port: number;
  nodeEnv: string;
  database: {
    url: string;
    maxConnections: number;
    connectionTimeout: number;
  };
  redis: {
    url: string;
    keyPrefix: string;
  };
  elasticsearch: {
    url: string;
    username?: string;
    password?: string;
    maxRetries: number;
    requestTimeout: number;
  };
  cors: {
    origins: string[];
    credentials: boolean;
  };
  rateLimit: {
    windowMs: number;
    max: number;
  };
  logging: {
    level: string;
    format: string;
  };
  vinDecoder: {
    apiKey?: string;
    baseUrl: string;
    timeout: number;
    retries: number;
  };
  oemCatalogs: {
    enabled: boolean;
    providers: Array<{
      name: string;
      apiKey?: string;
      baseUrl: string;
      timeout: number;
    }>;
  };
  compatibility: {
    confidenceThreshold: number;
    maxCacheAge: number; // in seconds
    enableAI: boolean;
  };
}

const config: Config = {
  port: parseInt(process.env.PORT || '3003'),
  nodeEnv: process.env.NODE_ENV || 'development',

  database: {
    url: process.env.DATABASE_URL || 'postgresql://dev:dev123@localhost:5432/garhub_dev',
    maxConnections: parseInt(process.env.DB_MAX_CONNECTIONS || '20'),
    connectionTimeout: parseInt(process.env.DB_CONNECTION_TIMEOUT || '10000'),
  },

  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    keyPrefix: process.env.REDIS_KEY_PREFIX || 'garhub:vehicle:',
  },

  elasticsearch: {
    url: process.env.ELASTICSEARCH_URL || 'http://localhost:9200',
    username: process.env.ELASTICSEARCH_USERNAME,
    password: process.env.ELASTICSEARCH_PASSWORD,
    maxRetries: parseInt(process.env.ELASTICSEARCH_MAX_RETRIES || '3'),
    requestTimeout: parseInt(process.env.ELASTICSEARCH_REQUEST_TIMEOUT || '30000'),
  },

  cors: {
    origins: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000', 'http://localhost:8080'],
    credentials: true,
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_MAX || '200'), // 200 requests per window
  },

  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: process.env.LOG_FORMAT || 'json',
  },

  vinDecoder: {
    apiKey: process.env.VIN_DECODER_API_KEY,
    baseUrl: process.env.VIN_DECODER_BASE_URL || 'https://vpic.nhtsa.dot.gov/api/',
    timeout: parseInt(process.env.VIN_DECODER_TIMEOUT || '10000'),
    retries: parseInt(process.env.VIN_DECODER_RETRIES || '3'),
  },

  oemCatalogs: {
    enabled: process.env.OEM_CATALOGS_ENABLED === 'true',
    providers: [
      {
        name: 'catalog1',
        apiKey: process.env.CATALOG1_API_KEY,
        baseUrl: process.env.CATALOG1_BASE_URL || 'https://api.catalog1.com/v1',
        timeout: parseInt(process.env.CATALOG1_TIMEOUT || '10000'),
      },
      {
        name: 'catalog2',
        apiKey: process.env.CATALOG2_API_KEY,
        baseUrl: process.env.CATALOG2_BASE_URL || 'https://api.catalog2.com/v1',
        timeout: parseInt(process.env.CATALOG2_TIMEOUT || '10000'),
      },
    ].filter(provider => provider.baseUrl), // Only include providers with base URLs
  },

  compatibility: {
    confidenceThreshold: parseFloat(process.env.COMPATIBILITY_CONFIDENCE_THRESHOLD || '0.7'),
    maxCacheAge: parseInt(process.env.COMPATIBILITY_MAX_CACHE_AGE || '86400'), // 24 hours
    enableAI: process.env.COMPATIBILITY_ENABLE_AI === 'true',
  },
};

// Validate required environment variables
const requiredEnvVars = ['DATABASE_URL', 'REDIS_URL'];

if (config.nodeEnv === 'production') {
  requiredEnvVars.push('ELASTICSEARCH_URL');
}

const missingEnvVars = requiredEnvVars.filter(envVar => !process.env[envVar]);

if (missingEnvVars.length > 0) {
  throw new Error(`Missing required environment variables: ${missingEnvVars.join(', ')}`);
}

export default config;