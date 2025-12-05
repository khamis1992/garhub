import { Router } from 'express';
import { PaymentController } from '../controllers/PaymentController';
import { body, param, query } from 'express-validator';
import { authMiddleware } from '../middleware/auth';
import { rateLimitMiddleware } from '../middleware/rateLimit';

const router = Router();
const paymentController = new PaymentController(null as any); // Will be injected

// Apply authentication to all payment routes except webhooks
router.use((req, res, next) => {
  if (req.path.includes('/webhook')) {
    next(); // Skip auth for webhook endpoints
  } else {
    authMiddleware(req, res, next);
  }
});

// Process payment
router.post('/',
  rateLimitMiddleware.payments,
  [
    body('amount').isFloat({ min: 0.01 }).withMessage('Amount must be positive'),
    body('currency').isLength({ eq: 3 }).withMessage('Currency must be 3 characters'),
    body('paymentMethod').isIn(['credit_card', 'debit_card', 'apple_pay', 'google_pay', 'stc_pay', 'knet', 'bank_transfer', 'cash_on_delivery']),
    body('gateway').isIn(['moyasar', 'tap', 'stripe', 'manual']),
    optional().body('orderId').isUUID().withMessage('Invalid order ID'),
    optional().body('invoiceId').isUUID().withMessage('Invalid invoice ID'),
    optional().body('paymentMethodToken').isString().withMessage('Payment method token must be a string'),
    optional().body('cardData').isObject().withMessage('Card data must be an object'),
    optional().body('customerData').isObject().withMessage('Customer data must be an object'),
  ],
  paymentController.processPayment.bind(paymentController)
);

// Get payment by ID
router.get('/:paymentId',
  rateLimitMiddleware.general,
  [
    param('paymentId').isUUID().withMessage('Invalid payment ID'),
  ],
  paymentController.getPayment.bind(paymentController)
);

// Get payment by reference
router.get('/reference/:paymentReference',
  rateLimitMiddleware.general,
  [
    param('paymentReference').notEmpty().withMessage('Payment reference is required'),
  ],
  paymentController.getPaymentByReference.bind(paymentController)
);

// Get user payments
router.get('/',
  rateLimitMiddleware.general,
  [
    optional().query('status').isIn(['pending', 'processing', 'authorized', 'captured', 'failed', 'refunded', 'partially_refunded', 'cancelled', 'chargeback']),
    optional().query('gateway').isIn(['moyasar', 'tap', 'stripe', 'manual']),
    optional().query('limit').isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    optional().query('offset').isInt({ min: 0 }).withMessage('Offset must be non-negative'),
    optional().query('startDate').isISO8601().withMessage('Invalid start date'),
    optional().query('endDate').isISO8601().withMessage('Invalid end date'),
  ],
  paymentController.getPayments.bind(paymentController)
);

// Get payments for order
router.get('/order/:orderId',
  rateLimitMiddleware.general,
  [
    param('orderId').isUUID().withMessage('Invalid order ID'),
  ],
  paymentController.getPaymentsByOrder.bind(paymentController)
);

// Process refund
router.post('/:paymentId/refund',
  rateLimitMiddleware.payments,
  [
    param('paymentId').isUUID().withMessage('Invalid payment ID'),
    body('reason').notEmpty().withMessage('Refund reason is required'),
    optional().body('amount').isFloat({ min: 0.01 }).withMessage('Refund amount must be positive'),
    optional().body('refundMethod').isIn(['credit_card', 'debit_card', 'apple_pay', 'google_pay', 'stc_pay', 'knet', 'bank_transfer', 'cash_on_delivery']),
  ],
  paymentController.processRefund.bind(paymentController)
);

// Handle webhook (no authentication required)
router.post('/webhook/:gateway',
  rateLimitMiddleware.webhooks,
  [
    param('gateway').isIn(['moyasar', 'tap', 'stripe']).withMessage('Invalid gateway'),
  ],
  paymentController.handleWebhook.bind(paymentController)
);

// Save payment method
router.post('/methods',
  rateLimitMiddleware.general,
  [
    body('gateway').isIn(['moyasar', 'tap', 'stripe']).withMessage('Invalid gateway'),
    body('token').notEmpty().withMessage('Token is required'),
    optional().body('cardData').isObject().withMessage('Card data must be an object'),
    optional().body('isDefault').isBoolean().withMessage('Is default must be boolean'),
  ],
  paymentController.savePaymentMethod.bind(paymentController)
);

// Get payment methods
router.get('/methods',
  rateLimitMiddleware.general,
  [
    optional().query('gateway').isIn(['moyasar', 'tap', 'stripe']).withMessage('Invalid gateway'),
  ],
  paymentController.getPaymentMethods.bind(paymentController)
);

// Get payment analytics
router.get('/analytics/payments',
  rateLimitMiddleware.analytics,
  [
    query('startDate').isISO8601().withMessage('Invalid start date'),
    query('endDate').isISO8601().withMessage('Invalid end date'),
  ],
  paymentController.getPaymentAnalytics.bind(paymentController)
);

export default router;