import dotenv from 'dotenv';

dotenv.config();

interface InventoryConfig {
  port: number;
  nodeEnv: string;
  database: {
    url: string;
    maxConnections: number;
    connectionTimeout: number;
    sslEnabled: boolean;
  };
  redis: {
    url: string;
    keyPrefix: string;
    sslEnabled: boolean;
    password?: string;
  };
  jwt: {
    secret: string;
    issuer: string;
    audience: string;
    algorithm: string;
  };
  cors: {
    origins: string[];
    credentials: boolean;
    allowedHeaders: string[];
    methods: string[];
  };
  rateLimit: {
    windowMs: number;
    max: number;
  };
  inventory: {
    lowStockThreshold: number;
    bulkOperationLimit: number;
    cacheTtl: number;
    websocketEnabled: boolean;
    emailNotifications: boolean;
  };
  logging: {
    level: string;
    format: string;
  };
  elasticsearch: {
    nodes: string[];
    username?: string;
    password?: string;
    maxRetries: number;
    requestTimeout: number;
  };
  email: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
    from: string;
    provider: 'smtp' | 'ses' | 'sendgrid';
  };
  monitoring: {
    enabled: boolean;
    endpoint?: string;
    apiKey?: string;
  };
}

const config: InventoryConfig = {
  port: parseInt(process.env.PORT || '3003'),
  nodeEnv: process.env.NODE_ENV || 'development',

  database: {
    url: process.env.DATABASE_URL || 'postgresql://localhost:5432/garhub',
    maxConnections: parseInt(process.env.DB_MAX_CONNECTIONS || '20'),
    connectionTimeout: parseInt(process.env.DB_CONNECTION_TIMEOUT || '10000'),
    sslEnabled: process.env.DB_SSL_ENABLED === 'true',
  },

  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    keyPrefix: process.env.REDIS_KEY_PREFIX || 'garhub:inventory:',
    sslEnabled: process.env.REDIS_SSL_ENABLED === 'true',
    password: process.env.REDIS_PASSWORD,
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'dev-jwt-secret',
    issuer: 'GarHub Inventory Service',
    audience: 'GarHub Automotive Parts Marketplace',
    algorithm: 'HS256',
  },

  cors: {
    origins: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'X-Tenant-ID'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_MAX || '200'), // Higher limit for inventory operations
  },

  inventory: {
    lowStockThreshold: parseInt(process.env.LOW_STOCK_THRESHOLD || '10'),
    bulkOperationLimit: parseInt(process.env.BULK_OPERATION_LIMIT || '1000'),
    cacheTtl: parseInt(process.env.INVENTORY_CACHE_TTL || '300'), // 5 minutes
    websocketEnabled: process.env.WEBSOCKET_ENABLED !== 'false',
    emailNotifications: process.env.EMAIL_NOTIFICATIONS !== 'false',
  },

  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: process.env.LOG_FORMAT || 'json',
  },

  elasticsearch: {
    nodes: process.env.ELASTICSEARCH_NODES?.split(',') || ['http://localhost:9200'],
    username: process.env.ELASTICSEARCH_USERNAME,
    password: process.env.ELASTICSEARCH_PASSWORD,
    maxRetries: parseInt(process.env.ELASTICSEARCH_MAX_RETRIES || '3'),
    requestTimeout: parseInt(process.env.ELASTICSEARCH_REQUEST_TIMEOUT || '30000'),
  },

  email: {
    host: process.env.EMAIL_HOST || '',
    port: parseInt(process.env.EMAIL_PORT || '587'),
    secure: process.env.EMAIL_SECURE === 'true',
    user: process.env.EMAIL_USER || '',
    pass: process.env.EMAIL_PASS || '',
    from: process.env.EMAIL_FROM || 'noreply@garhub.com',
    provider: (process.env.EMAIL_PROVIDER as any) || 'smtp',
  },

  monitoring: {
    enabled: process.env.MONITORING_ENABLED === 'true',
    endpoint: process.env.MONITORING_ENDPOINT,
    apiKey: process.env.MONITORING_API_KEY,
  },
};

export function validateConfig(config: InventoryConfig): void {
  const requiredVars = [
    { name: 'DATABASE_URL', value: config.database.url },
    { name: 'JWT_SECRET', value: config.jwt.secret },
    { name: 'REDIS_URL', value: config.redis.url },
  ];

  const missingVars = requiredVars.filter(varInfo => !varInfo.value);

  if (missingVars.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missingVars.map(v => v.name).join(', ')}`
    );
  }

  if (config.nodeEnv === 'production') {
    if (config.jwt.secret === 'dev-jwt-secret') {
      throw new Error('Production environment cannot use development JWT secret');
    }

    if (!config.database.sslEnabled) {
      console.warn('⚠️ Production database connection is not using SSL');
    }

    if (!config.redis.sslEnabled) {
      console.warn('⚠️ Production Redis connection is not using SSL');
    }
  }
}

export default config;