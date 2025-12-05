import winston from 'winston';
import { AnalyticsConfig } from './config';

// Custom format for structured logging
const analyticsFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.printf(({ timestamp, level, message, ...meta }) => {
    const logEntry = {
      timestamp,
      level,
      message,
      service: 'garhub-analytics',
      ...meta,
    };

    // Add analytics-specific metadata
    if (meta.analytics) {
      logEntry.analytics = {
        event: meta.analytics.event,
        category: meta.analytics.category,
        userId: meta.analytics.userId,
        tenantId: meta.analytics.tenantId,
        sessionId: meta.analytics.sessionId,
      };
    }

    // Add performance metrics
    if (meta.performance) {
      logEntry.performance = {
        duration: meta.performance.duration,
        operation: meta.performance.operation,
        memoryUsage: meta.performance.memoryUsage,
      };
    }

    return JSON.stringify(logEntry);
  })
);

// Create logger instance
export const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: analyticsFormat,
  defaultMeta: {
    service: 'garhub-analytics',
    version: '1.0.0',
  },
  transports: [
    // Error log file
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),

    // Combined log file
    new winston.transports.File({
      filename: 'logs/combined.log',
      maxsize: 5242880, // 5MB
      maxFiles: 10,
    }),

    // Analytics-specific log file
    new winston.transports.File({
      filename: 'logs/analytics.log',
      level: 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json(),
        winston.format((info) => {
          return info.analytics ? info : false;
        })()
      ),
      maxsize: 10485760, // 10MB
      maxFiles: 7,
    }),

    // Performance log file
    new winston.transports.File({
      filename: 'logs/performance.log',
      level: 'info',
      format: winston.format.combine(
        winston.format.timestamp(),
        winston.format.json(),
        winston.format((info) => {
          return info.performance ? info : false;
        })()
      ),
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
  ],
});

// Console transport for development
if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      winston.format.printf(({ timestamp, level, message, ...meta }) => {
        let msg = `${timestamp} [${level}]: ${message}`;

        if (Object.keys(meta).length > 0) {
          msg += `\n${JSON.stringify(meta, null, 2)}`;
        }

        return msg;
      })
    ),
  }));
}

// Create a stream for Morgan HTTP request logging
export const stream = {
  write: (message: string) => {
    logger.info(message.trim(), {
      type: 'http_request',
      timestamp: new Date().toISOString(),
    });
  },
};

// Analytics-specific logging methods
export const analyticsLogger = {
  // Track user events
  trackEvent: (event: string, data: any, userId?: string, tenantId?: string) => {
    logger.info('Analytics event tracked', {
      analytics: {
        event,
        category: data.category || 'user_action',
        userId,
        tenantId,
        sessionId: data.sessionId,
        data,
      },
    });
  },

  // Track performance metrics
  trackPerformance: (operation: string, duration: number, metadata?: any) => {
    logger.info('Performance metric tracked', {
      performance: {
        operation,
        duration,
        memoryUsage: process.memoryUsage(),
        ...metadata,
      },
    });
  },

  // Track business metrics
  trackBusinessMetric: (metric: string, value: number, dimensions?: any) => {
    logger.info('Business metric tracked', {
      analytics: {
        event: 'business_metric',
        category: 'kpi',
        metric,
        value,
        dimensions,
      },
    });
  },

  // Track API usage
  trackAPIUsage: (endpoint: string, method: string, statusCode: number, responseTime: number, userId?: string) => {
    logger.info('API usage tracked', {
      analytics: {
        event: 'api_call',
        category: 'api',
        endpoint,
        method,
        statusCode,
        responseTime,
        userId,
      },
    });
  },

  // Track errors with analytics context
  trackError: (error: Error, context?: any) => {
    logger.error('Analytics error tracked', {
      analytics: {
        event: 'error',
        category: 'system',
        error: error.message,
        stack: error.stack,
        context,
      },
    });
  },

  // Track dashboard views
  trackDashboardView: (dashboardId: string, userId: string, tenantId?: string, filters?: any) => {
    logger.info('Dashboard view tracked', {
      analytics: {
        event: 'dashboard_view',
        category: 'ui',
        dashboardId,
        userId,
        tenantId,
        filters,
      },
    });
  },

  // Track report generation
  trackReportGeneration: (reportId: string, reportType: string, format: string, userId: string, duration?: number) => {
    logger.info('Report generation tracked', {
      analytics: {
        event: 'report_generated',
        category: 'reporting',
        reportId,
        reportType,
        format,
        userId,
        duration,
      },
    });
  },

  // Track data export
  trackDataExport: (exportType: string, recordCount: number, format: string, userId: string, duration?: number) => {
    logger.info('Data export tracked', {
      analytics: {
        event: 'data_export',
        category: 'data',
        exportType,
        recordCount,
        format,
        userId,
        duration,
      },
    });
  },
};

// Performance monitoring utilities
export const performanceMonitor = {
  startTimer: (operation: string) => {
    const start = Date.now();
    return {
      end: (metadata?: any) => {
        const duration = Date.now() - start;
        analyticsLogger.trackPerformance(operation, duration, metadata);
        return duration;
      },
    };
  },

  measureMemory: (operation: string) => {
    const memoryUsage = process.memoryUsage();
    logger.info('Memory usage measured', {
      performance: {
        operation,
        memoryUsage,
        timestamp: new Date().toISOString(),
      },
    });
    return memoryUsage;
  },
};

export default logger;