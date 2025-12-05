import { Router } from 'express';
import { authenticate, authorize, optionalAuthenticate } from '@garhub/shared/middleware/auth';
import multer from 'multer';
import PartsController from '../controllers/PartsController';
import { UserRole } from '@garhub/shared/types';

const router = Router();

// Configure multer for image uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Allowed types: JPEG, JPG, PNG, WebP'));
    }
  },
});

// Middleware to inject services (will be done in main app setup)
let partsController: PartsController;

export const setPartsController = (controller: PartsController) => {
  partsController = controller;
};

// =================================
// Public Routes (No Authentication Required)
// =================================

/**
 * GET /api/parts/search
 * Search parts with filters and pagination
 */
router.get('/search', partsController?.searchParts.bind(partsController));

/**
 * GET /api/parts/featured
 * Get featured parts
 */
router.get('/featured', partsController?.getFeaturedParts.bind(partsController));

/**
 * GET /api/parts/category/:categoryId
 * Get parts by category
 */
router.get('/category/:categoryId', partsController?.getPartsByCategory.bind(partsController));

/**
 * GET /api/parts/brand/:brandId
 * Get parts by brand
 */
router.get('/brand/:brandId', partsController?.getPartsByBrand.bind(partsController));

/**
 * GET /api/parts/:id
 * Get part by ID (public view)
 */
router.get('/:id', optionalAuthenticate, partsController?.getPart.bind(partsController));

/**
 * GET /api/parts/:id/images
 * Get part images
 */
router.get('/:id/images', partsController?.getPartImages.bind(partsController));

/**
 * POST /api/parts/compatibility/check
 * Check part compatibility
 */
router.post('/compatibility/check', partsController?.checkCompatibility.bind(partsController));

/**
 * GET /api/parts/compatibility/vehicle/:vehicleId
 * Get compatible parts for a vehicle
 */
router.get('/compatibility/vehicle/:vehicleId', partsController?.getCompatibleParts.bind(partsController));

/**
 * GET /api/parts/:id/similar
 * Find similar parts
 */
router.get('/:id/similar', partsController?.findSimilarParts.bind(partsController));

// =================================
// Authenticated Routes
// =================================

/**
 * POST /api/parts
 * Create a new part
 * Requires: parts_seller, wholesaler, distributor, marketplace_admin, system_admin
 */
router.post(
  '/',
  authenticate,
  authorize(['parts_seller', 'wholesaler', 'distributor', 'marketplace_admin', 'system_admin']),
  partsController?.createPart.bind(partsController)
);

/**
 * PUT /api/parts/:id
 * Update an existing part
 * Requires: parts_seller (own parts), marketplace_admin, system_admin
 */
router.put(
  '/:id',
  authenticate,
  partsController?.updatePart.bind(partsController)
);

/**
 * DELETE /api/parts/:id
 * Delete a part
 * Requires: parts_seller (own parts), marketplace_admin, system_admin
 */
router.delete(
  '/:id',
  authenticate,
  partsController?.deletePart.bind(partsController)
);

/**
 * POST /api/parts/:id/images
 * Upload part image
 * Requires: parts_seller, wholesaler, distributor, marketplace_admin, system_admin
 */
router.post(
  '/:id/images',
  authenticate,
  authorize(['parts_seller', 'wholesaler', 'distributor', 'marketplace_admin', 'system_admin']),
  upload.single('image'),
  partsController?.uploadPartImage.bind(partsController)
);

/**
 * DELETE /api/parts/images/:imageId
 * Delete part image
 * Requires: parts_seller (own parts), marketplace_admin, system_admin
 */
router.delete(
  '/images/:imageId',
  authenticate,
  partsController?.deletePartImage.bind(partsController)
);

/**
 * POST /api/parts/bulk
 * Perform bulk operations on parts
 * Requires: parts_seller, wholesaler, distributor, marketplace_admin, system_admin
 */
router.post(
  '/bulk',
  authenticate,
  authorize(['parts_seller', 'wholesaler', 'distributor', 'marketplace_admin', 'system_admin']),
  partsController?.bulkOperation.bind(partsController)
);

// =================================
// Admin Routes
// =================================

/**
 * GET /api/parts/statistics
 * Get parts statistics
 * Requires: marketplace_admin, system_admin
 */
router.get(
  '/statistics',
  authenticate,
  authorize(['marketplace_admin', 'system_admin']),
  partsController?.getPartsStatistics.bind(partsController)
);

// =================================
// Health Check
// =================================

/**
 * GET /api/parts/health
 * Health check endpoint
 */
router.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    service: 'parts-service',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

export default router;