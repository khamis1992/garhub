import { Router } from 'express';
import { QuoteController } from '../controllers/QuoteController';
import { body, param, query } from 'express-validator';
import { authMiddleware } from '../middleware/auth';
import { rateLimitMiddleware } from '../middleware/rateLimit';

const router = Router();
const quoteController = new QuoteController(null as any); // Will be injected

// Apply authentication to all quote routes
router.use(authMiddleware);

// Create RFQ
router.post('/rfq',
  rateLimitMiddleware.orders,
  [
    body('title').notEmpty().withMessage('RFQ title is required'),
    body('currency').isLength({ eq: 3 }).withMessage('Currency must be 3 characters'),
    body('priority').isIn(['low', 'normal', 'high', 'urgent']),
    body('items').isArray({ min: 1 }).withMessage('Items array is required'),
    body('items.*.partId').isUUID().withMessage('Invalid part ID'),
    body('items.*.partName').notEmpty().withMessage('Part name is required'),
    body('items.*.partNumber').notEmpty().withMessage('Part number is required'),
    body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be positive'),
    optional().body('deadline').isISO8601().withMessage('Invalid deadline date'),
    optional().body('shippingAddressId').isUUID().withMessage('Invalid shipping address ID'),
    optional().body('paymentTerms').isString().withMessage('Payment terms must be a string'),
    optional().body('deliveryTerms').isString().withMessage('Delivery terms must be a string'),
  ],
  quoteController.createRFQ.bind(quoteController)
);

// Create quote
router.post('/',
  rateLimitMiddleware.orders,
  [
    body('title').notEmpty().withMessage('Quote title is required'),
    body('currency').isLength({ eq: 3 }).withMessage('Currency must be 3 characters'),
    body('type').isIn(['rfq_response', 'proactive', 'bulk', 'contract', 'custom']),
    body('items').isArray({ min: 1 }).withMessage('Items array is required'),
    body('items.*.partId').isUUID().withMessage('Invalid part ID'),
    body('items.*.partName').notEmpty().withMessage('Part name is required'),
    body('items.*.partNumber').notEmpty().withMessage('Part number is required'),
    body('items.*.unitPrice').isFloat({ min: 0 }).withMessage('Unit price must be positive'),
    body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be positive'),
    body('items.*.availability').notEmpty().withMessage('Availability is required'),
    optional().body('rfqId').isUUID().withMessage('Invalid RFQ ID'),
    optional().body('validFrom').isISO8601().withMessage('Invalid valid from date'),
    optional().body('validUntil').isISO8601().withMessage('Invalid valid until date'),
    optional().body('shippingAddressId').isUUID().withMessage('Invalid shipping address ID'),
    optional().body('billingAddressId').isUUID().withMessage('Invalid billing address ID'),
  ],
  quoteController.createQuote.bind(quoteController)
);

// Get RFQ by ID
router.get('/rfq/:rfqId',
  rateLimitMiddleware.general,
  [
    param('rfqId').isUUID().withMessage('Invalid RFQ ID'),
  ],
  quoteController.getRFQ.bind(quoteController)
);

// Get user RFQs
router.get('/rfq',
  rateLimitMiddleware.general,
  [
    optional().query('status').isIn(['draft', 'submitted', 'open', 'reviewing', 'closed', 'cancelled']),
    optional().query('limit').isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    optional().query('offset').isInt({ min: 0 }).withMessage('Offset must be non-negative'),
    optional().query('startDate').isISO8601().withMessage('Invalid start date'),
    optional().query('endDate').isISO8601().withMessage('Invalid end date'),
  ],
  quoteController.getRFQs.bind(quoteController)
);

// Get open RFQs (public endpoint for suppliers)
router.get('/rfq/open',
  rateLimitMiddleware.general,
  [
    optional().query('currency').isLength({ eq: 3 }).withMessage('Currency must be 3 characters'),
    optional().query('limit').isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    optional().query('offset').isInt({ min: 0 }).withMessage('Offset must be non-negative'),
  ],
  quoteController.getOpenRFQs.bind(quoteController)
);

// Get quote by ID
router.get('/:quoteId',
  rateLimitMiddleware.general,
  [
    param('quoteId').isUUID().withMessage('Invalid quote ID'),
  ],
  quoteController.getQuote.bind(quoteController)
);

// Get user quotes
router.get('/',
  rateLimitMiddleware.general,
  [
    optional().query('status').isIn(['draft', 'submitted', 'reviewed', 'accepted', 'rejected', 'expired', 'converted_to_order']),
    optional().query('type').isIn(['rfq_response', 'proactive', 'bulk', 'contract', 'custom']),
    optional().query('limit').isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    optional().query('offset').isInt({ min: 0 }).withMessage('Offset must be non-negative'),
    optional().query('startDate').isISO8601().withMessage('Invalid start date'),
    optional().query('endDate').isISO8601().withMessage('Invalid end date'),
  ],
  quoteController.getQuotes.bind(quoteController)
);

// Get quotes for RFQ
router.get('/rfq/:rfqId/quotes',
  rateLimitMiddleware.general,
  [
    param('rfqId').isUUID().withMessage('Invalid RFQ ID'),
  ],
  quoteController.getQuotesForRFQ.bind(quoteController)
);

// Update quote status
router.patch('/:quoteId/status',
  rateLimitMiddleware.general,
  [
    param('quoteId').isUUID().withMessage('Invalid quote ID'),
    body('status').isIn(['draft', 'submitted', 'reviewed', 'accepted', 'rejected', 'expired', 'converted_to_order']),
    optional().body('notes').isString().withMessage('Notes must be a string'),
  ],
  quoteController.updateQuoteStatus.bind(quoteController)
);

// Compare quotes for RFQ
router.get('/rfq/:rfqId/compare',
  rateLimitMiddleware.general,
  [
    param('rfqId').isUUID().withMessage('Invalid RFQ ID'),
  ],
  quoteController.compareQuotes.bind(quoteController)
);

// Convert quote to order
router.post('/:quoteId/convert',
  rateLimitMiddleware.orders,
  [
    param('quoteId').isUUID().withMessage('Invalid quote ID'),
    optional().body('shippingAddressId').isUUID().withMessage('Invalid shipping address ID'),
    optional().body('billingAddressId').isUUID().withMessage('Invalid billing address ID'),
    optional().body('paymentMethod').isIn(['credit_card', 'debit_card', 'apple_pay', 'google_pay', 'stc_pay', 'knet', 'bank_transfer', 'cash_on_delivery']),
    optional().body('notes').isString().withMessage('Notes must be a string'),
  ],
  quoteController.convertQuoteToOrder.bind(quoteController)
);

// Get quote analytics
router.get('/analytics/quotes',
  rateLimitMiddleware.analytics,
  [
    query('startDate').isISO8601().withMessage('Invalid start date'),
    query('endDate').isISO8601().withMessage('Invalid end date'),
  ],
  quoteController.getQuoteAnalytics.bind(quoteController)
);

export default router;