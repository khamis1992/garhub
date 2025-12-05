#!/usr/bin/env node

import InventoryServiceApp from './app';
import { logger } from './config/logger';

async function bootstrap() {
  const app = new InventoryServiceApp();
  await app.start();
}

// Start the application
bootstrap().catch(error => {
  logger.error('Failed to start inventory service', {
    error: error.message,
    stack: error.stack,
  });
  process.exit(1);
});