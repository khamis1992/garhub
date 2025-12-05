import dotenv from 'dotenv';
import { logger } from './logger';

// Load environment variables
dotenv.config();

export interface AnalyticsConfig {
  port: number;
  nodeEnv: string;
  service: {
    name: string;
    version: string;
    description: string;
  };
  database: {
    url: string;
    maxConnections: number;
    connectionTimeout: number;
    sslEnabled: boolean;
    pool: {
      min: number;
      max: number;
      idleTimeoutMillis: number;
    };
  };
  redis: {
    url: string;
    keyPrefix: string;
    sslEnabled: boolean;
    password?: string;
    analytics: {
      cacheTTL: number;
      realTimeTTL: number;
      reportCacheTTL: number;
    };
  };
  elasticsearch: {
    node: string;
    auth?: {
      username: string;
      password: string;
    };
    index: {
      prefix: string;
      analytics: string;
      events: string;
      reports: string;
    };
  };
  websocket: {
    port: number;
    cors: {
      origin: string[];
      credentials: boolean;
    };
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
    skipSuccessfulRequests: boolean;
  };
  analytics: {
    batchSize: number;
    flushInterval: number;
    retention: {
      events: number; // days
      reports: number; // days
      aggregates: number; // days
    };
    aggregation: {
      intervals: string[];
      levels: string[];
    };
  };
  reporting: {
    maxReportSize: number;
    maxExportRows: number;
    supportedFormats: string[];
    scheduledReports: {
      enabled: boolean;
      maxConcurrent: number;
      retryAttempts: number;
    };
    delivery: {
      email: {
        enabled: boolean;
        maxAttachments: number;
        maxAttachmentSize: number;
      };
      sms: {
        enabled: boolean;
        provider: string;
      };
    };
  };
  caching: {
    enabled: boolean;
    strategies: {
      dashboard: string;
      reports: string;
      realTime: string;
    };
    ttl: {
      dashboard: number;
      reports: number;
      realTime: number;
    };
  };
  logging: {
    level: string;
    format: string;
    analytics: boolean;
    performance: boolean;
  };
  monitoring: {
    enabled: boolean;
    endpoint?: string;
    apiKey?: string;
    metrics: {
      enabled: boolean;
      interval: number;
    };
  };
  security: {
    accessControl: {
      enabled: boolean;
      defaultRole: string;
      adminRoles: string[];
    };
    encryption: {
      algorithm: string;
      keyLength: number;
    };
    audit: {
      enabled: boolean;
      retention: number; // days
    };
  };
}

// AWS Secrets Manager integration
async function getSecretFromAWS(secretName: string): Promise<any> {
  if (process.env.NODE_ENV !== 'production' || !process.env.AWS_SECRETS_MANAGER_ENABLED) {
    return null;
  }

  try {
    const AWS = require('aws-sdk');
    const secretsManager = new AWS.SecretsManager({
      region: process.env.AWS_REGION || 'us-east-1',
    });

    const data = await secretsManager.getSecretValue({ SecretId: secretName }).promise();

    if ('SecretString' in data) {
      return JSON.parse(data.SecretString as string);
    }

    return null;
  } catch (error) {
    logger.error('Failed to retrieve secret from AWS Secrets Manager', {
      secretName,
      error: error.message,
    });
    throw new Error('Secrets Manager access failed');
  }
}

// Load secrets with fallback to environment variables
async function loadSecrets(): Promise<any> {
  try {
    const secrets = await getSecretFromAWS(process.env.AWS_SECRET_NAME || 'garhub/analytics/secrets');

    if (secrets) {
      logger.info('Loaded secrets from AWS Secrets Manager');
      return secrets;
    }
  } catch (error) {
    logger.warn('Failed to load secrets from AWS, using environment variables', {
      error: error.message,
    });
  }

  return null;
}

// Initialize config with secrets
let secretsLoaded = false;
const config: AnalyticsConfig = {
  port: parseInt(process.env.ANALYTICS_PORT || '3008'),
  nodeEnv: process.env.NODE_ENV || 'development',

  service: {
    name: 'GarHub Analytics Service',
    version: '1.0.0',
    description: 'Business Intelligence and Performance Analytics for GarHub',
  },

  database: {
    url: process.env.DATABASE_URL || '',
    maxConnections: parseInt(process.env.DB_MAX_CONNECTIONS || '20'),
    connectionTimeout: parseInt(process.env.DB_CONNECTION_TIMEOUT || '10000'),
    sslEnabled: process.env.DB_SSL_ENABLED === 'true',
    pool: {
      min: parseInt(process.env.DB_POOL_MIN || '5'),
      max: parseInt(process.env.DB_POOL_MAX || '20'),
      idleTimeoutMillis: parseInt(process.env.DB_POOL_IDLE_TIMEOUT || '30000'),
    },
  },

  redis: {
    url: process.env.REDIS_URL || '',
    keyPrefix: process.env.REDIS_KEY_PREFIX || 'garhub:analytics:',
    sslEnabled: process.env.REDIS_SSL_ENABLED === 'true',
    password: process.env.REDIS_PASSWORD,
    analytics: {
      cacheTTL: parseInt(process.env.REDIS_ANALYTICS_CACHE_TTL || '3600'), // 1 hour
      realTimeTTL: parseInt(process.env.REDIS_REALTIME_TTL || '60'), // 1 minute
      reportCacheTTL: parseInt(process.env.REDIS_REPORT_CACHE_TTL || '1800'), // 30 minutes
    },
  },

  elasticsearch: {
    node: process.env.ELASTICSEARCH_NODE || 'http://localhost:9200',
    auth: process.env.ELASTICSEARCH_USERNAME ? {
      username: process.env.ELASTICSEARCH_USERNAME,
      password: process.env.ELASTICSEARCH_PASSWORD || '',
    } : undefined,
    index: {
      prefix: process.env.ELASTICSEARCH_INDEX_PREFIX || 'garhub',
      analytics: process.env.ELASTICSEARCH_INDEX_ANALYTICS || 'analytics',
      events: process.env.ELASTICSEARCH_INDEX_EVENTS || 'events',
      reports: process.env.ELASTICSEARCH_INDEX_REPORTS || 'reports',
    },
  },

  websocket: {
    port: parseInt(process.env.WEBSOCKET_PORT || '3009'),
    cors: {
      origin: process.env.WS_CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
      credentials: true,
    },
  },

  jwt: {
    secret: '', // Will be loaded from secrets
    issuer: 'GarHub Analytics Service',
    audience: 'GarHub Automotive Parts Marketplace',
    algorithm: 'HS256',
  },

  cors: {
    origins: process.env.CORS_ORIGINS?.split(',') || ['http://localhost:3000'],
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'X-CSRF-Token'],
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'), // 15 minutes
    max: parseInt(process.env.RATE_LIMIT_MAX || '200'),
    skipSuccessfulRequests: true,
  },

  analytics: {
    batchSize: parseInt(process.env.ANALYTICS_BATCH_SIZE || '1000'),
    flushInterval: parseInt(process.env.ANALYTICS_FLUSH_INTERVAL || '5000'), // 5 seconds
    retention: {
      events: parseInt(process.env.ANALYTICS_EVENTS_RETENTION || '90'), // 90 days
      reports: parseInt(process.env.ANALYTICS_REPORTS_RETENTION || '365'), // 1 year
      aggregates: parseInt(process.env.ANALYTICS_AGGREGATES_RETENTION || '730'), // 2 years
    },
    aggregation: {
      intervals: ['hour', 'day', 'week', 'month', 'quarter', 'year'],
      levels: ['user', 'tenant', 'category', 'brand', 'global'],
    },
  },

  reporting: {
    maxReportSize: parseInt(process.env.REPORT_MAX_SIZE || '104857600'), // 100MB
    maxExportRows: parseInt(process.env.REPORT_MAX_EXPORT_ROWS || '1000000'),
    supportedFormats: ['json', 'csv', 'xlsx', 'pdf'],
    scheduledReports: {
      enabled: process.env.SCHEDULED_REPORTS_ENABLED !== 'false',
      maxConcurrent: parseInt(process.env.SCHEDULED_REPORTS_MAX_CONCURRENT || '10'),
      retryAttempts: parseInt(process.env.SCHEDULED_REPORTS_RETRY_ATTEMPTS || '3'),
    },
    delivery: {
      email: {
        enabled: process.env.REPORT_EMAIL_DELIVERY_ENABLED !== 'false',
        maxAttachments: parseInt(process.env.REPORT_EMAIL_MAX_ATTACHMENTS || '5'),
        maxAttachmentSize: parseInt(process.env.REPORT_EMAIL_MAX_ATTACHMENT_SIZE || '25165824'), // 24MB
      },
      sms: {
        enabled: process.env.REPORT_SMS_DELIVERY_ENABLED === 'true',
        provider: process.env.SMS_PROVIDER || 'twilio',
      },
    },
  },

  caching: {
    enabled: process.env.CACHING_ENABLED !== 'false',
    strategies: {
      dashboard: process.env.CACHING_STRATEGY_DASHBOARD || 'redis',
      reports: process.env.CACHING_STRATEGY_REPORTS || 'redis',
      realTime: process.env.CACHING_STRATEGY_REALTIME || 'memory',
    },
    ttl: {
      dashboard: parseInt(process.env.CACHING_TTL_DASHBOARD || '300'), // 5 minutes
      reports: parseInt(process.env.CACHING_TTL_REPORTS || '1800'), // 30 minutes
      realTime: parseInt(process.env.CACHING_TTL_REALTIME || '30'), // 30 seconds
    },
  },

  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: process.env.LOG_FORMAT || 'json',
    analytics: process.env.LOG_ANALYTICS !== 'false',
    performance: process.env.LOG_PERFORMANCE === 'true',
  },

  monitoring: {
    enabled: process.env.MONITORING_ENABLED === 'true',
    endpoint: process.env.MONITORING_ENDPOINT,
    apiKey: process.env.MONITORING_API_KEY,
    metrics: {
      enabled: process.env.METRICS_ENABLED !== 'false',
      interval: parseInt(process.env.METRICS_INTERVAL || '60000'), // 1 minute
    },
  },

  security: {
    accessControl: {
      enabled: process.env.ACCESS_CONTROL_ENABLED !== 'false',
      defaultRole: process.env.ACCESS_CONTROL_DEFAULT_ROLE || 'user',
      adminRoles: process.env.ACCESS_CONTROL_ADMIN_ROLES?.split(',') || ['admin', 'super_admin'],
    },
    encryption: {
      algorithm: process.env.ENCRYPTION_ALGORITHM || 'aes-256-gcm',
      keyLength: parseInt(process.env.ENCRYPTION_KEY_LENGTH || '32'),
    },
    audit: {
      enabled: process.env.SECURITY_AUDIT_ENABLED !== 'false',
      retention: parseInt(process.env.SECURITY_AUDIT_RETENTION || '2555'), // 7 years
    },
  },
};

// Initialize secrets asynchronously
export async function initializeConfig(): Promise<AnalyticsConfig> {
  if (secretsLoaded) {
    return config;
  }

  try {
    const secrets = await loadSecrets();

    if (secrets) {
      // Load JWT secrets
      config.jwt.secret = secrets.JWT_SECRET || '';

      // Load database credentials
      if (secrets.DATABASE_URL) config.database.url = secrets.DATABASE_URL;

      // Load Redis credentials
      if (secrets.REDIS_URL) config.redis.url = secrets.REDIS_URL;
      if (secrets.REDIS_PASSWORD) config.redis.password = secrets.REDIS_PASSWORD;

      // Load Elasticsearch credentials
      if (secrets.ELASTICSEARCH_NODE) config.elasticsearch.node = secrets.ELASTICSEARCH_NODE;
      if (secrets.ELASTICSEARCH_USERNAME) config.elasticsearch.auth = {
        username: secrets.ELASTICSEARCH_USERNAME,
        password: secrets.ELASTICSEARCH_PASSWORD || '',
      };

      // Load monitoring credentials
      if (secrets.MONITORING_API_KEY) config.monitoring.apiKey = secrets.MONITORING_API_KEY;
      if (secrets.MONITORING_ENDPOINT) config.monitoring.endpoint = secrets.MONITORING_ENDPOINT;
    } else {
      // Fallback to environment variables for development
      config.jwt.secret = process.env.JWT_SECRET || '';

      if (config.nodeEnv === 'development' && !config.jwt.secret) {
        logger.warn('Using development JWT secrets - NOT FOR PRODUCTION USE');
        config.jwt.secret = 'dev-jwt-secret-key-change-in-production';
      }
    }

    secretsLoaded = true;
    return config;
  } catch (error) {
    logger.error('Failed to initialize configuration', {
      error: error.message,
    });
    throw error;
  }
}

// Validate required configuration
export function validateConfig(config: AnalyticsConfig): void {
  const requiredVars = [
    { name: 'DATABASE_URL', value: config.database.url },
    { name: 'REDIS_URL', value: config.redis.url },
    { name: 'JWT_SECRET', value: config.jwt.secret },
  ];

  const missingVars = requiredVars.filter(varInfo => !varInfo.value);

  if (missingVars.length > 0) {
    throw new Error(
      `Missing required configuration: ${missingVars.map(v => v.name).join(', ')}`
    );
  }

  // Validate JWT secret strength
  if (config.jwt.secret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long');
  }

  // Production-specific validations
  if (config.nodeEnv === 'production') {
    if (config.jwt.secret.includes('dev-')) {
      throw new Error('Production environment cannot use development JWT secrets');
    }

    if (!config.database.sslEnabled) {
      logger.warn('Production database connection is not using SSL');
    }

    if (!config.redis.sslEnabled) {
      logger.warn('Production Redis connection is not using SSL');
    }
  }
}

// Export configuration getter
export async function getConfig(): Promise<AnalyticsConfig> {
  const config = await initializeConfig();
  validateConfig(config);
  return config;
}

export default config;