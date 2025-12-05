import app from './app';
import { initializeWebSocketServer } from './app';
import { getConfig } from './config/config';
import { logger } from './config/logger';

async function startServer(): Promise<void> {
  try {
    // Initialize configuration
    const config = await getConfig();

    logger.info('Starting GarHub Analytics Service', {
      version: '1.0.0',
      environment: config.nodeEnv,
      port: config.port,
    });

    // Initialize WebSocket server
    await initializeWebSocketServer();

    // Start HTTP server
    const server = app.listen(config.port, () => {
      logger.info('Analytics service started successfully', {
        port: config.port,
        environment: config.nodeEnv,
        websocketPort: config.websocket.port,
        version: '1.0.0',
      });
    });

    // Handle server errors
    server.on('error', (error: any) => {
      if (error.code === 'EADDRINUSE') {
        logger.error(`Port ${config.port} is already in use`);
      } else {
        logger.error('Server error', { error: error.message });
      }
      process.exit(1);
    });

    // Handle graceful shutdown
    const gracefulShutdown = (signal: string) => {
      logger.info(`Received ${signal}, starting graceful shutdown`);

      server.close(() => {
        logger.info('HTTP server closed');

        // Close WebSocket server
        const { getWebSocketService } = require('./services/WebSocketService');
        try {
          const wsService = getWebSocketService();
          wsService.shutdown();
        } catch (error) {
          logger.warn('WebSocket service already shutdown or not initialized');
        }

        // Close database connections
        const { closeDatabase } = require('./config/database');
        closeDatabase().then(() => {
          logger.info('Database connections closed');
          process.exit(0);
        }).catch((error: any) => {
          logger.error('Error closing database connections', { error: error.message });
          process.exit(1);
        });
      });

      // Force shutdown after 30 seconds
      setTimeout(() => {
        logger.error('Forced shutdown after timeout');
        process.exit(1);
      }, 30000);
    };

    // Register shutdown handlers
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught exception', { error: error.message, stack: error.stack });
      process.exit(1);
    });

    // Handle unhandled promise rejections
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled promise rejection', { reason, promise });
      process.exit(1);
    });

  } catch (error) {
    logger.error('Failed to start analytics service', { error: error.message });
    process.exit(1);
  }
}

// Start the server
startServer();