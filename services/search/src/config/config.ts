import dotenv from 'dotenv';

dotenv.config();

interface SearchConfig {
  port: number;
  nodeEnv: string;
  elasticsearch: {
    nodes: string[];
    username?: string;
    password?: string;
    maxRetries: number;
    requestTimeout: number;
    sniffOnStart: boolean;
    indexName: string;
  };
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
  search: {
    defaultLimit: number;
    maxLimit: number;
    cacheTtl: number;
    suggestionLimit: number;
    analyticsEnabled: boolean;
    arabicSupport: boolean;
    autoCompleteEnabled: boolean;
  };
  logging: {
    level: string;
    format: string;
  };
  monitoring: {
    enabled: boolean;
    endpoint?: string;
    apiKey?: string;
  };
}

const config: SearchConfig = {
  port: parseInt(process.env.PORT || '3004'),
  nodeEnv: process.env.NODE_ENV || 'development',

  elasticsearch: {
    nodes: process.env.ELASTICSEARCH_NODES?.split(',') || ['http://localhost:9200'],
    username: process.env.ELASTICSEARCH_USERNAME,
    password: process.env.ELASTICSEARCH_PASSWORD,
    maxRetries: parseInt(process.env.ELASTICSEARCH_MAX_RETRIES || '3'),
    requestTimeout: parseInt(process.env.ELASTICSEARCH_REQUEST_TIMEOUT || '30000'),
    sniffOnStart: process.env.ELASTICSEARCH_SNIFF_ON_START === 'true',
    indexName: process.env.ELASTICSEARCH_INDEX_NAME || 'garhub_search',
  },

  database: {
    url: process.env.DATABASE_URL || 'postgresql://localhost:5432/garhub',
    maxConnections: parseInt(process.env.DB_MAX_CONNECTIONS || '20'),
    connectionTimeout: parseInt(process.env.DB_CONNECTION_TIMEOUT || '10000'),
    sslEnabled: process.env.DB_SSL_ENABLED === 'true',
  },

  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
    keyPrefix: process.env.REDIS_KEY_PREFIX || 'garhub:search:',
    sslEnabled: process.env.REDIS_SSL_ENABLED === 'true',
    password: process.env.REDIS_PASSWORD,
  },

  jwt: {
    secret: process.env.JWT_SECRET || 'dev-jwt-secret',
    issuer: 'GarHub Search Service',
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
    max: parseInt(process.env.RATE_LIMIT_MAX || '500'), // Higher limit for search
  },

  search: {
    defaultLimit: parseInt(process.env.SEARCH_DEFAULT_LIMIT || '20'),
    maxLimit: parseInt(process.env.SEARCH_MAX_LIMIT || '100'),
    cacheTtl: parseInt(process.env.SEARCH_CACHE_TTL || '300'), // 5 minutes
    suggestionLimit: parseInt(process.env.SEARCH_SUGGESTION_LIMIT || '10'),
    analyticsEnabled: process.env.SEARCH_ANALYTICS_ENABLED !== 'false',
    arabicSupport: process.env.SEARCH_ARABIC_SUPPORT !== 'false',
    autoCompleteEnabled: process.env.SEARCH_AUTO_COMPLETE_ENABLED !== 'false',
  },

  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: process.env.LOG_FORMAT || 'json',
  },

  monitoring: {
    enabled: process.env.MONITORING_ENABLED === 'true',
    endpoint: process.env.MONITORING_ENDPOINT,
    apiKey: process.env.MONITORING_API_KEY,
  },
};

export function validateConfig(config: SearchConfig): void {
  const requiredVars = [
    { name: 'ELASTICSEARCH_NODES', value: config.elasticsearch.nodes },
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

    if (config.elasticsearch.nodes.some(node => node.includes('localhost'))) {
      console.warn('⚠️ Production environment using localhost Elasticsearch nodes');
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