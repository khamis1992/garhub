import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { BulkOperationsController } from '../controllers/BulkOperationsController';
import { authenticateToken, requireTenant } from '../middleware/auth';
import multer from 'multer';

const router = Router();
const bulkOperationsController = new BulkOperationsController();

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'text/csv',
      'application/json',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
    ];

    const allowedExtensions = ['.csv', '.json', '.xlsx', '.xls'];
    const fileExtension = file.originalname.toLowerCase().substring(file.originalname.lastIndexOf('.'));

    if (allowedTypes.includes(file.mimetype) || allowedExtensions.includes(fileExtension)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only CSV, JSON, and Excel files are allowed.'));
    }
  },
});

// Apply authentication and tenant middleware to all routes
router.use(authenticateToken);
router.use(requireTenant);

// POST /api/bulk/import - Bulk import inventory items
router.post('/import',
  [
    body('items').isArray().withMessage('Items must be an array'),
    body('items.*.sku').isString().isLength({ min: 3, max: 50 }).matches(/^[A-Z0-9-_]+$/),
    body('items.*.partNumber').isString().isLength({ min: 1, max: 100 }),
    body('items.*.quantity').isInt({ min: 0 }),
    body('items.*.unitCost').optional().isFloat({ min: 0 }),
    body('items.*.listPrice').optional().isFloat({ min: 0 }),
    body('items.*.condition').optional().isIn(['new', 'refurbished', 'remanufactured', 'used', 'oem_takeoff', 'core']),
    body('items.*.location').optional().isString().isLength({ max: 255 }),
    body('items.*.binLocation').optional().isString().isLength({ max: 100 }),
    body('items.*.notes').optional().isString().isLength({ max: 1000 }),
    body('validateOnly').optional().isBoolean(),
    body('continueOnError').optional().isBoolean(),
  ],
  bulkOperationsController.bulkImport.bind(bulkOperationsController)
);

// POST /api/bulk/import/file - Bulk import from file upload
router.post('/import/file',
  upload.single('file'),
  [
    query('validateOnly').optional().isBoolean(),
    query('continueOnError').optional().isBoolean(),
  ],
  bulkOperationsController.uploadBulkImport.bind(bulkOperationsController)
);

// POST /api/bulk/update - Bulk update inventory items
router.post('/update',
  [
    body('updates').isArray().withMessage('Updates must be an array'),
    body('updates.*.id').isUUID().withMessage('Valid inventory item ID is required'),
    body('updates.*.changes').isObject().withMessage('Changes must be an object'),
    body('validateOnly').optional().isBoolean(),
    body('continueOnError').optional().isBoolean(),
  ],
  bulkOperationsController.bulkUpdate.bind(bulkOperationsController)
);

// POST /api/bulk/export - Bulk export inventory items
router.post('/export',
  [
    body('format').isIn(['csv', 'json', 'xlsx']).withMessage('Valid export format is required'),
    body('partIds').optional().isArray(),
    body('partIds.*').optional().isUUID(),
    body('locationIds').optional().isArray(),
    body('locationIds.*').optional().isUUID(),
    body('conditions').optional().isArray(),
    body('conditions.*').optional().isIn(['new', 'refurbished', 'remanufactured', 'used', 'oem_takeoff', 'core']),
  ],
  bulkOperationsController.bulkExport.bind(bulkOperationsController)
);

// GET /api/bulk/operations - Get list of bulk operations
router.get('/operations',
  [
    query('page').optional().isInt({ min: 1 }),
    query('limit').optional().isInt({ min: 1, max: 100 }),
  ],
  bulkOperationsController.getOperationsList.bind(bulkOperationsController)
);

// GET /api/bulk/operations/:operationId - Get specific operation status
router.get('/operations/:operationId',
  [
    param('operationId').isString().isLength({ min: 1 }).withMessage('Valid operation ID is required'),
  ],
  bulkOperationsController.getOperationStatus.bind(bulkOperationsController)
);

export default router;