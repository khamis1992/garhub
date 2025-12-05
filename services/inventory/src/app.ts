import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { v4 as uuidv4 } from 'uuid';
import { logger } from './config/logger';
import config, { validateConfig } from './config/config';
import { testDatabaseConnection, closeDatabasePool } from './config/database';
import { testRedisConnection, closeRedisClient } from './config/redis';
import inventoryRoutes from './routes/inventory';
import bulkRoutes from './routes/bulk';

class InventoryServiceApp {
  public app: express.Application;
  private server?: any;

  constructor() {
    this.app = express();
    this.initializeMiddlewares();
    this.initializeRoutes();
    this.initializeErrorHandling();
  }

  private initializeMiddlewares(): void {
    // Security middleware
    this.app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
        },
      },
    }));

    // CORS configuration
    this.app.use(cors({
      origin: config.cors.origins,
      credentials: config.cors.credentials,
      methods: config.cors.methods,
      allowedHeaders: config.cors.allowedHeaders,
    }));

    // Compression
    this.app.use(compression());

    // Rate limiting
    const limiter = rateLimit({
      windowMs: config.rateLimit.windowMs,
      max: config.rateLimit.max,
      message: {
        success: false,
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many requests from this IP, please try again later.',
        },
      },
      standardHeaders: true,
      legacyHeaders: false,
    });

    this.app.use(limiter);

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Request ID middleware
    this.app.use((req: any, res: any, next: any) => {
      req.id = req.headers['x-request-id'] || uuidv4();
      res.setHeader('X-Request-ID', req.id);
      next();
    });

    // Request logging
    this.app.use((req: any, res: any, next: any) => {
      const start = Date.now();

      res.on('finish', () => {
        const duration = Date.now() - start;
        const logLevel = res.statusCode >= 400 ? 'warn' : 'info';

        logger.log(logLevel, 'HTTP Request', {
          method: req.method,
          url: req.url,
          statusCode: res.statusCode,
          duration,
          userAgent: req.headers['user-agent'],
          ip: req.ip,
          requestId: req.id,
          userId: req.user?.userId,
          tenantId: req.user?.tenantId,
        });
      });

      next();
    });
  }

  private initializeRoutes(): void {
    // Health check endpoint
    this.app.get('/health', async (req, res) => {
      try {
        const [dbHealthy, redisHealthy] = await Promise.all([
          testDatabaseConnection(),
          testRedisConnection(),
        ]);

        const isHealthy = dbHealthy && redisHealthy;

        res.status(isHealthy ? 200 : 503).json({
          success: isHealthy,
          data: {
            status: isHealthy ? 'healthy' : 'unhealthy',
            timestamp: new Date().toISOString(),
            service: 'inventory-service',
            version: '1.0.0',
            checks: {
              database: dbHealthy ? 'healthy' : 'unhealthy',
              redis: redisHealthy ? 'healthy' : 'unhealthy',
            },
          },
        });
      } catch (error) {
        logger.error('Health check failed', { error: error.message });
        res.status(503).json({
          success: false,
          error: {
            code: 'HEALTH_CHECK_FAILED',
            message: 'Service health check failed',
          },
        });
      }
    });

    // API documentation endpoint
    this.app.get('/api', (req, res) => {
      res.json({
        success: true,
        data: {
          service: 'GarHub Inventory Service',
          version: '1.0.0',
          description: 'Advanced inventory management service for automotive parts marketplace',
          endpoints: {
            inventory: '/api/inventory',
            bulk: '/api/bulk',
            health: '/health',
            docs: '/api/docs',
          },
          documentation: 'https://docs.garhub.com/services/inventory',
        },
      });
    });

    // API routes
    this.app.use('/api/inventory', inventoryRoutes);
    this.app.use('/api/bulk', bulkRoutes);

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: `Route ${req.originalUrl} not found`,
        },
      });
    });
  }

  private initializeErrorHandling(): void {
    // Global error handler
    this.app.use((error: any, req: any, res: any, next: any) => {
      logger.error('Unhandled error', {
        error: error.message,
        stack: error.stack,
        url: req.url,
        method: req.method,
        requestId: req.id,
        userId: req.user?.userId,
      });

      // Don't expose internal errors in production
      const message = config.nodeEnv === 'production'
        ? 'Internal server error'
        : error.message;

      res.status(error.statusCode || 500).json({
        success: false,
        error: {
          code: error.code || 'INTERNAL_ERROR',
          message,
          ...(config.nodeEnv !== 'production' && { stack: error.stack }),
        },
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.id,
        },
      });
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Promise Rejection', {
        reason: reason.toString(),
        promise,
      });
    });

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception', {
        error: error.message,
        stack: error.stack,
      });

      // Graceful shutdown
      this.gracefulShutdown('SIGTERM');
    });

    // Handle termination signals
    process.on('SIGTERM', () => {
      logger.info('SIGTERM received, starting graceful shutdown');
      this.gracefulShutdown('SIGTERM');
    });

    process.on('SIGINT', () => {
      logger.info('SIGINT received, starting graceful shutdown');
      this.gracefulShutdown('SIGINT');
    });
  }

  public async start(): Promise<void> {
    try {
      // Validate configuration
      validateConfig(config);

      // Test database connection
      const dbHealthy = await testDatabaseConnection();
      if (!dbHealthy) {
        throw new Error('Database connection failed');
      }

      // Test Redis connection
      const redisHealthy = await testRedisConnection();
      if (!redisHealthy) {
        throw new Error('Redis connection failed');
      }

      // Start HTTP server
      this.server = this.app.listen(config.port, () => {
        logger.info('Inventory service started successfully', {
          port: config.port,
          nodeEnv: config.nodeEnv,
          database: 'connected',
          redis: 'connected',
        });
      });

      // Set server timeout
      this.server.timeout = 30000; // 30 seconds

    } catch (error) {
      logger.error('Failed to start inventory service', {
        error: error.message,
        stack: error.stack,
      });
      process.exit(1);
    }
  }

  private async gracefulShutdown(signal: string): Promise<void> {
    logger.info(`Graceful shutdown initiated by ${signal}`);

    try {
      // Stop accepting new connections
      if (this.server) {
        this.server.close(() => {
          logger.info('HTTP server closed');
        });
      }

      // Close database connections
      await closeDatabasePool();

      // Close Redis connection
      await closeRedisClient();

      logger.info('Graceful shutdown completed');
      process.exit(0);
    } catch (error) {
      logger.error('Error during graceful shutdown', {
        error: error.message,
        stack: error.stack,
      });
      process.exit(1);
    }
  }
}

export default InventoryServiceApp;