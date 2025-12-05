import { Router } from 'express';
import { OrderController } from '../controllers/OrderController';
import { body, param, query } from 'express-validator';
import { authMiddleware } from '../middleware/auth';
import { rateLimitMiddleware } from '../middleware/rateLimit';

const router = Router();
const orderController = new OrderController(null as any); // Will be injected

// Apply authentication to all order routes
router.use(authMiddleware);

// Create order
router.post('/',
  rateLimitMiddleware.orders,
  [
    body('items').isArray({ min: 1 }).withMessage('Items array is required'),
    body('items.*.listingId').isUUID().withMessage('Invalid listing ID'),
    body('items.*.partId').isUUID().withMessage('Invalid part ID'),
    body('items.*.partName').notEmpty().withMessage('Part name is required'),
    body('items.*.partNumber').notEmpty().withMessage('Part number is required'),
    body('items.*.unitPrice').isFloat({ min: 0 }).withMessage('Unit price must be positive'),
    body('items.*.quantity').isInt({ min: 1 }).withMessage('Quantity must be positive'),
    body('currency').isLength({ eq: 3 }).withMessage('Currency must be 3 characters'),
    body('orderType').isIn(['standard', 'bulk', 'subscription', 'rfq', 'quote_to_order']),
    body('orderSource').isIn(['web', 'mobile', 'api', 'phone', 'email', 'pos']),
    optional().body('shippingAddressId').isUUID().withMessage('Invalid shipping address ID'),
    optional().body('billingAddressId').isUUID().withMessage('Invalid billing address ID'),
    optional().body('paymentMethod').isIn(['credit_card', 'debit_card', 'apple_pay', 'google_pay', 'stc_pay', 'knet', 'bank_transfer', 'cash_on_delivery']),
  ],
  orderController.createOrder.bind(orderController)
);

// Get order by ID
router.get('/:orderId',
  rateLimitMiddleware.general,
  [
    param('orderId').isUUID().withMessage('Invalid order ID'),
  ],
  orderController.getOrder.bind(orderController)
);

// Get order by number
router.get('/number/:orderNumber',
  rateLimitMiddleware.general,
  [
    param('orderNumber').matches(/^[A-Z0-9-]+$/).withMessage('Invalid order number format'),
  ],
  orderController.getOrderByNumber.bind(orderController)
);

// Get user orders
router.get('/',
  rateLimitMiddleware.general,
  [
    optional().query('status').isIn(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded', 'returned']),
    optional().query('limit').isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
    optional().query('offset').isInt({ min: 0 }).withMessage('Offset must be non-negative'),
    optional().query('startDate').isISO8601().withMessage('Invalid start date'),
    optional().query('endDate').isISO8601().withMessage('Invalid end date'),
  ],
  orderController.getOrders.bind(orderController)
);

// Update order status
router.patch('/:orderId/status',
  rateLimitMiddleware.general,
  [
    param('orderId').isUUID().withMessage('Invalid order ID'),
    body('status').isIn(['pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded', 'returned']),
    optional().body('reason').isString().withMessage('Reason must be a string'),
    optional().body('notes').isString().withMessage('Notes must be a string'),
  ],
  orderController.updateOrderStatus.bind(orderController)
);

// Process order shipment
router.post('/:orderId/shipment',
  rateLimitMiddleware.general,
  [
    param('orderId').isUUID().withMessage('Invalid order ID'),
    body('carrier').notEmpty().withMessage('Carrier is required'),
    body('trackingNumber').notEmpty().withMessage('Tracking number is required'),
    optional().body('items').isArray().withMessage('Items must be an array'),
  ],
  orderController.processShipment.bind(orderController)
);

// Process order delivery
router.post('/:orderId/delivery',
  rateLimitMiddleware.general,
  [
    param('orderId').isUUID().withMessage('Invalid order ID'),
    optional().body('deliveredAt').isISO8601().withMessage('Invalid delivered date'),
    optional().body('items').isArray().withMessage('Items must be an array'),
  ],
  orderController.processDelivery.bind(orderController)
);

// Cancel order
router.post('/:orderId/cancel',
  rateLimitMiddleware.general,
  [
    param('orderId').isUUID().withMessage('Invalid order ID'),
    body('reason').notEmpty().withMessage('Cancellation reason is required'),
    optional().body('refundAmount').isFloat({ min: 0 }).withMessage('Refund amount must be non-negative'),
  ],
  orderController.cancelOrder.bind(orderController)
);

// Get order analytics
router.get('/analytics/orders',
  rateLimitMiddleware.analytics,
  [
    query('startDate').isISO8601().withMessage('Invalid start date'),
    query('endDate').isISO8601().withMessage('Invalid end date'),
  ],
  orderController.getOrderAnalytics.bind(orderController)
);

export default router;