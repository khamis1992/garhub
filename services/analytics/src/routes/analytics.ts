import { Router } from 'express';
import { AnalyticsController } from '../controllers/AnalyticsController';
import { authenticate, authorize } from '@shared/middleware/auth';
import { rateLimit } from '@shared/middleware/rateLimit';
import { validateRequest } from '../middleware/validation';
import { body, query, param } from 'express-validator';

const router = Router();
const analyticsController = new AnalyticsController();

// Validation schemas
const createEventValidation = [
  body('event_type')
    .notEmpty()
    .withMessage('Event type is required')
    .isLength({ max: 100 })
    .withMessage('Event type must be less than 100 characters'),

  body('event_category')
    .isIn(['user_action', 'api_call', 'business_metric', 'system_event', 'error'])
    .withMessage('Invalid event category'),

  body('session_id')
    .optional()
    .isUUID()
    .withMessage('Session ID must be a valid UUID'),

  body('event_data')
    .optional()
    .isObject()
    .withMessage('Event data must be an object'),
];

const batchEventsValidation = [
  body('events')
    .isArray({ min: 1, max: 100 })
    .withMessage('Events must be an array with 1-100 items'),

  body('events.*.event_type')
    .notEmpty()
    .withMessage('Event type is required for all events'),

  body('events.*.event_category')
    .isIn(['user_action', 'api_call', 'business_metric', 'system_event', 'error'])
    .withMessage('Invalid event category for all events'),
];

const getEventsValidation = [
  query('event_type')
    .optional()
    .custom((value) => {
      if (typeof value === 'string') {
        return value.split(',').every((type: string) => type.length <= 100);
      }
      return true;
    }),

  query('event_category')
    .optional()
    .custom((value) => {
      if (typeof value === 'string') {
        return value.split(',').every((cat: string) =>
          ['user_action', 'api_call', 'business_metric', 'system_event', 'error'].includes(cat)
        );
      }
      return true;
    }),

  query('limit')
    .optional()
    .isInt({ min: 1, max: 1000 })
    .withMessage('Limit must be between 1 and 1000'),

  query('offset')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Offset must be a non-negative integer'),
];

const dateRangeValidation = [
  query('date_from')
    .optional()
    .isISO8601()
    .withMessage('Date from must be a valid ISO 8601 date'),

  query('date_to')
    .optional()
    .isISO8601()
    .withMessage('Date to must be a valid ISO 8601 date'),
];

const funnelValidation = [
  param('funnel_name')
    .notEmpty()
    .withMessage('Funnel name is required')
    .isAlphanumeric()
    .withMessage('Funnel name must be alphanumeric'),

  ...dateRangeValidation,
];

// Apply authentication middleware to all routes
router.use(authenticate);

// Rate limiting for analytics endpoints
router.use(rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // 1000 requests per window
  message: 'Too many analytics requests, please try again later',
}));

// Event tracking routes
router.post('/events',
  authorize(['user', 'admin', 'analyst']),
  createEventValidation,
  validateRequest,
  analyticsController.trackEvent
);

router.post('/events/batch',
  authorize(['user', 'admin', 'analyst']),
  batchEventsValidation,
  validateRequest,
  analyticsController.trackEventsBatch
);

// Event retrieval routes
router.get('/events',
  authorize(['admin', 'analyst']),
  getEventsValidation,
  validateRequest,
  analyticsController.getEvents
);

router.get('/events/aggregations',
  authorize(['admin', 'analyst']),
  [
    query('group_by')
      .isIn(['hour', 'day', 'week', 'month', 'quarter', 'year'])
      .withMessage('Invalid group_by parameter'),

    query('metric')
      .isIn(['count', 'unique_users', 'unique_tenants', 'avg_duration'])
      .withMessage('Invalid metric parameter'),

    ...getEventsValidation,
  ],
  validateRequest,
  analyticsController.getEventAggregations
);

// Real-time analytics routes
router.get('/realtime',
  authorize(['admin', 'analyst']),
  analyticsController.getRealTimeMetrics
);

// User journey analytics
router.get('/user-journey/:user_id',
  authorize(['admin', 'analyst', 'user']), // Users can view their own journey
  [
    param('user_id')
      .isUUID()
      .withMessage('User ID must be a valid UUID'),

    ...dateRangeValidation,
  ],
  validateRequest,
  analyticsController.getUserJourney
);

// Funnel analysis
router.get('/funnel/:funnel_name',
  authorize(['admin', 'analyst']),
  funnelValidation,
  validateRequest,
  analyticsController.getFunnelAnalysis
);

// Performance metrics
router.get('/performance',
  authorize(['admin', 'analyst']),
  [
    query('interval')
      .isIn(['hour', 'day', 'week', 'month'])
      .withMessage('Invalid interval parameter'),

    ...dateRangeValidation,
  ],
  validateRequest,
  analyticsController.getPerformanceMetrics
);

// Search events
router.get('/search',
  authorize(['admin', 'analyst']),
  [
    query('q')
      .optional()
      .isLength({ min: 1, max: 100 })
      .withMessage('Search query must be between 1 and 100 characters'),

    query('size')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('Size must be between 1 and 100'),

    query('from')
      .optional()
      .isInt({ min: 0 })
      .withMessage('From must be a non-negative integer'),
  ],
  validateRequest,
  analyticsController.searchEvents
);

// Sales analytics routes
router.get('/sales',
  authorize(['admin', 'analyst']),
  [
    query('group_by')
      .isIn(['day', 'week', 'month', 'quarter', 'year'])
      .withMessage('Invalid group_by parameter'),

    query('metrics')
      .optional()
      .custom((value) => {
        if (typeof value === 'string') {
          const validMetrics = ['revenue', 'orders', 'customers', 'avg_order_value', 'conversion_rate'];
          return value.split(',').every((metric: string) => validMetrics.includes(metric));
        }
        return true;
      }),

    ...dateRangeValidation,
  ],
  validateRequest,
  analyticsController.getSalesAnalytics
);

// Executive dashboard
router.get('/dashboard/executive',
  authorize(['admin', 'executive']),
  analyticsController.getExecutiveDashboard
);

// Top products analytics
router.get('/products/top',
  authorize(['admin', 'analyst']),
  [
    query('metric')
      .isIn(['revenue', 'quantity', 'orders'])
      .withMessage('Invalid metric parameter'),

    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('Limit must be between 1 and 100'),

    ...dateRangeValidation,
  ],
  validateRequest,
  analyticsController.getTopProducts
);

// Customer analytics
router.get('/customers',
  authorize(['admin', 'analyst']),
  [
    query('segment')
      .optional()
      .isIn(['vip', 'at_risk', 'new', 'churned'])
      .withMessage('Invalid segment parameter'),

    query('limit')
      .optional()
      .isInt({ min: 1, max: 100 })
      .withMessage('Limit must be between 1 and 100'),

    ...dateRangeValidation,
  ],
  validateRequest,
  analyticsController.getCustomerAnalytics
);

// Regional analytics
router.get('/regional',
  authorize(['admin', 'analyst']),
  [
    query('group_by')
      .isIn(['country', 'region', 'city'])
      .withMessage('Invalid group_by parameter'),

    query('limit')
      .optional()
      .isInt({ min: 1, max: 50 })
      .withMessage('Limit must be between 1 and 50'),

    ...dateRangeValidation,
  ],
  validateRequest,
  analyticsController.getRegionalAnalytics
);

// Sales trends
router.get('/trends',
  authorize(['admin', 'analyst']),
  [
    query('group_by')
      .isIn(['day', 'week', 'month'])
      .withMessage('Invalid group_by parameter'),

    ...dateRangeValidation,
  ],
  validateRequest,
  analyticsController.getSalesTrends
);

// Sales forecast
router.get('/forecast',
  authorize(['admin', 'analyst']),
  [
    query('forecast_periods')
      .isInt({ min: 1, max: 24 })
      .withMessage('Forecast periods must be between 1 and 24'),

    query('group_by')
      .isIn(['day', 'week', 'month'])
      .withMessage('Invalid group_by parameter'),

    ...dateRangeValidation,
  ],
  validateRequest,
  analyticsController.generateSalesForecast
);

// Health check
router.get('/health',
  analyticsController.healthCheck
);

// Admin-only routes
router.post('/cleanup',
  authorize(['admin']),
  analyticsController.cleanupOldData
);

export default router;