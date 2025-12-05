import express from 'express';
import cors from 'cors';
import compression from 'compression';
import helmet from 'helmet';
import { getConfig } from './config/config';
import { logger, stream } from './config/logger';
import { errorHandler } from '@shared/middleware/errorHandler';
import morgan from 'morgan';
import analyticsRoutes from './routes/analytics';
import securityMiddleware from './middleware/security';
import { initializeWebSocket } from './services/WebSocketService';

const app = express();

// Initialize configuration asynchronously
let configLoaded = false;

// Middleware that ensures config is loaded
app.use(async (req, res, next) => {
  if (!configLoaded) {
    try {
      await getConfig();
      configLoaded = true;
      logger.info('Analytics service configuration loaded successfully');
    } catch (error) {
      logger.error('Failed to load analytics service configuration', { error: error.message });
      return res.status(500).json({
        success: false,
        error: {
          code: 'CONFIG_ERROR',
          message: 'Analytics service configuration error',
        },
        meta: {
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
  next();
});

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      imgSrc: ["'self'", "data:", "https:"],
      scriptSrc: ["'self'"],
      connectSrc: ["'self'", "wss:", "https:"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

app.use(securityMiddleware.securityHeaders);
app.use(securityMiddleware.validateRequest);
app.use(securityMiddleware.ipSecurityCheck);
app.use(securityMiddleware.sanitizeInputs);
app.use(securityMiddleware.securityLogger);

// General middleware
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// CORS configuration
app.use(async (req, res, next) => {
  const config = await getConfig();
  cors({
    origin: config.cors.origins,
    credentials: config.cors.credentials,
    methods: config.cors.methods,
    allowedHeaders: config.cors.allowedHeaders,
  })(req, res, next);
});

// Request logging
app.use(async (req, res, next) => {
  const config = await getConfig();
  morgan(config.logging.format, { stream })(req, res, next);
});

// Request ID middleware
app.use((req, res, next) => {
  req.headers['x-request-id'] = req.headers['x-request-id'] ||
    Math.random().toString(36).substring(2, 15);
  next();
});

// Health check endpoint (enhanced with comprehensive analytics service health)
app.get('/health', async (req, res) => {
  try {
    const config = await getConfig();
    const { db } = require('./config/database');

    // Check database health
    const dbHealth = await db.healthCheck();

    // Check Redis health
    const redisHealth = await checkRedisHealth(config);

    // Check Elasticsearch health
    const esHealth = await checkElasticsearchHealth(config);

    // Check configuration health
    const configHealth = {
      status: 'healthy',
      elasticsearchConfigured: !!(config.elasticsearch.node),
      websocketPortConfigured: !!config.websocket.port,
      analyticsRetentionConfigured: !!config.analytics.retention,
    };

    // Check service-specific metrics
    const serviceMetrics = await getServiceMetrics();

    const isHealthy =
      dbHealth.status === 'healthy' &&
      redisHealth.status === 'healthy' &&
      esHealth.status === 'healthy' &&
      configHealth.elasticsearchConfigured;

    res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      service: 'analytics-service',
      version: '1.0.0',
      environment: config.nodeEnv,
      analytics: {
        realtimeMetricsEnabled: true,
        elasticsearchIndexing: esHealth.status === 'healthy',
        websocketsEnabled: true,
        cachingEnabled: config.caching.enabled,
      },
      checks: {
        database: dbHealth,
        redis: redisHealth,
        elasticsearch: esHealth,
        configuration: configHealth,
        metrics: serviceMetrics,
      },
    });
  } catch (error) {
    logger.error('Analytics service health check failed', { error: error.message });
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      service: 'analytics-service',
      version: '1.0.0',
      environment: process.env.NODE_ENV || 'unknown',
      error: 'Health check failed',
    });
  }
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'GarHub Analytics Service',
    version: '1.0.0',
    status: 'running',
    description: 'Business Intelligence and Performance Analytics for GarHub',
    capabilities: [
      'Real-time analytics',
      'Sales analytics',
      'Customer behavior tracking',
      'Performance monitoring',
      'Predictive analytics',
      'Executive dashboards',
    ],
    timestamp: new Date().toISOString(),
  });
});

// API documentation endpoint
app.get('/api/docs', (req, res) => {
  res.json({
    name: 'GarHub Analytics API',
    version: '1.0.0',
    description: 'Business Intelligence and Performance Analytics API for GarHub',
    endpoints: {
      'POST /api/v1/analytics/events': 'Track analytics event',
      'POST /api/v1/analytics/events/batch': 'Track multiple analytics events',
      'GET /api/v1/analytics/events': 'Get analytics events with filters',
      'GET /api/v1/analytics/events/aggregations': 'Get event aggregations',
      'GET /api/v1/analytics/realtime': 'Get real-time metrics',
      'GET /api/v1/analytics/user-journey/:user_id': 'Get user journey analytics',
      'GET /api/v1/analytics/funnel/:funnel_name': 'Get funnel analysis',
      'GET /api/v1/analytics/performance': 'Get performance metrics',
      'GET /api/v1/analytics/search': 'Search analytics events',
      'GET /api/v1/analytics/sales': 'Get comprehensive sales analytics',
      'GET /api/v1/analytics/dashboard/executive': 'Get executive dashboard metrics',
      'GET /api/v1/analytics/products/top': 'Get top performing products',
      'GET /api/v1/analytics/customers': 'Get customer analytics',
      'GET /api/v1/analytics/regional': 'Get regional analytics',
      'GET /api/v1/analytics/trends': 'Get sales trends',
      'GET /api/v1/analytics/forecast': 'Generate sales forecast',
      'POST /api/v1/analytics/cleanup': 'Cleanup old analytics data (admin only)',
    },
    websocket: {
      endpoint: `ws://localhost:${process.env.WEBSOCKET_PORT || 3009}`,
      events: [
        'realtime_metrics',
        'dashboard_updates',
        'alert_notifications',
        'report_completion',
      ],
    },
  });
});

// API routes
app.use('/api/v1/analytics', analyticsRoutes);

// WebSocket endpoint info
app.get('/api/websocket', (req, res) => {
  res.json({
    websocket: {
      port: process.env.WEBSOCKET_PORT || 3009,
      endpoint: `ws://localhost:${process.env.WEBSOCKET_PORT || 3009}`,
      authentication: 'JWT token required in query parameter or header',
      events: {
        realtime_metrics: 'Real-time analytics metrics',
        dashboard_updates: 'Dashboard data updates',
        alert_notifications: 'System alerts and notifications',
        report_completion: 'Report generation completion notifications',
      },
      message_format: {
        type: 'Event type',
        data: 'Event data payload',
        timestamp: 'ISO 8601 timestamp',
        channel: 'Optional channel for routing',
      },
    },
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Analytics endpoint not found',
    },
    meta: {
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'],
      path: req.originalUrl,
    },
  });
});

// Error handling middleware (must be last)
app.use(errorHandler);

// Helper functions for health check
async function checkRedisHealth(config: any): Promise<any> {
  try {
    const Redis = require('ioredis');
    const redis = new Redis(config.redis.url, {
      ssl: config.redis.sslEnabled,
      password: config.redis.password,
      maxRetriesPerRequest: 1,
    });

    await redis.ping();
    await redis.quit();

    return {
      status: 'healthy',
      connected: true,
      sslEnabled: config.redis.sslEnabled,
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error.message,
      connected: false,
    };
  }
}

async function checkElasticsearchHealth(config: any): Promise<any> {
  try {
    const { Client } = require('elasticsearch');
    const client = new Client({
      node: config.elasticsearch.node,
      auth: config.elasticsearch.auth,
    });

    const health = await client.cluster.health();
    await client.close();

    return {
      status: health.body.status === 'green' ? 'healthy' : 'degraded',
      cluster_status: health.body.status,
      nodes: health.body.number_of_nodes,
      connected: true,
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error.message,
      connected: false,
    };
  }
}

async function getServiceMetrics(): Promise<any> {
  try {
    const { performanceMonitor } = require('./config/logger');

    return {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      cpu: process.cpuUsage(),
      timestamp: new Date().toISOString(),
    };
  } catch (error) {
    return {
      status: 'error',
      error: error.message,
    };
  }
}

// Initialize WebSocket server
let io: any;

export async function initializeWebSocketServer() {
  try {
    const config = await getConfig();
    io = await initializeWebSocket(config);

    logger.info('WebSocket server initialized successfully', {
      port: config.websocket.port,
    });

    return io;
  } catch (error) {
    logger.error('Failed to initialize WebSocket server', { error: error.message });
    throw error;
  }
}

export function getWebSocketServer() {
  return io;
}

export default app;