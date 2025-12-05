import Joi from 'joi';
import { Request, Response, NextFunction } from 'express';
import { PartCondition } from '@garhub/shared';

// Inventory item validation schemas
export const inventoryItemSchema = Joi.object({
  partId: Joi.string().uuid().required(),
  locationId: Joi.string().uuid().optional(),
  sku: Joi.string().pattern(/^[A-Z0-9-_]{3,50}$/).required(),
  batchNumber: Joi.string().max(100).optional(),
  lotNumber: Joi.string().max(100).optional(),
  serialNumber: Joi.string().max(100).optional(),
  quantityOnHand: Joi.number().integer().min(0).required(),
  quantityAvailable: Joi.number().integer().min(0).required(),
  quantityReserved: Joi.number().integer().min(0).default(0),
  quantityCommitted: Joi.number().integer().min(0).default(0),
  quantityOnOrder: Joi.number().integer().min(0).default(0),
  unitCost: Joi.number().min(0).optional(),
  listPrice: Joi.number().min(0).optional(),
  minimumPrice: Joi.number().min(0).optional(),
  supplierId: Joi.string().uuid().optional(),
  supplierPartNumber: Joi.string().max(100).optional(),
  supplierCode: Joi.string().max(50).optional(),
  condition: Joi.string().valid(...Object.values(PartCondition)).required(),
  qualityGrade: Joi.string().max(50).optional(),
  inspectionRequired: Joi.boolean().default(false),
  inspectionDate: Joi.date().optional(),
  location: Joi.string().max(255).optional(),
  binLocation: Joi.string().max(100).optional(),
  shelfLocation: Joi.string().max(100).optional(),
  leadTimeDays: Joi.number().integer().min(0).default(0),
  reorderLevel: Joi.number().integer().min(0).default(0),
  reorderQuantity: Joi.number().integer().min(0).default(0),
  metadata: Joi.object().default({}),
  notes: Joi.string().max(1000).optional(),
});

export const inventoryUpdateSchema = Joi.object({
  partId: Joi.string().uuid().optional(),
  locationId: Joi.string().uuid().optional(),
  sku: Joi.string().pattern(/^[A-Z0-9-_]{3,50}$/).optional(),
  batchNumber: Joi.string().max(100).optional().allow(''),
  lotNumber: Joi.string().max(100).optional().allow(''),
  serialNumber: Joi.string().max(100).optional().allow(''),
  quantityOnHand: Joi.number().integer().min(0).optional(),
  quantityAvailable: Joi.number().integer().min(0).optional(),
  quantityReserved: Joi.number().integer().min(0).optional(),
  quantityCommitted: Joi.number().integer().min(0).optional(),
  quantityOnOrder: Joi.number().integer().min(0).optional(),
  unitCost: Joi.number().min(0).optional(),
  listPrice: Joi.number().min(0).optional(),
  minimumPrice: Joi.number().min(0).optional(),
  supplierId: Joi.string().uuid().optional().allow(null),
  supplierPartNumber: Joi.string().max(100).optional().allow(''),
  supplierCode: Joi.string().max(50).optional().allow(''),
  condition: Joi.string().valid(...Object.values(PartCondition)).optional(),
  qualityGrade: Joi.string().max(50).optional().allow(''),
  inspectionRequired: Joi.boolean().optional(),
  inspectionDate: Joi.date().optional().allow(null),
  location: Joi.string().max(255).optional().allow(''),
  binLocation: Joi.string().max(100).optional().allow(''),
  shelfLocation: Joi.string().max(100).optional().allow(''),
  leadTimeDays: Joi.number().integer().min(0).optional(),
  reorderLevel: Joi.number().integer().min(0).optional(),
  reorderQuantity: Joi.number().integer().min(0).optional(),
  metadata: Joi.object().optional(),
  notes: Joi.string().max(1000).optional().allow(''),
});

export const inventoryAdjustmentSchema = Joi.object({
  quantityChange: Joi.number().integer().required(),
  transactionType: Joi.string().valid(
    'purchase', 'sale', 'adjustment', 'transfer', 'return', 'damage', 'expired'
  ).required(),
  reason: Joi.string().max(500).optional(),
  referenceId: Joi.string().max(100).optional(),
  referenceType: Joi.string().max(50).optional(),
});

// Bulk operation validation schemas
export const bulkImportItemSchema = Joi.object({
  sku: Joi.string().pattern(/^[A-Z0-9-_]{3,50}$/).required(),
  partNumber: Joi.string().max(100).required(),
  quantity: Joi.number().integer().min(0).required(),
  unitCost: Joi.number().min(0).optional(),
  listPrice: Joi.number().min(0).optional(),
  condition: Joi.string().valid(...Object.values(PartCondition)).optional(),
  location: Joi.string().max(255).optional(),
  binLocation: Joi.string().max(100).optional(),
  notes: Joi.string().max(1000).optional(),
});

export const bulkImportSchema = Joi.object({
  items: Joi.array().items(bulkImportItemSchema).min(1).max(1000).required(),
  validateOnly: Joi.boolean().default(false),
  continueOnError: Joi.boolean().default(true),
});

export const bulkUpdateSchema = Joi.object({
  updates: Joi.array().items(
    Joi.object({
      id: Joi.string().uuid().required(),
      changes: inventoryUpdateSchema.required(),
    })
  ).min(1).max(1000).required(),
  validateOnly: Joi.boolean().default(false),
  continueOnError: Joi.boolean().default(true),
});

export const bulkExportSchema = Joi.object({
  format: Joi.string().valid('csv', 'json', 'xlsx').required(),
  partIds: Joi.array().items(Joi.string().uuid()).optional(),
  locationIds: Joi.array().items(Joi.string().uuid()).optional(),
  conditions: Joi.array().items(Joi.string().valid(...Object.values(PartCondition))).optional(),
});

// Pricing validation schemas
export const priceCalculationSchema = Joi.object({
  listingId: Joi.string().uuid().required(),
  quantity: Joi.number().integer().min(1).default(1),
  customerType: Joi.string().max(50).optional(),
  customerId: Joi.string().uuid().optional(),
  locationId: Joi.string().uuid().optional(),
});

export const bulkPricingTierSchema = Joi.object({
  minimumQuantity: Joi.number().integer().min(1).required(),
  maximumQuantity: Joi.number().integer().min(Joi.ref('minimumQuantity')).optional(),
  discountType: Joi.string().valid('fixed_amount', 'percentage', 'fixed_price').required(),
  discountValue: Joi.number().min(0).required(),
  tierPrice: Joi.number().min(0).optional(),
  customerType: Joi.string().max(50).optional(),
  customerIds: Joi.array().items(Joi.string().uuid()).optional(),
  validFrom: Joi.date().optional(),
  validUntil: Joi.date().min(Joi.ref('validFrom')).optional(),
});

// Notification template validation schemas
export const notificationTemplateSchema = Joi.object({
  name: Joi.string().min(1).max(100).required(),
  type: Joi.string().valid('email', 'sms', 'push', 'webhook').required(),
  triggerEvent: Joi.string().valid(
    'low_stock', 'out_of_stock', 'price_change', 'inventory_update'
  ).required(),
  template: Joi.string().min(1).required(),
  subject: Joi.string().max(200).optional(),
  isActive: Joi.boolean().default(true),
  recipients: Joi.array().items(Joi.string().email()).min(1).required(),
  conditions: Joi.object({
    thresholdType: Joi.string().valid('reorder_level', 'out_of_stock', 'percentage_below').optional(),
    thresholdValue: Joi.number().min(0).optional(),
    locationIds: Joi.array().items(Joi.string().uuid()).optional(),
    partCategories: Joi.array().items(Joi.string().uuid()).optional(),
  }).default({}),
});

// Query parameter validation schemas
export const paginationSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(50),
});

export const inventoryFilterSchema = Joi.object({
  partId: Joi.string().uuid().optional(),
  locationId: Joi.string().uuid().optional(),
  condition: Joi.string().valid(...Object.values(PartCondition)).optional(),
  lowStock: Joi.boolean().optional(),
  outOfStock: Joi.boolean().optional(),
  search: Joi.string().min(1).max(100).optional(),
}).concat(paginationSchema);

// Validation helper functions
export function validateSchema(schema: Joi.ObjectSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    const { error, value } = schema.validate(req.body, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details: error.details.map(detail => ({
            field: detail.path.join('.'),
            message: detail.message,
            value: detail.context?.value,
          })),
        },
      });
    }

    req.body = value;
    next();
  };
}

export function validateQuery(schema: Joi.ObjectSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    const { error, value } = schema.validate(req.query, {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      return res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Query validation failed',
          details: error.details.map(detail => ({
            field: detail.path.join('.'),
            message: detail.message,
            value: detail.context?.value,
          })),
        },
      });
    }

    req.query = value;
    next();
  };
}

// Custom validation functions
export function validateSKU(sku: string): boolean {
  return /^[A-Z0-9-_]{3,50}$/.test(sku);
}

export function validateQuantity(quantity: number): boolean {
  return Number.isInteger(quantity) && quantity >= 0;
}

export function validatePrice(price: number): boolean {
  return typeof price === 'number' && price >= 0;
}

export function validatePartCondition(condition: string): boolean {
  return Object.values(PartCondition).includes(condition as PartCondition);
}

export function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

export function sanitizeString(str: string, maxLength?: number): string {
  if (typeof str !== 'string') return '';

  let sanitized = str.trim();
  if (maxLength) {
    sanitized = sanitized.substring(0, maxLength);
  }

  return sanitized;
}

export function sanitizeNumber(num: any, min?: number, max?: number): number | null {
  const parsed = parseFloat(num);

  if (isNaN(parsed)) return null;
  if (min !== undefined && parsed < min) return null;
  if (max !== undefined && parsed > max) return null;

  return parsed;
}