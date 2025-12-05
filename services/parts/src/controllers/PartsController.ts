import { Request, Response, NextFunction } from 'express';
import { PartsService } from '../services/PartsService';
import { ImageService } from '../services/ImageService';
import { CompatibilityService } from '../services/CompatibilityService';
import { BulkOperationsService } from '../services/BulkOperationsService';
import {
  validateRequest,
  validateSearchParams,
  validateImageFile,
  validateUuid,
  validateLanguage,
  getLocalizedError
} from '../utils/validation';
import {
  createPartSchema,
  updatePartSchema,
  partSearchParamsSchema,
  bulkOperationSchema
} from '../utils/validation';
import {
  detectLanguage,
  getLocalizedField,
  formatPrice,
  formatRelativeTime
} from '../utils/localization';
import {
  ApiResponse,
  Part,
  PartWithDetails,
  CreatePartRequest,
  UpdatePartRequest,
  PartSearchParams,
  BulkOperationRequest,
  BulkOperationResult,
  JwtPayload
} from '@garhub/shared/types';

export class PartsController {
  private partsService: PartsService;
  private imageService: ImageService;
  private compatibilityService: CompatibilityService;
  private bulkOperationsService: BulkOperationsService;

  constructor(
    partsService: PartsService,
    imageService: ImageService,
    compatibilityService: CompatibilityService,
    bulkOperationsService: BulkOperationsService
  ) {
    this.partsService = partsService;
    this.imageService = imageService;
    this.compatibilityService = compatibilityService;
    this.bulkOperationsService = bulkOperationsService;
  }

  // =================================
  // Part CRUD Operations
  // =================================

  /**
   * Create a new part
   */
  async createPart(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      // Validate request data
      const validation = validateRequest(req.body, createPartSchema);
      if (!validation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: validation.errors?.map(error => ({ message: error })),
          },
          meta: {
            timestamp: new Date().toISOString(),
            requestId: req.headers['x-request-id'] as string,
          },
        });
        return;
      }

      const partData = validation.validatedData as CreatePartRequest;
      const part = await this.partsService.createPart(partData);

      const response: ApiResponse<Part> = {
        success: true,
        data: part,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Update an existing part
   */
  async updatePart(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      // Validate part ID
      const idValidation = validateUuid(id, 'Part ID');
      if (!idValidation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_ID',
            message: idValidation.error,
          },
        });
        return;
      }

      // Validate request data
      const validation = validateRequest({ ...req.body, id }, updatePartSchema);
      if (!validation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: validation.errors?.map(error => ({ message: error })),
          },
        });
        return;
      }

      const updateData = validation.validatedData as UpdatePartRequest;
      const part = await this.partsService.updatePart(id, updateData);

      const response: ApiResponse<Part> = {
        success: true,
        data: part,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get a part by ID
   */
  async getPart(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { includeDetails = 'false', language = 'en' } = req.query;

      // Validate part ID
      const idValidation = validateUuid(id, 'Part ID');
      if (!idValidation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_ID',
            message: idValidation.error,
          },
        });
        return;
      }

      // Validate language
      const languageValidation = validateLanguage(language as string);
      if (!languageValidation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_LANGUAGE',
            message: languageValidation.error,
          },
        });
        return;
      }

      const includeDetailsBool = includeDetails === 'true';
      const part = await this.partsService.getPartById(
        id,
        includeDetailsBool,
        language as 'en' | 'ar'
      );

      if (!part) {
        res.status(404).json({
          success: false,
          error: {
            code: 'PART_NOT_FOUND',
            message: getLocalizedError('part.not_found', language as 'en' | 'ar'),
          },
        });
        return;
      }

      // Localize response
      const localizedPart = this.localizePartResponse(part, language as 'en' | 'ar');

      const response: ApiResponse<PartWithDetails> = {
        success: true,
        data: localizedPart,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Search parts with filters
   */
  async searchParts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      // Validate search parameters
      const validation = validateSearchParams(req.query);
      if (!validation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid search parameters',
            details: validation.errors?.map(error => ({ message: error })),
          },
        });
        return;
      }

      const searchParams = validation.validatedParams as PartSearchParams;
      const { includeDetails = 'false' } = req.query;
      const includeDetailsBool = includeDetails === 'true';

      const searchResult = await this.partsService.searchParts(
        searchParams,
        includeDetailsBool
      );

      // Localize response
      const language = searchParams.language || 'en';
      const localizedData = searchResult.data.map(part =>
        this.localizePartResponse(part, language)
      );

      const response: ApiResponse = {
        success: true,
        data: {
          ...searchResult,
          data: localizedData,
        },
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
          pagination: searchParams,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Delete a part
   */
  async deletePart(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;

      // Validate part ID
      const idValidation = validateUuid(id, 'Part ID');
      if (!idValidation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_ID',
            message: idValidation.error,
          },
        });
        return;
      }

      const success = await this.partsService.deletePart(id);

      if (!success) {
        res.status(404).json({
          success: false,
          error: {
            code: 'PART_NOT_FOUND',
            message: 'Part not found',
          },
        });
        return;
      }

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get parts by category
   */
  async getPartsByCategory(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { categoryId } = req.params;
      const { limit = 10, language = 'en' } = req.query;

      // Validate category ID
      const idValidation = validateUuid(categoryId, 'Category ID');
      if (!idValidation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_ID',
            message: idValidation.error,
          },
        });
        return;
      }

      // Validate language
      const languageValidation = validateLanguage(language as string);
      if (!languageValidation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_LANGUAGE',
            message: languageValidation.error,
          },
        });
        return;
      }

      const parts = await this.partsService.getPartsByCategory(
        categoryId,
        parseInt(limit as string),
        language as 'en' | 'ar'
      );

      // Localize response
      const localizedParts = parts.map(part =>
        this.localizePartResponse(part, language as 'en' | 'ar')
      );

      const response: ApiResponse = {
        success: true,
        data: localizedParts,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get parts by brand
   */
  async getPartsByBrand(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { brandId } = req.params;
      const { limit = 10, language = 'en' } = req.query;

      // Validate brand ID
      const idValidation = validateUuid(brandId, 'Brand ID');
      if (!idValidation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_ID',
            message: idValidation.error,
          },
        });
        return;
      }

      // Validate language
      const languageValidation = validateLanguage(language as string);
      if (!languageValidation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_LANGUAGE',
            message: languageValidation.error,
          },
        });
        return;
      }

      const parts = await this.partsService.getPartsByBrand(
        brandId,
        parseInt(limit as string),
        language as 'en' | 'ar'
      );

      // Localize response
      const localizedParts = parts.map(part =>
        this.localizePartResponse(part, language as 'en' | 'ar')
      );

      const response: ApiResponse = {
        success: true,
        data: localizedParts,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get featured parts
   */
  async getFeaturedParts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { limit = 10, language = 'en' } = req.query;

      // Validate language
      const languageValidation = validateLanguage(language as string);
      if (!languageValidation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_LANGUAGE',
            message: languageValidation.error,
          },
        });
        return;
      }

      const parts = await this.partsService.getFeaturedParts(
        parseInt(limit as string),
        language as 'en' | 'ar'
      );

      // Localize response
      const localizedParts = parts.map(part =>
        this.localizePartResponse(part, language as 'en' | 'ar')
      );

      const response: ApiResponse = {
        success: true,
        data: localizedParts,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  // =================================
  // Bulk Operations
  // =================================

  /**
   * Perform bulk operation on parts
   */
  async bulkOperation(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      // Validate request data
      const validation = validateRequest(req.body, bulkOperationSchema);
      if (!validation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Invalid request data',
            details: validation.errors?.map(error => ({ message: error })),
          },
        });
        return;
      }

      const bulkRequest = validation.validatedData as BulkOperationRequest;
      const result = await this.bulkOperationsService.processBulkImport(bulkRequest);

      const response: ApiResponse<BulkOperationResult> = {
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  // =================================
  // Statistics and Analytics
  // =================================

  /**
   * Get parts statistics
   */
  async getPartsStatistics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const statistics = await this.partsService.getPartsStatistics();

      const response: ApiResponse = {
        success: true,
        data: statistics,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  // =================================
  // Similar Parts and Recommendations
  // =================================

  /**
   * Find similar parts
   */
  async findSimilarParts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const { limit = 10, criteria = 'all', language = 'en' } = req.query;

      // Validate part ID
      const idValidation = validateUuid(id, 'Part ID');
      if (!idValidation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_ID',
            message: idValidation.error,
          },
        });
        return;
      }

      // Validate language
      const languageValidation = validateLanguage(language as string);
      if (!languageValidation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_LANGUAGE',
            message: languageValidation.error,
          },
        });
        return;
      }

      const similarParts = await this.partsService.findSimilarParts(
        id,
        parseInt(limit as string),
        criteria as 'category' | 'brand' | 'specifications' | 'all'
      );

      // Localize response
      const localizedParts = similarParts.map(part =>
        this.localizePartResponse(part, language as 'en' | 'ar')
      );

      const response: ApiResponse = {
        success: true,
        data: localizedParts,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  // =================================
  // Helper Methods
  // =================================

  /**
   * Localize part response based on language preference
   */
  private localizePartResponse(part: any, language: 'en' | 'ar'): any {
    const localizedPart = { ...part };

    // Localize text fields
    if (part.name) {
      localizedPart.localizedName = getLocalizedField(part, 'name', language);
    }

    if (part.description) {
      localizedPart.localizedDescription = getLocalizedField(part, 'description', language);
    }

    // Localize category
    if (part.category) {
      localizedPart.category = {
        ...part.category,
        localizedName: getLocalizedField(part.category, 'name', language),
      };
    }

    // Localize brand
    if (part.brand) {
      localizedPart.brand = {
        ...part.brand,
        localizedName: getLocalizedField(part.brand, 'name', language),
      };
    }

    // Format price if available
    if (part.msrp) {
      localizedPart.formattedPrice = formatPrice(part.msrp, 'USD', language);
    }

    // Format relative time
    if (part.createdAt) {
      localizedPart.createdAgo = formatRelativeTime(part.createdAt, language);
    }

    return localizedPart;
  }

  /**
   * Handle file uploads for part images
   */
  async uploadPartImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { partId } = req.params;
      const { imageType = 'gallery', altText, altTextAr } = req.body;
      const file = req.file;

      if (!file) {
        res.status(400).json({
          success: false,
          error: {
            code: 'NO_FILE',
            message: 'No image file provided',
          },
        });
        return;
      }

      // Validate file
      const fileValidation = validateImageFile(file);
      if (!fileValidation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_FILE',
            message: 'Invalid image file',
            details: fileValidation.errors?.map(error => ({ message: error })),
          },
        });
        return;
      }

      // Get user info from JWT token
      const user = req.user as JwtPayload;
      const uploadedBy = user?.userId;

      const uploadRequest = {
        partId,
        imageFile: file,
        imageType,
        altText,
        altTextAr,
        uploadedBy,
      };

      const result = await this.imageService.uploadImage(uploadRequest);

      const response: ApiResponse = {
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.status(201).json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get part images
   */
  async getPartImages(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { partId } = req.params;
      const { imageType, activeOnly = 'true' } = req.query;

      const images = await this.imageService.getPartImages(partId, {
        imageType: imageType as any,
        activeOnly: activeOnly === 'true',
      });

      const response: ApiResponse = {
        success: true,
        data: images,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Delete part image
   */
  async deletePartImage(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { imageId } = req.params;
      const { deleteFiles = 'false' } = req.query;

      const success = await this.imageService.deleteImage(
        imageId,
        deleteFiles === 'true'
      );

      if (!success) {
        res.status(404).json({
          success: false,
          error: {
            code: 'IMAGE_NOT_FOUND',
            message: 'Image not found',
          },
        });
        return;
      }

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }

  /**
   * Check part compatibility
   */
  async checkCompatibility(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { vin, makeId, modelId, trimId, year, partNumber, categoryId } = req.query;
      const { includeUnconfirmed = 'false', minConfidence = '0.5', language = 'en' } = req.query;

      // Validate language
      const languageValidation = validateLanguage(language as string);
      if (!languageValidation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_LANGUAGE',
            message: languageValidation.error,
          },
        });
        return;
      }

      const compatibilityRequest = {
        vin: vin as string,
        makeId: makeId as string,
        modelId: modelId as string,
        trimId: trimId as string,
        year: year ? parseInt(year as string) : undefined,
        partNumber: partNumber as string,
        categoryId: categoryId as string,
        includeUnconfirmed: includeUnconfirmed === 'true',
        minConfidence: parseFloat(minConfidence as string),
      };

      const result = await this.compatibilityService.checkCompatibility(compatibilityRequest);

      const response: ApiResponse = {
        success: true,
        data: result,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }

  /**
   * Get compatible parts for a vehicle
   */
  async getCompatibleParts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { vehicleId } = req.params;
      const { categoryId, brandId, minConfidence, includeUnconfirmed, limit, language = 'en' } = req.query;

      // Validate language
      const languageValidation = validateLanguage(language as string);
      if (!languageValidation.isValid) {
        res.status(400).json({
          success: false,
          error: {
            code: 'INVALID_LANGUAGE',
            message: languageValidation.error,
          },
        });
        return;
      }

      const compatibleParts = await this.compatibilityService.findCompatibleParts(vehicleId, {
        categoryId: categoryId as string,
        brandId: brandId as string,
        minConfidence: minConfidence ? parseFloat(minConfidence as string) : undefined,
        includeUnconfirmed: includeUnconfirmed === 'true',
        limit: limit ? parseInt(limit as string) : undefined,
      });

      const response: ApiResponse = {
        success: true,
        data: compatibleParts,
        meta: {
          timestamp: new Date().toISOString(),
          requestId: req.headers['x-request-id'] as string,
        },
      };

      res.json(response);
    } catch (error) {
      next(error);
    }
  }
}

export default PartsController;