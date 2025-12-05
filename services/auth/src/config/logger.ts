import winston from 'winston';
import config from './config';

// Define log levels
const levels = {
  error: 0,
  warn: 1,
  info: 2,
  http: 3,
  debug: 4,
};

// Define colors for each level
const colors = {
  error: 'red',
  warn: 'yellow',
  info: 'green',
  http: 'magenta',
  debug: 'white',
};

// Add colors to winston
winston.addColors(colors);

// Define format for logs
const format = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss:ms' }),
  winston.format.colorize({ all: true }),
  winston.format.printf(
    (info) => `${info.timestamp} ${info.level}: ${info.message}`,
  ),
);

// Define which transports the logger must use
const transports = [
  // Console transport
  new winston.transports.Console({
    format: config.nodeEnv === 'production'
      ? winston.format.combine(
          winston.format.timestamp(),
          winston.format.json()
        )
      : format,
  }),

  // File transport for errors
  new winston.transports.File({
    filename: 'logs/error.log',
    level: 'error',
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.json()
    ),
  }),

  // File transport for all logs
  new winston.transports.File({
    filename: 'logs/all.log',
    format: winston.format.combine(
      winston.format.timestamp(),
      winston.format.json()
    ),
  }),
];

// Create the logger
const logger = winston.createLogger({
  level: config.logging.level,
  levels,
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: {
    service: 'auth-service',
    version: '1.0.0',
  },
  transports,
});

// Create a stream object for Morgan HTTP logger
const stream = {
  write: (message: string) => {
    logger.http(message.trim());
  },
};

// Helper methods for structured logging
const logInfo = (message: string, meta?: any) => {
  logger.info(message, meta);
};

const logError = (message: string, error?: Error, meta?: any) => {
  logger.error(message, {
    error: error?.stack || error?.message,
    ...meta,
  });
};

const logWarn = (message: string, meta?: any) => {
  logger.warn(message, meta);
};

const logDebug = (message: string, meta?: any) => {
  logger.debug(message, meta);
};

// Request context logger
export const createRequestLogger = (requestId: string, userId?: string, tenantId?: string) => {
  return {
    info: (message: string, meta?: any) => logInfo(message, { requestId, userId, tenantId, ...meta }),
    error: (message: string, error?: Error, meta?: any) => logError(message, error, { requestId, userId, tenantId, ...meta }),
    warn: (message: string, meta?: any) => logWarn(message, { requestId, userId, tenantId, ...meta }),
    debug: (message: string, meta?: any) => logDebug(message, { requestId, userId, tenantId, ...meta }),
  };
};

export default {
  logger,
  stream,
  logInfo,
  logError,
  logWarn,
  logDebug,
  createRequestLogger,
};