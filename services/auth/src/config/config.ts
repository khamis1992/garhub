import dotenv from 'dotenv';
import { logger } from './logger';

// Load environment variables
dotenv.config();

interface Config {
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
    refreshSecret: string;
    expiresIn: string;
    refreshExpiresIn: string;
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
  security: {
    bcryptRounds: number;
    maxLoginAttempts: number;
    lockoutDuration: number;
    passwordPolicy: {
      minLength: number;
      maxLength: number;
      requireUppercase: boolean;
      requireLowercase: boolean;
      requireNumbers: boolean;
      requireSpecialChars: boolean;
      historyCount: number;
      expiryDays: number;
    };
    session: {
      timeout: number;
      maxConcurrent: number;
    };
    mfa: {
      enabled: boolean;
      issuer: string;
      window: number;
    };
    emailVerification: {
      required: boolean;
      tokenExpiry: number;
    };
    passwordReset: {
      tokenExpiry: number;
      maxAttempts: number;
    };
  };
  logging: {
    level: string;
    format: string;
    securityEvents: boolean;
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
  aws: {
    region: string;
    secretsManager: {
      enabled: boolean;
      secretName: string;
    };
    ses?: {
      region: string;
      accessKeyId: string;
      secretAccessKey: string;
    };
  };
  monitoring: {
    enabled: boolean;
    endpoint?: string;
    apiKey?: string;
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
    const secrets = await getSecretFromAWS(process.env.AWS_SECRET_NAME || 'garhub/auth/secrets');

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
const config: Config = {
  port: parseInt(process.env.PORT || '3001'),
  nodeEnv: process.env.NODE_ENV || 'development',

  database: {
    url: process.env.DATABASE_URL || '',
    maxConnections: parseInt(process.env.DB_MAX_CONNECTIONS || '20'),
    connectionTimeout: parseInt(process.env.DB_CONNECTION_TIMEOUT || '10000'),
    sslEnabled: process.env.DB_SSL_ENABLED === 'true',
  },

  redis: {
    url: process.env.REDIS_URL || '',
    keyPrefix: process.env.REDIS_KEY_PREFIX || 'garhub:auth:',
    sslEnabled: process.env.REDIS_SSL_ENABLED === 'true',
    password: process.env.REDIS_PASSWORD,
  },

  jwt: {
    secret: '', // Will be loaded from secrets
    refreshSecret: '', // Will be loaded from secrets
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
    issuer: 'GarHub Auth Service',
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
    max: parseInt(process.env.RATE_LIMIT_MAX || '100'),
    skipSuccessfulRequests: true,
  },

  security: {
    bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || '12'),
    maxLoginAttempts: parseInt(process.env.MAX_LOGIN_ATTEMPTS || '5'),
    lockoutDuration: parseInt(process.env.LOCKOUT_DURATION || '900000'), // 15 minutes
    passwordPolicy: {
      minLength: parseInt(process.env.PASSWORD_MIN_LENGTH || '12'),
      maxLength: parseInt(process.env.PASSWORD_MAX_LENGTH || '128'),
      requireUppercase: process.env.PASSWORD_REQUIRE_UPPERCASE !== 'false',
      requireLowercase: process.env.PASSWORD_REQUIRE_LOWERCASE !== 'false',
      requireNumbers: process.env.PASSWORD_REQUIRE_NUMBERS !== 'false',
      requireSpecialChars: process.env.PASSWORD_REQUIRE_SPECIAL !== 'false',
      historyCount: parseInt(process.env.PASSWORD_HISTORY_COUNT || '5'),
      expiryDays: parseInt(process.env.PASSWORD_EXPIRY_DAYS || '90'),
    },
    session: {
      timeout: parseInt(process.env.SESSION_TIMEOUT || '1800000'), // 30 minutes
      maxConcurrent: parseInt(process.env.MAX_CONCURRENT_SESSIONS || '5'),
    },
    mfa: {
      enabled: process.env.MFA_ENABLED === 'true',
      issuer: 'GarHub Automotive',
      window: parseInt(process.env.MFA_WINDOW || '2'),
    },
    emailVerification: {
      required: process.env.EMAIL_VERIFICATION_REQUIRED !== 'false',
      tokenExpiry: parseInt(process.env.EMAIL_VERIFICATION_TOKEN_EXPIRY || '86400000'), // 24 hours
    },
    passwordReset: {
      tokenExpiry: parseInt(process.env.PASSWORD_RESET_TOKEN_EXPIRY || '3600000'), // 1 hour
      maxAttempts: parseInt(process.env.PASSWORD_RESET_MAX_ATTEMPTS || '3'),
    },
  },

  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: process.env.LOG_FORMAT || 'json',
    securityEvents: process.env.SECURITY_EVENTS_ENABLED !== 'false',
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

  aws: {
    region: process.env.AWS_REGION || 'us-east-1',
    secretsManager: {
      enabled: process.env.AWS_SECRETS_MANAGER_ENABLED === 'true',
      secretName: process.env.AWS_SECRET_NAME || 'garhub/auth/secrets',
    },
    ses: process.env.EMAIL_PROVIDER === 'ses' ? {
      region: process.env.AWS_SES_REGION || process.env.AWS_REGION || 'us-east-1',
      accessKeyId: process.env.AWS_SES_ACCESS_KEY_ID || '',
      secretAccessKey: process.env.AWS_SES_SECRET_ACCESS_KEY || '',
    } : undefined,
  },

  monitoring: {
    enabled: process.env.MONITORING_ENABLED === 'true',
    endpoint: process.env.MONITORING_ENDPOINT,
    apiKey: process.env.MONITORING_API_KEY,
  },
};

// Initialize secrets asynchronously
export async function initializeConfig(): Promise<Config> {
  if (secretsLoaded) {
    return config;
  }

  try {
    const secrets = await loadSecrets();

    if (secrets) {
      // Load JWT secrets from AWS Secrets Manager
      config.jwt.secret = secrets.JWT_SECRET || '';
      config.jwt.refreshSecret = secrets.JWT_REFRESH_SECRET || '';

      // Load email credentials
      if (secrets.EMAIL_HOST) config.email.host = secrets.EMAIL_HOST;
      if (secrets.EMAIL_USER) config.email.user = secrets.EMAIL_USER;
      if (secrets.EMAIL_PASS) config.email.pass = secrets.EMAIL_PASS;

      // Load database credentials
      if (secrets.DATABASE_URL) config.database.url = secrets.DATABASE_URL;

      // Load Redis credentials
      if (secrets.REDIS_URL) config.redis.url = secrets.REDIS_URL;
      if (secrets.REDIS_PASSWORD) config.redis.password = secrets.REDIS_PASSWORD;

      // Load monitoring credentials
      if (secrets.MONITORING_API_KEY) config.monitoring.apiKey = secrets.MONITORING_API_KEY;
      if (secrets.MONITORING_ENDPOINT) config.monitoring.endpoint = secrets.MONITORING_ENDPOINT;
    } else {
      // Fallback to environment variables for development
      config.jwt.secret = process.env.JWT_SECRET || '';
      config.jwt.refreshSecret = process.env.JWT_REFRESH_SECRET || '';

      if (config.nodeEnv === 'development' && (!config.jwt.secret || !config.jwt.refreshSecret)) {
        logger.warn('Using development JWT secrets - NOT FOR PRODUCTION USE');
        config.jwt.secret = 'dev-jwt-secret-key-change-in-production';
        config.jwt.refreshSecret = 'dev-jwt-refresh-secret-change-in-production';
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

// Validate required environment variables and secrets
export function validateConfig(config: Config): void {
  const requiredVars = [
    { name: 'JWT_SECRET', value: config.jwt.secret },
    { name: 'JWT_REFRESH_SECRET', value: config.jwt.refreshSecret },
  ];

  const missingVars = requiredVars.filter(varInfo => !varInfo.value);

  if (missingVars.length > 0) {
    throw new Error(
      `Missing required secrets: ${missingVars.map(v => v.name).join(', ')}. ` +
      'Please configure AWS Secrets Manager or set environment variables.'
    );
  }

  // Validate JWT secrets strength
  if (config.jwt.secret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters long');
  }

  if (config.jwt.refreshSecret.length < 32) {
    throw new Error('JWT_REFRESH_SECRET must be at least 32 characters long');
  }

  // Production-specific validations
  if (config.nodeEnv === 'production') {
    const productionRequired = [
      { name: 'DATABASE_URL', value: config.database.url },
      { name: 'REDIS_URL', value: config.redis.url },
      { name: 'EMAIL_HOST', value: config.email.host },
      { name: 'EMAIL_USER', value: config.email.user },
      { name: 'EMAIL_PASS', value: config.email.pass },
    ];

    const missingProduction = productionRequired.filter(varInfo => !varInfo.value);

    if (missingProduction.length > 0) {
      throw new Error(
        `Production environment missing required configuration: ${missingProduction.map(v => v.name).join(', ')}`
      );
    }

    // Security checks for production
    if (config.jwt.secret.includes('dev-') || config.jwt.refreshSecret.includes('dev-')) {
      throw new Error('Production environment cannot use development JWT secrets');
    }

    if (!config.database.sslEnabled) {
      logger.warn('Production database connection is not using SSL - this is not recommended');
    }

    if (!config.redis.sslEnabled) {
      logger.warn('Production Redis connection is not using SSL - this is not recommended');
    }
  }
}

// Export configuration getter that ensures initialization
export async function getConfig(): Promise<Config> {
  const config = await initializeConfig();
  validateConfig(config);
  return config;
}

// For backward compatibility, export default (will be initialized asynchronously)
export default config;