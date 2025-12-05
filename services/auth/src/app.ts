import express from 'express';
import cors from 'cors';
import compression from 'compression';
import { getConfig } from './config/config';
import { logger, stream } from './config/logger';
import { errorHandler } from '@shared/middleware/errorHandler';
import morgan from 'morgan';
import authRoutes from './routes/auth';
import securityMiddleware from './middleware/security';

const app = express();

// Initialize configuration asynchronously
let configLoaded = false;

// Middleware that ensures config is loaded
app.use(async (req, res, next) => {
  if (!configLoaded) {
    try {
      await getConfig();
      configLoaded = true;
      logger.info('Configuration loaded successfully');
    } catch (error) {
      logger.error('Failed to load configuration', { error: error.message });
      return res.status(500).json({
        success: false,
        error: {
          code: 'CONFIG_ERROR',
          message: 'Server configuration error',
        },
        meta: {
          timestamp: new Date().toISOString(),
        },
      });
    }
  }
  next();
});

// Security middleware (comprehensive)
app.use(securityMiddleware.securityHeaders);
app.use(securityMiddleware.validateRequest);
app.use(securityMiddleware.ipSecurityCheck);
app.use(securityMiddleware.sanitizeInputs);
app.use(securityMiddleware.securityLogger);

// General middleware
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// CORS configuration (secure)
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

// Health check endpoint (enhanced with security)
app.get('/health', async (req, res) => {
  try {
    const config = await getConfig();
    const { db } = require('@shared/config/database');
    const { cache } = require('@shared/config/redis');

    // Check database health
    const dbHealth = await db.healthCheck();

    // Check Redis health
    const redisHealth = await cache.healthCheck();

    // Check configuration health
    const configHealth = {
      status: 'healthy',
      secretsConfigured: !!(config.jwt.secret && config.jwt.refreshSecret),
      emailConfigured: !!(config.email.host && config.email.user && config.email.pass),
    };

    const isHealthy =
      dbHealth.status === 'healthy' &&
      redisHealth.status === 'healthy' &&
      configHealth.secretsConfigured;

    res.status(isHealthy ? 200 : 503).json({
      status: isHealthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      service: 'auth-service',
      version: '1.0.0',
      environment: config.nodeEnv,
      security: {
        rateLimitingEnabled: true,
        securityHeadersEnabled: true,
        accountLockoutEnabled: true,
        emailVerificationRequired: config.security.emailVerification.required,
        mfaEnabled: config.security.mfa.enabled,
      },
      checks: {
        database: dbHealth,
        redis: redisHealth,
        configuration: configHealth,
      },
    });
  } catch (error) {
    logger.error('Health check failed', { error: error.message });
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      service: 'auth-service',
      version: '1.0.0',
      environment: process.env.NODE_ENV || 'unknown',
      error: 'Health check failed',
    });
  }
});

// API routes
app.use('/api/v1/auth', authRoutes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'GarHub Authentication Service',
    version: '1.0.0',
    status: 'running',
    timestamp: new Date().toISOString(),
  });
});

// API documentation endpoint
app.get('/api/docs', (req, res) => {
  res.json({
    name: 'GarHub Authentication API',
    version: '1.0.0',
    description: 'Authentication service for GarHub automotive parts marketplace',
    endpoints: {
      'POST /api/v1/auth/register': 'Register a new user',
      'POST /api/v1/auth/login': 'User login',
      'POST /api/v1/auth/refresh': 'Refresh access token',
      'POST /api/v1/auth/logout': 'User logout',
      'POST /api/v1/auth/logout-all': 'Logout from all devices',
      'GET /api/v1/auth/validate': 'Validate access token',
      'GET /api/v1/auth/me': 'Get current user info',
    },
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Route not found',
    },
    meta: {
      timestamp: new Date().toISOString(),
      requestId: req.headers['x-request-id'],
    },
  });
});

// Error handling middleware (must be last)
app.use(errorHandler);

export default app;