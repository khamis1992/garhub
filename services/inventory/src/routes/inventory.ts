import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { InventoryController } from '../controllers/InventoryController';
import { authenticateToken, requireTenant } from '../middleware/auth';

const router = Router();
const inventoryController = new InventoryController();

// Apply authentication and tenant middleware to all routes
router.use(authenticateToken);
router.use(requireTenant);

// GET /api/inventory - Get inventory items with filters
router.get('/',
  [
    query('partId').optional().isUUID(),
    query('locationId').optional().isUUID(),
    query('condition').optional().isIn(['new', 'refurbished', 'remanufactured', 'used', 'oem_takeoff', 'core']),
    query('lowStock').optional().isBoolean(),
    query('outOfStock').optional().isBoolean(),
    query('search').optional().isString().isLength({ min: 1, max: 100 }),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
  ],
  inventoryController.getInventoryItems.bind(inventoryController)
);

// GET /api/inventory/stats - Get inventory statistics
router.get('/stats',
  inventoryController.getInventoryStats.bind(inventoryController)
);

// GET /api/inventory/low-stock - Get low stock items
router.get('/low-stock',
  inventoryController.getLowStockItems.bind(inventoryController)
);

// POST /api/inventory - Create new inventory item
router.post('/',
  [
    body('partId').isUUID().withMessage('Valid part ID is required'),
    body('sku').isString().isLength({ min: 3, max: 50 }).matches(/^[A-Z0-9-_]+$/).withMessage('SKU must be 3-50 characters, uppercase letters, numbers, hyphens, and underscores only'),
    body('quantityOnHand').isInt({ min: 0 }).withMessage('Quantity on hand must be a non-negative integer'),
    body('quantityAvailable').isInt({ min: 0 }).withMessage('Quantity available must be a non-negative integer'),
    body('quantityReserved').optional().isInt({ min: 0 }).withMessage('Quantity reserved must be a non-negative integer'),
    body('quantityCommitted').optional().isInt({ min: 0 }).withMessage('Quantity committed must be a non-negative integer'),
    body('quantityOnOrder').optional().isInt({ min: 0 }).withMessage('Quantity on order must be a non-negative integer'),
    body('unitCost').optional().isFloat({ min: 0 }).withMessage('Unit cost must be a non-negative number'),
    body('listPrice').optional().isFloat({ min: 0 }).withMessage('List price must be a non-negative number'),
    body('minimumPrice').optional().isFloat({ min: 0 }).withMessage('Minimum price must be a non-negative number'),
    body('condition').isIn(['new', 'refurbished', 'remanufactured', 'used', 'oem_takeoff', 'core']).withMessage('Valid condition is required'),
    body('leadTimeDays').optional().isInt({ min: 0 }).withMessage('Lead time days must be a non-negative integer'),
    body('reorderLevel').optional().isInt({ min: 0 }).withMessage('Reorder level must be a non-negative integer'),
    body('reorderQuantity').optional().isInt({ min: 1 }).withMessage('Reorder quantity must be a positive integer'),
    body('location').optional().isString().isLength({ max: 255 }),
    body('binLocation').optional().isString().isLength({ max: 100 }),
    body('shelfLocation').optional().isString().isLength({ max: 100 }),
    body('notes').optional().isString().isLength({ max: 1000 }),
  ],
  inventoryController.createInventoryItem.bind(inventoryController)
);

// GET /api/inventory/:id - Get specific inventory item
router.get('/:id',
  [
    param('id').isUUID().withMessage('Valid inventory item ID is required'),
  ],
  inventoryController.getInventoryItem.bind(inventoryController)
);

// PUT /api/inventory/:id - Update inventory item
router.put('/:id',
  [
    param('id').isUUID().withMessage('Valid inventory item ID is required'),
    body('sku').optional().isString().isLength({ min: 3, max: 50 }).matches(/^[A-Z0-9-_]+$/),
    body('quantityOnHand').optional().isInt({ min: 0 }),
    body('quantityAvailable').optional().isInt({ min: 0 }),
    body('quantityReserved').optional().isInt({ min: 0 }),
    body('quantityCommitted').optional().isInt({ min: 0 }),
    body('quantityOnOrder').optional().isInt({ min: 0 }),
    body('unitCost').optional().isFloat({ min: 0 }),
    body('listPrice').optional().isFloat({ min: 0 }),
    body('minimumPrice').optional().isFloat({ min: 0 }),
    body('condition').optional().isIn(['new', 'refurbished', 'remanufactured', 'used', 'oem_takeoff', 'core']),
    body('leadTimeDays').optional().isInt({ min: 0 }),
    body('reorderLevel').optional().isInt({ min: 0 }),
    body('reorderQuantity').optional().isInt({ min: 1 }),
    body('location').optional().isString().isLength({ max: 255 }),
    body('binLocation').optional().isString().isLength({ max: 100 }),
    body('shelfLocation').optional().isString().isLength({ max: 100 }),
    body('notes').optional().isString().isLength({ max: 1000 }),
  ],
  inventoryController.updateInventoryItem.bind(inventoryController)
);

// DELETE /api/inventory/:id - Delete inventory item
router.delete('/:id',
  [
    param('id').isUUID().withMessage('Valid inventory item ID is required'),
  ],
  inventoryController.deleteInventoryItem.bind(inventoryController)
);

// POST /api/inventory/:id/adjust - Adjust inventory quantity
router.post('/:id/adjust',
  [
    param('id').isUUID().withMessage('Valid inventory item ID is required'),
    body('quantityChange').isInt().withMessage('Quantity change must be an integer'),
    body('transactionType').isIn(['purchase', 'sale', 'adjustment', 'transfer', 'return', 'damage', 'expired']).withMessage('Valid transaction type is required'),
    body('reason').optional().isString().isLength({ max: 500 }),
    body('referenceId').optional().isString().isLength({ max: 100 }),
    body('referenceType').optional().isString().isLength({ max: 50 }),
  ],
  inventoryController.adjustInventory.bind(inventoryController)
);

// GET /api/inventory/:id/transactions - Get inventory transactions
router.get('/:id/transactions',
  [
    param('id').isUUID().withMessage('Valid inventory item ID is required'),
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
  ],
  inventoryController.getInventoryTransactions.bind(inventoryController)
);

// POST /api/inventory/price/calculate - Calculate pricing
router.post('/price/calculate',
  [
    body('listingId').isUUID().withMessage('Valid listing ID is required'),
    body('quantity').isInt({ min: 1 }).withMessage('Quantity must be a positive integer'),
    body('customerType').optional().isString().isLength({ max: 50 }),
    body('customerId').optional().isUUID(),
    body('locationId').optional().isUUID(),
  ],
  inventoryController.calculatePrice.bind(inventoryController)
);

export default router;