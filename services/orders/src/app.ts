import express from 'express';
import cors from 'cors';
import compression from 'compression';
import helmet from 'helmet';
import { getConfig } from './config/config';
import { logger, stream } from './config/logger';
import morgan from 'morgan';
import { errorHandler } from './middleware/errorHandler';
import rateLimit from 'express-rate-limit';

// Routes
import orderRoutes from './routes/orders';
import quoteRoutes from './routes/quotes';
import paymentRoutes from './routes/payments';

// Services
import { Pool } from 'pg';
import { OrderModel } from './models/Order';
import { QuoteModel } from './models/Quote';
import { PaymentModel } from './models/Payment';
import { InvoiceModel } from './models/Invoice';
import { InventoryService } from './services/InventoryService';
import { NotificationService } from './services/NotificationService';
import { PaymentService } from './services/PaymentService';
import { InvoiceService } from './services/InvoiceService';
import { FraudDetectionService } from './services/FraudDetectionService';

// Controllers
import { OrderController } from './controllers/OrderController';
import { QuoteController } from './controllers/QuoteController';
import { PaymentController } from './controllers/PaymentController';

const app = express();

// Initialize configuration
let configLoaded = false;
let db: Pool;
let services: any;
let controllers: any;

// Middleware that ensures config is loaded
app.use(async (req, res, next) => {
  if (!configLoaded) {
    try {
      const config = getConfig();

      // Initialize database connection
      db = new Pool({
        host: config.database.host,
        port: config.database.port,
        database: config.database.name,
        user: config.database.user,
        password: config.database.password,
        ssl: config.database.ssl,
        min: config.database.pool.min,
        max: config.database.pool.max,
      });

      // Initialize services
      const orderModel = new OrderModel(db);
      const quoteModel = new QuoteModel(db);
      const paymentModel = new PaymentModel(db);
      const invoiceModel = new InvoiceModel(db);

      const inventoryService = new InventoryService();
      const notificationService = new NotificationService();
      const paymentService = new PaymentService(paymentModel, notificationService);
      const invoiceService = new InvoiceService(invoiceModel, notificationService, paymentService, orderModel);
      const fraudDetectionService = new FraudDetectionService();

      // Initialize controllers
      const orderService = new OrderService(orderModel, inventoryService, notificationService, paymentService, invoiceService);
      const quoteService = new QuoteService(quoteModel, notificationService);

      services = {
        orderService,
        quoteService,
        paymentService,
        invoiceService,
        fraudDetectionService
      };

      controllers = {
        orderController: new OrderController(orderService),
        quoteController: new QuoteController(quoteService),
        paymentController: new PaymentController(paymentService)
      };

      configLoaded = true;
      logger.info('Orders service initialized successfully');

    } catch (error) {
      logger.error('Failed to initialize orders service', { error: error.message });
      return res.status(500).json({
        success: false,
        error: {
          code: 'SERVICE_INITIALIZATION_ERROR',
          message: 'Server initialization error',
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
      styleSrc: ["'self'", "'unsafe-inline'"],
      scriptSrc: ["'self'"],
      imgSrc: ["'self'", "data:", "https:"],
    },
  },
}));

// CORS configuration
app.use(cors({
  origin: (req, res, next) => {
    const config = getConfig();
    const origin = req.headers.origin;

    if (!origin || config.security.allowedOrigins.includes(origin)) {
      next(null, true);
    } else {
      next(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Signature'],
}));

// General middleware
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Logging middleware
app.use(morgan('combined', { stream }));

// General rate limiting
app.use(rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests from this IP, please try again later'
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
}));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'orders-service',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
  });
});

// API Routes
app.use('/api/orders', (req, res, next) => {
  if (!controllers?.orderController) {
    return res.status(503).json({
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Service is initializing'
      }
    });
  }

  // Dynamically inject controller into routes
  const orderRoutes = require('./routes/orders').default;
  const router = express.Router();

  // Clone the router with injected controller
  const clonedRouter = Object.assign(router, orderRoutes);

  // Replace the controller in the route handlers
  Object.setPrototypeOf(clonedRouter, Object.getPrototypeOf(orderRoutes));

  clonedRouter(req, res, next);
});

app.use('/api/quotes', (req, res, next) => {
  if (!controllers?.quoteController) {
    return res.status(503).json({
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Service is initializing'
      }
    });
  }

  const quoteRoutes = require('./routes/quotes').default;
  const router = express.Router();

  Object.setPrototypeOf(router, Object.getPrototypeOf(quoteRoutes));

  router(req, res, next);
});

app.use('/api/payments', (req, res, next) => {
  if (!controllers?.paymentController) {
    return res.status(503).json({
      success: false,
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Service is initializing'
      }
    });
  }

  const paymentRoutes = require('./routes/payments').default;
  const router = express.Router();

  Object.setPrototypeOf(router, Object.getPrototypeOf(paymentRoutes));

  router(req, res, next);
});

// API Documentation endpoint
app.get('/api/docs', (req, res) => {
  res.json({
    service: 'orders-service',
    version: '1.0.0',
    description: 'Order Processing and Payment Management Service for GarHub Automotive Parts Marketplace',
    endpoints: {
      orders: '/api/orders',
      quotes: '/api/quotes',
      rfqs: '/api/quotes/rfq',
      payments: '/api/payments',
      webhooks: '/api/payments/webhook/:gateway',
    },
    documentation: {
      swagger: '/api/docs/swagger',
      postman: '/api/docs/postman'
    }
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'Endpoint not found'
    },
    meta: {
      path: req.originalUrl,
      method: req.method,
      timestamp: new Date().toISOString()
    }
  });
});

// Error handling middleware
app.use(errorHandler);

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');

  if (db) {
    await db.end();
    logger.info('Database connection closed');
  }

  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully');

  if (db) {
    await db.end();
    logger.info('Database connection closed');
  }

  process.exit(0);
});

export { app, db, services, controllers };