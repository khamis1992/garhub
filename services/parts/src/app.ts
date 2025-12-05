import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import { config } from './config/config';
import { partsDb } from './config/database';
import {
  PartsService,
  ImageService,
  CompatibilityService,
  BulkOperationsService
} from './services';
import {
  PartsController,
  BulkOperationsController
} from './controllers';
import partsRouter from './routes/parts';
import bulkRouter from './routes/bulk';
import { errorHandler } from '@garhub/shared/middleware/errorHandler';

class PartsApp {
  public app: express.Application;
  private partsController: PartsController;
  private bulkController: BulkOperationsController;

  constructor() {
    this.app = express();
    this.initializeServices();
    this.initializeControllers();
    this.initializeMiddlewares();
    this.initializeRoutes();
    this.initializeErrorHandling();
  }

  private initializeServices(): void {
    // Initialize database
    this.testDatabaseConnection();

    // Initialize services
    const partsService = new PartsService(partsDb);
    const imageService = new ImageService(partsDb);
    const compatibilityService = new CompatibilityService(partsDb);
    const bulkOperationsService = new BulkOperationsService(partsDb);

    // Initialize controllers with injected services
    this.partsController = new PartsController(
      partsService,
      imageService,
      compatibilityService,
      bulkOperationsService
    );

    this.bulkController = new BulkOperationsController(bulkOperationsService);
  }

  private initializeControllers(): void {
    // Inject controllers into routes
    const { setPartsController } = require('./routes/parts');
    const { setBulkController } = require('./routes/bulk');

    setPartsController(this.partsController);
    setBulkController(this.bulkController);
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
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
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

    this.app.use('/api/', limiter);

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Request logging
    this.app.use((req, res, next) => {
      const requestId = req.headers['x-request-id'] || this.generateRequestId();
      req.headers['x-request-id'] = requestId as string;

      console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} - Request ID: ${requestId}`);

      const start = Date.now();

      res.on('finish', () => {
        const duration = Date.now() - start;
        console.log(`[${new Date().toISOString()}] ${req.method} ${req.path} - ${res.statusCode} - ${duration}ms - Request ID: ${requestId}`);
      });

      next();
    });

    // Health check before other routes
    this.app.get('/health', async (req, res) => {
      try {
        const dbHealth = await partsDb.partsDbHealthCheck();

        res.json({
          status: 'healthy',
          service: config.name,
          version: '1.0.0',
          timestamp: new Date().toISOString(),
          uptime: process.uptime(),
          environment: config.environment,
          database: dbHealth,
        });
      } catch (error) {
        res.status(503).json({
          status: 'unhealthy',
          service: config.name,
          timestamp: new Date().toISOString(),
          error: error.message,
        });
      }
    });
  }

  private initializeRoutes(): void {
    // API routes
    this.app.use('/api/parts', partsRouter);
    this.app.use('/api/bulk', bulkRouter);

    // API documentation route
    this.app.get('/api/docs', (req, res) => {
      res.json({
        service: config.name,
        version: '1.0.0',
        description: 'GarHub Parts Service API',
        endpoints: {
          parts: '/api/parts',
          bulk: '/api/bulk',
          health: '/health',
          docs: '/api/docs',
        },
        documentation: 'https://docs.garhub.com/api/parts',
      });
    });

    // Root route
    this.app.get('/', (req, res) => {
      res.json({
        service: config.name,
        status: 'running',
        timestamp: new Date().toISOString(),
      });
    });

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({
        success: false,
        error: {
          code: 'NOT_FOUND',
          message: 'Endpoint not found',
        },
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'],
        },
      });
    });
  }

  private initializeErrorHandling(): void {
    // Global error handler
    this.app.use(errorHandler);

    // Unhandled promise rejection handler
    process.on('unhandledRejection', (reason, promise) => {
      console.error('Unhandled Rejection at:', promise, 'reason:', reason);
    });

    // Uncaught exception handler
    process.on('uncaughtException', (error) => {
      console.error('Uncaught Exception:', error);
      process.exit(1);
    });
  }

  private async testDatabaseConnection(): Promise<void> {
    try {
      const isConnected = await partsDb.testConnection();
      if (!isConnected) {
        throw new Error('Failed to connect to database');
      }
      console.log('✓ Database connection established');
    } catch (error) {
      console.error('✗ Database connection failed:', error);
      throw error;
    }
  }

  private generateRequestId(): string {
    return Math.random().toString(36).substring(2, 15) +
           Math.random().toString(36).substring(2, 15);
  }

  public async start(): Promise<void> {
    try {
      const server = this.app.listen(config.port, () => {
        console.log(`🚀 ${config.name} started on port ${config.port}`);
        console.log(`📍 Environment: ${config.environment}`);
        console.log(`🌐 Health check: http://localhost:${config.port}/health`);
        console.log(`📚 API docs: http://localhost:${config.port}/api/docs`);
      });

      // Graceful shutdown
      const gracefulShutdown = async (signal: string) => {
        console.log(`\n📡 Received ${signal}. Starting graceful shutdown...`);

        server.close(async () => {
          console.log('🔌 HTTP server closed');

          try {
            await partsDb.close();
            console.log('🗄️  Database connection closed');
            console.log('✅ Graceful shutdown completed');
            process.exit(0);
          } catch (error) {
            console.error('❌ Error during shutdown:', error);
            process.exit(1);
          }
        });

        // Force shutdown after 30 seconds
        setTimeout(() => {
          console.error('❌ Forced shutdown after timeout');
          process.exit(1);
        }, 30000);
      };

      // Handle shutdown signals
      process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
      process.on('SIGINT', () => gracefulShutdown('SIGINT'));

      return server;
    } catch (error) {
      console.error('❌ Failed to start server:', error);
      process.exit(1);
    }
  }

  public getApp(): express.Application {
    return this.app;
  }
}

export default PartsApp;