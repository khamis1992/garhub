import { Router } from 'express';
import { authenticate, authorize } from '@garhub/shared/middleware/auth';
import BulkOperationsController from '../controllers/BulkOperationsController';
import multer from 'multer';
import { UserRole } from '@garhub/shared/types';

const router = Router();

// Configure multer for bulk file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/json',
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Allowed types: JSON, CSV, XLS, XLSX'));
    }
  },
});

// Middleware to inject services (will be done in main app setup)
let bulkController: BulkOperationsController;

export const setBulkController = (controller: BulkOperationsController) => {
  bulkController = controller;
};

// =================================
// Bulk Import Operations
// =================================

/**
 * POST /api/bulk/import
 * Process bulk import from JSON data
 * Requires: parts_seller, wholesaler, distributor, marketplace_admin, system_admin
 */
router.post(
  '/import',
  authenticate,
  authorize(['parts_seller', 'wholesaler', 'distributor', 'marketplace_admin', 'system_admin']),
  bulkController?.processBulkImport.bind(bulkController)
);

/**
 * POST /api/bulk/import/upload
 * Upload and process bulk import from file
 * Requires: parts_seller, wholesaler, distributor, marketplace_admin, system_admin
 */
router.post(
  '/import/upload',
  authenticate,
  authorize(['parts_seller', 'wholesaler', 'distributor', 'marketplace_admin', 'system_admin']),
  upload.single('file'),
  bulkController?.uploadBulkImport.bind(bulkController)
);

/**
 * POST /api/bulk/import/validate
 * Validate bulk import data without processing
 * Requires: parts_seller, wholesaler, distributor, marketplace_admin, system_admin
 */
router.post(
  '/import/validate',
  authenticate,
  authorize(['parts_seller', 'wholesaler', 'distributor', 'marketplace_admin', 'system_admin']),
  bulkController?.validateBulkImport.bind(bulkController)
);

/**
 * GET /api/bulk/template/:dataType
 * Generate import template for specific data type
 * Requires: parts_seller, wholesaler, distributor, marketplace_admin, system_admin
 */
router.get(
  '/template/:dataType',
  authenticate,
  authorize(['parts_seller', 'wholesaler', 'distributor', 'marketplace_admin', 'system_admin']),
  bulkController?.generateImportTemplate.bind(bulkController)
);

// =================================
// Inventory Management
// =================================

/**
 * POST /api/bulk/inventory/update
 * Update inventory levels in bulk
 * Requires: parts_seller, wholesaler, distributor, marketplace_admin, system_admin
 */
router.post(
  '/inventory/update',
  authenticate,
  authorize(['parts_seller', 'wholesaler', 'distributor', 'marketplace_admin', 'system_admin']),
  bulkController?.updateInventory.bind(bulkController)
);

/**
 * POST /api/bulk/pricing/update
 * Update prices in bulk
 * Requires: parts_seller, wholesaler, distributor, marketplace_admin, system_admin
 */
router.post(
  '/pricing/update',
  authenticate,
  authorize(['parts_seller', 'wholesaler', 'distributor', 'marketplace_admin', 'system_admin']),
  bulkController?.updatePrices.bind(bulkController)
);

// =================================
// Export Operations
// =================================

/**
 * POST /api/bulk/export
 * Export data in specified format
 * Requires: parts_seller, wholesaler, distributor, marketplace_admin, system_admin
 */
router.post(
  '/export',
  authenticate,
  authorize(['parts_seller', 'wholesaler', 'distributor', 'marketplace_admin', 'system_admin']),
  bulkController?.exportData.bind(bulkController)
);

/**
 * GET /api/bulk/export/download/:filename
 * Download exported file
 * Requires: parts_seller, wholesaler, distributor, marketplace_admin, system_admin
 */
router.get(
  '/export/download/:filename',
  authenticate,
  authorize(['parts_seller', 'wholesaler', 'distributor', 'marketplace_admin', 'system_admin']),
  bulkController?.downloadExport.bind(bulkController)
);

// =================================
// Operation Management
// =================================

/**
 * GET /api/bulk/operations/:operationId
 * Get bulk operation status
 * Requires: parts_seller, wholesaler, distributor, marketplace_admin, system_admin
 */
router.get(
  '/operations/:operationId',
  authenticate,
  authorize(['parts_seller', 'wholesaler', 'distributor', 'marketplace_admin', 'system_admin']),
  bulkController?.getOperationStatus.bind(bulkController)
);

/**
 * POST /api/bulk/operations/:operationId/cancel
 * Cancel bulk operation
 * Requires: parts_seller, wholesaler, distributor, marketplace_admin, system_admin
 */
router.post(
  '/operations/:operationId/cancel',
  authenticate,
  authorize(['parts_seller', 'wholesaler', 'distributor', 'marketplace_admin', 'system_admin']),
  bulkController?.cancelOperation.bind(bulkController)
);

/**
 * GET /api/bulk/operations
 * Get operation history
 * Requires: parts_seller, wholesaler, distributor, marketplace_admin, system_admin
 */
router.get(
  '/operations',
  authenticate,
  authorize(['parts_seller', 'wholesaler', 'distributor', 'marketplace_admin', 'system_admin']),
  bulkController?.getOperationHistory.bind(bulkController)
);

// =================================
// Cleanup and Maintenance
// =================================

/**
 * POST /api/bulk/cleanup
 * Cleanup old export files
 * Requires: marketplace_admin, system_admin
 */
router.post(
  '/cleanup',
  authenticate,
  authorize(['marketplace_admin', 'system_admin']),
  bulkController?.cleanupExports.bind(bulkController)
);

// =================================
// Health Check
// =================================

/**
 * GET /api/bulk/health
 * Health check endpoint
 */
router.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'bulk-operations-service',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

export default router;