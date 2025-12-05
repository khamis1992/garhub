import Joi from 'joi';
import {
  Part,
  PartCondition,
  PartStatus,
  PartsCategory,
  PartsBrand,
  BrandType,
  QualityRating,
  Language
} from '@garhub/shared/types';

// =================================
// Part Validation Schemas
// =================================

export const partNumberSchema = Joi.string()
  .alphanum()
  .min(3)
  .max(50)
  .required()
  .messages({
    'string.alphanum': 'Part number must contain only alphanumeric characters',
    'string.min': 'Part number must be at least 3 characters long',
    'string.max': 'Part number cannot exceed 50 characters',
    'any.required': 'Part number is required',
  });

export const partNameSchema = Joi.string()
  .min(2)
  .max(200)
  .required()
  .messages({
    'string.min': 'Part name must be at least 2 characters long',
    'string.max': 'Part name cannot exceed 200 characters',
    'any.required': 'Part name is required',
  });

export const partDescriptionSchema = Joi.string()
  .max(2000)
  .optional()
  .allow('')
  .messages({
    'string.max': 'Description cannot exceed 2000 characters',
  });

export const priceSchema = Joi.number()
  .positive()
  .precision(2)
  .optional()
  .messages({
    'number.positive': 'Price must be a positive number',
    'number.precision': 'Price can have maximum 2 decimal places',
  });

export const weightSchema = Joi.number()
  .positive()
  .precision(3)
  .optional()
  .messages({
    'number.positive': 'Weight must be a positive number',
    'number.precision': 'Weight can have maximum 3 decimal places',
  });

export const partConditionSchema = Joi.string()
  .valid(...Object.values(PartCondition))
  .default('new')
  .messages({
    'any.only': 'Invalid part condition. Must be one of: ' + Object.values(PartCondition).join(', '),
  });

export const partStatusSchema = Joi.string()
  .valid(...Object.values(PartStatus))
  .default('active')
  .messages({
    'any.only': 'Invalid part status. Must be one of: ' + Object.values(PartStatus).join(', '),
  });

export const uuidSchema = Joi.string()
  .uuid()
  .required()
  .messages({
    'string.uuid': 'Invalid UUID format',
    'any.required': 'ID is required',
  });

export const createPartSchema = Joi.object({
  categoryId: uuidSchema.messages({
    'any.required': 'Category ID is required',
  }),
  brandId: uuidSchema.messages({
    'any.required': 'Brand ID is required',
  }),
  partNumber: partNumberSchema,
  oemNumber: Joi.string().max(50).optional().allow(''),
  alternativeNumbers: Joi.array().items(Joi.string().max(50)).optional().default([]),
  upc: Joi.string().max(20).optional().allow(''),
  isbn: Joi.string().max(20).optional().allow(''),
  name: partNameSchema,
  nameAr: Joi.string().min(2).max(200).optional().allow(''),
  description: partDescriptionSchema,
  descriptionAr: partDescriptionSchema,
  specifications: Joi.object().optional().default({}),
  attributes: Joi.object().optional().default({}),
  weight: weightSchema,
  dimensions: Joi.object({
    length: weightSchema,
    width: weightSchema,
    height: weightSchema,
    unit: Joi.string().valid('mm', 'cm', 'in').default('mm'),
  }).optional(),
  material: Joi.string().max(100).optional().allow(''),
  color: Joi.string().max(50).optional().allow(''),
  interchangeData: Joi.object().optional().default({}),
  positionVehicle: Joi.string().max(100).optional().allow(''),
  quantityRequired: Joi.number().integer().min(1).max(20).default(1),
  condition: partConditionSchema,
  warrantyMonths: Joi.number().integer().min(0).max(120).optional(),
  warrantyMiles: Joi.number().integer().min(0).optional(),
  qualityCertifications: Joi.array().items(Joi.string().max(50)).optional().default([]),
  msrp: priceSchema,
  marketPriceMin: priceSchema,
  marketPriceMax: priceSchema,
  costPrice: priceSchema,
  images: Joi.array().items(Joi.object()).optional().default([]),
  documents: Joi.array().items(Joi.string().uri()).optional().default([]),
  videos: Joi.array().items(Joi.string().uri()).optional().default([]),
  status: partStatusSchema,
  featured: Joi.boolean().default(false),
  verified: Joi.boolean().default(false),
  verificationSource: Joi.string().max(100).optional().allow(''),
  slug: Joi.string().max(200).optional().allow(''),
  metaTitle: Joi.string().max(60).optional().allow(''),
  metaDescription: Joi.string().max(160).optional().allow(''),
  searchKeywords: Joi.array().items(Joi.string().max(50)).optional().default([]),
});

export const updatePartSchema = Joi.object({
  id: uuidSchema.required(),
  categoryId: uuidSchema.optional(),
  brandId: uuidSchema.optional(),
  partNumber: partNumberSchema.optional(),
  oemNumber: Joi.string().max(50).optional().allow(''),
  alternativeNumbers: Joi.array().items(Joi.string().max(50)).optional(),
  upc: Joi.string().max(20).optional().allow(''),
  isbn: Joi.string().max(20).optional().allow(''),
  name: partNameSchema.optional(),
  nameAr: Joi.string().min(2).max(200).optional().allow(''),
  description: partDescriptionSchema.optional(),
  descriptionAr: partDescriptionSchema.optional(),
  specifications: Joi.object().optional(),
  attributes: Joi.object().optional(),
  weight: weightSchema.optional(),
  dimensions: Joi.object({
    length: weightSchema.optional(),
    width: weightSchema.optional(),
    height: weightSchema.optional(),
    unit: Joi.string().valid('mm', 'cm', 'in').optional(),
  }).optional(),
  material: Joi.string().max(100).optional().allow(''),
  color: Joi.string().max(50).optional().allow(''),
  interchangeData: Joi.object().optional(),
  positionVehicle: Joi.string().max(100).optional().allow(''),
  quantityRequired: Joi.number().integer().min(1).max(20).optional(),
  condition: partConditionSchema.optional(),
  warrantyMonths: Joi.number().integer().min(0).max(120).optional(),
  warrantyMiles: Joi.number().integer().min(0).optional(),
  qualityCertifications: Joi.array().items(Joi.string().max(50)).optional(),
  msrp: priceSchema.optional(),
  marketPriceMin: priceSchema.optional(),
  marketPriceMax: priceSchema.optional(),
  costPrice: priceSchema.optional(),
  images: Joi.array().items(Joi.object()).optional(),
  documents: Joi.array().items(Joi.string().uri()).optional(),
  videos: Joi.array().items(Joi.string().uri()).optional(),
  status: partStatusSchema.optional(),
  featured: Joi.boolean().optional(),
  verified: Joi.boolean().optional(),
  verificationSource: Joi.string().max(100).optional().allow(''),
  slug: Joi.string().max(200).optional().allow(''),
  metaTitle: Joi.string().max(60).optional().allow(''),
  metaDescription: Joi.string().max(160).optional().allow(''),
  searchKeywords: Joi.array().items(Joi.string().max(50)).optional(),
});

// =================================
// Category Validation Schemas
// =================================

export const createCategorySchema = Joi.object({
  parentId: uuidSchema.optional().allow(null),
  name: Joi.string().min(2).max(100).required().messages({
    'string.min': 'Category name must be at least 2 characters long',
    'string.max': 'Category name cannot exceed 100 characters',
    'any.required': 'Category name is required',
  }),
  nameAr: Joi.string().min(2).max(100).optional().allow(''),
  description: Joi.string().max(500).optional().allow(''),
  descriptionAr: Joi.string().max(500).optional().allow(''),
  iconUrl: Joi.string().uri().optional().allow(''),
  imageUrl: Joi.string().uri().optional().allow(''),
  position: Joi.number().integer().min(0).default(0),
  isActive: Joi.boolean().default(true),
  metadata: Joi.object().optional().default({}),
});

export const updateCategorySchema = Joi.object({
  id: uuidSchema.required(),
  parentId: uuidSchema.optional().allow(null),
  name: Joi.string().min(2).max(100).optional(),
  nameAr: Joi.string().min(2).max(100).optional().allow(''),
  description: Joi.string().max(500).optional().allow(''),
  descriptionAr: Joi.string().max(500).optional().allow(''),
  iconUrl: Joi.string().uri().optional().allow(''),
  imageUrl: Joi.string().uri().optional().allow(''),
  position: Joi.number().integer().min(0).optional(),
  isActive: Joi.boolean().optional(),
  metadata: Joi.object().optional(),
});

// =================================
// Brand Validation Schemas
// =================================

export const brandTypeSchema = Joi.string()
  .valid(...Object.values(BrandType))
  .required()
  .messages({
    'any.only': 'Invalid brand type. Must be one of: ' + Object.values(BrandType).join(', '),
    'any.required': 'Brand type is required',
  });

export const qualityRatingSchema = Joi.string()
  .valid(...Object.values(QualityRating))
  .optional()
  .messages({
    'any.only': 'Invalid quality rating. Must be one of: ' + Object.values(QualityRating).join(', '),
  });

export const createBrandSchema = Joi.object({
  name: Joi.string().min(2).max(100).required().messages({
    'string.min': 'Brand name must be at least 2 characters long',
    'string.max': 'Brand name cannot exceed 100 characters',
    'any.required': 'Brand name is required',
  }),
  nameAr: Joi.string().min(2).max(100).optional().allow(''),
  website: Joi.string().uri().optional().allow(''),
  description: Joi.string().max(1000).optional().allow(''),
  descriptionAr: Joi.string().max(1000).optional().allow(''),
  brandType: brandTypeSchema,
  countryOrigin: Joi.string().max(100).optional().allow(''),
  qualityRating: qualityRatingSchema,
  gccPresence: Joi.boolean().default(false),
  authorizedDistributors: Joi.array().items(Joi.string().max(100)).optional().default([]),
  isActive: Joi.boolean().default(true),
  sortOrder: Joi.number().integer().min(0).default(0),
  logoUrl: Joi.string().uri().optional().allow(''),
  metadata: Joi.object().optional().default({}),
});

export const updateBrandSchema = Joi.object({
  id: uuidSchema.required(),
  name: Joi.string().min(2).max(100).optional(),
  nameAr: Joi.string().min(2).max(100).optional().allow(''),
  website: Joi.string().uri().optional().allow(''),
  description: Joi.string().max(1000).optional().allow(''),
  descriptionAr: Joi.string().max(1000).optional().allow(''),
  brandType: brandTypeSchema.optional(),
  countryOrigin: Joi.string().max(100).optional().allow(''),
  qualityRating: qualityRatingSchema.optional(),
  gccPresence: Joi.boolean().optional(),
  authorizedDistributors: Joi.array().items(Joi.string().max(100)).optional(),
  isActive: Joi.boolean().optional(),
  sortOrder: Joi.number().integer().min(0).optional(),
  logoUrl: Joi.string().uri().optional().allow(''),
  metadata: Joi.object().optional(),
});

// =================================
// Search and Filter Validation Schemas
// =================================

export const partSearchParamsSchema = Joi.object({
  q: Joi.string().max(200).optional().allow(''),
  categoryId: uuidSchema.optional(),
  brandId: uuidSchema.optional(),
  condition: partConditionSchema.optional(),
  status: partStatusSchema.optional(),
  featured: Joi.boolean().optional(),
  verified: Joi.boolean().optional(),
  minPrice: priceSchema.optional(),
  maxPrice: priceSchema.optional(),
  partNumber: Joi.string().max(50).optional().allow(''),
  oemNumber: Joi.string().max(50).optional().allow(''),
  material: Joi.string().max(100).optional().allow(''),
  language: Joi.string().valid('en', 'ar').default('en'),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  sortBy: Joi.string()
    .valid('name', 'name_ar', 'part_number', 'created_at', 'updated_at', 'msrp', 'featured', 'verified')
    .default('created_at'),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc'),
});

export const paginationParamsSchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});

// =================================
// Compatibility Validation Schemas
// =================================

export const compatibilitySourceSchema = Joi.string()
  .valid('manufacturer', 'interchange_manual', 'aftermarket_catalog', 'community_verified', 'ai_predicted')
  .default('manufacturer');

export const createCompatibilitySchema = Joi.object({
  partId: uuidSchema.required(),
  vehicleId: uuidSchema.optional().allow(null),
  makeId: uuidSchema.optional().allow(null),
  modelId: uuidSchema.optional().allow(null),
  trimId: uuidSchema.optional().allow(null),
  fitmentNotes: Joi.string().max(500).optional().allow(''),
  fitmentNotesAr: Joi.string().max(500).optional().allow(''),
  position: Joi.string().max(100).optional().allow(''),
  quantityRequired: Joi.number().integer().min(1).max(20).default(1),
  compatibilityConfidence: Joi.number().min(0).max(1).default(0.5),
  verificationSource: compatibilitySourceSchema,
  additionalPartsRequired: Joi.array().items(Joi.string().max(100)).optional().default([]),
  modificationsRequired: Joi.array().items(Joi.string().max(200)).optional().default([]),
  toolRequirements: Joi.array().items(Joi.string().max(100)).optional().default([]),
  status: Joi.string()
    .valid('confirmed', 'provisional', 'reported', 'disputed', 'invalid')
    .default('provisional'),
});

// =================================
// Image Validation Schemas
// =================================

export const imageTypeSchema = Joi.string()
  .valid('main', 'gallery', 'detail', 'technical', 'installation')
  .default('gallery');

export const createImageSchema = Joi.object({
  partId: uuidSchema.required(),
  imageUrl: Joi.string().uri().required(),
  thumbnailUrl: Joi.string().uri().optional().allow(''),
  imageType: imageTypeSchema,
  altText: Joi.string().max(200).optional().allow(''),
  altTextAr: Joi.string().max(200).optional().allow(''),
  sortOrder: Joi.number().integer().min(0).default(0),
  fileSize: Joi.number().integer().positive().required(),
  dimensions: Joi.object({
    width: Joi.number().integer().positive().required(),
    height: Joi.number().integer().positive().required(),
  }).required(),
  format: Joi.string().valid('jpeg', 'jpg', 'png', 'webp').required(),
  uploadedBy: uuidSchema.required(),
  isActive: Joi.boolean().default(true),
  metadata: Joi.object().optional().default({}),
});

// =================================
// Bulk Operation Validation Schemas
// =================================

export const bulkOperationSchema = Joi.object({
  operation: Joi.string().valid('create', 'update', 'delete').required(),
  dataType: Joi.string()
    .valid('parts', 'categories', 'brands', 'compatibility', 'images')
    .required(),
  data: Joi.array().min(1).max(1000).required(),
  options: Joi.object({
    validateOnly: Joi.boolean().default(false),
    continueOnError: Joi.boolean().default(true),
    updateExisting: Joi.boolean().default(false),
    conflictResolution: Joi.string().valid('skip', 'update', 'replace').default('skip'),
    batchSize: Joi.number().integer().min(1).max(100).default(50),
  }).optional(),
});

// =================================
// Validation Helper Functions
// =================================

/**
 * Validate request data against schema
 */
export function validateRequest<T>(data: any, schema: Joi.ObjectSchema<T>): {
  isValid: boolean;
  validatedData?: T;
  errors?: string[];
} {
  const { error, value } = schema.validate(data, {
    abortEarly: false,
    stripUnknown: true,
  });

  if (error) {
    const errors = error.details.map(detail => detail.message);
    return {
      isValid: false,
      errors,
    };
  }

  return {
    isValid: true,
    validatedData: value,
  };
}

/**
 * Validate and sanitize search parameters
 */
export function validateSearchParams(params: any): {
  isValid: boolean;
  validatedParams?: any;
  errors?: string[];
} {
  return validateRequest(params, partSearchParamsSchema);
}

/**
 * Validate file upload for images
 */
export function validateImageFile(file: Express.Multer.File): {
  isValid: boolean;
  errors?: string[];
  fileSize?: number;
  mimeType?: string;
} {
  const errors: string[] = [];
  const maxSize = 10 * 1024 * 1024; // 10MB
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

  if (!file) {
    errors.push('No file provided');
    return { isValid: false, errors };
  }

  if (file.size > maxSize) {
    errors.push(`File size exceeds maximum limit of ${maxSize / 1024 / 1024}MB`);
  }

  if (!allowedTypes.includes(file.mimetype)) {
    errors.push(`Invalid file type. Allowed types: ${allowedTypes.join(', ')}`);
  }

  return {
    isValid: errors.length === 0,
    errors: errors.length > 0 ? errors : undefined,
    fileSize: file.size,
    mimeType: file.mimetype,
  };
}

/**
 * Validate UUID format
 */
export function validateUuid(id: string, fieldName = 'ID'): {
  isValid: boolean;
  error?: string;
} {
  const { error } = uuidSchema.validate(id);
  if (error) {
    return {
      isValid: false,
      error: `Invalid ${fieldName} format: ${error.details[0].message}`,
    };
  }
  return { isValid: true };
}

/**
 * Validate language code
 */
export function validateLanguage(language: string): {
  isValid: boolean;
  error?: string;
} {
  const { error } = Joi.string().valid('en', 'ar').validate(language);
  if (error) {
    return {
      isValid: false,
      error: `Invalid language. Must be 'en' or 'ar'`,
    };
  }
  return { isValid: true };
}

/**
 * Sanitize string input
 */
export function sanitizeString(input: string, maxLength = 1000): string {
  if (!input) return '';

  return input
    .trim()
    .substring(0, maxLength)
    .replace(/[<>]/g, ''); // Remove potential XSS characters
}

/**
 * Validate and sanitize coordinates
 */
export function validateCoordinates(latitude?: number, longitude?: number): {
  isValid: boolean;
  errors?: string[];
} {
  const errors: string[] = [];

  if (latitude !== undefined) {
    if (typeof latitude !== 'number' || latitude < -90 || latitude > 90) {
      errors.push('Latitude must be a number between -90 and 90');
    }
  }

  if (longitude !== undefined) {
    if (typeof longitude !== 'number' || longitude < -180 || longitude > 180) {
      errors.push('Longitude must be a number between -180 and 180');
    }
  }

  return {
    isValid: errors.length === 0,
    errors: errors.length > 0 ? errors : undefined,
  };
}

/**
 * Validate Arabic text
 */
export function validateArabicText(text: string): {
  isValid: boolean;
  error?: string;
} {
  if (!text) return { isValid: true };

  // Check if text contains Arabic characters
  const arabicRegex = /[\u0600-\u06FF]/;
  if (!arabicRegex.test(text)) {
    return {
      isValid: false,
      error: 'Text must contain Arabic characters',
    };
  }

  return { isValid: true };
}

/**
 * Validate email format
 */
export function validateEmail(email: string): {
  isValid: boolean;
  error?: string;
} {
  const { error } = Joi.string().email().validate(email);
  if (error) {
    return {
      isValid: false,
      error: 'Invalid email format',
    };
  }
  return { isValid: true };
}

/**
 * Validate phone number (basic validation)
 */
export function validatePhone(phone: string): {
  isValid: boolean;
  error?: string;
} {
  const phoneRegex = /^\+?[1-9]\d{1,14}$/;
  if (!phoneRegex.test(phone.replace(/[\s\-\(\)]/g, ''))) {
    return {
      isValid: false,
      error: 'Invalid phone number format',
    };
  }
  return { isValid: true };
}

/**
 * Validate URL format
 */
export function validateUrl(url: string): {
  isValid: boolean;
  error?: string;
} {
  const { error } = Joi.string().uri().validate(url);
  if (error) {
    return {
      isValid: false,
      error: 'Invalid URL format',
    };
  }
  return { isValid: true };
}

// Helper function to get object values for Joi validation
function ObjectValues<T>(obj: T): Array<T[keyof T]> {
  return Object.values(obj) as Array<T[keyof T]>;
}

// Make the function available
const Object = {
  values: ObjectValues,
};