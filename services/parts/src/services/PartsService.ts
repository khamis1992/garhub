import { DatabaseManager } from '../config/database';
import {
  PartsModel,
  CreatePartRequest,
  UpdatePartRequest,
  PartSearchParams
} from '../models/Part';
import {
  PartCategoryModel,
  CreateCategoryRequest,
  UpdateCategoryRequest
} from '../models/PartCategory';
import {
  PartBrandModel,
  CreateBrandRequest,
  UpdateBrandRequest
} from '../models/PartBrand';
import {
  PartImageModel,
  CreatePartImageRequest,
  UpdatePartImageRequest,
  PartImage
} from '../models/PartImage';
import {
  Part,
  PartsCategory,
  PartsBrand,
  PartCondition,
  PartStatus,
  ApiResponse,
  PaginatedResponse
} from '@garhub/shared/types';

export interface PartWithDetails extends Part {
  category?: PartsCategory;
  brand?: PartsBrand;
  images?: PartImage[];
}

export interface BulkPartOperation {
  operation: 'create' | 'update' | 'delete';
  parts: Array<CreatePartRequest | UpdatePartRequest>;
  options?: {
    validateOnly?: boolean;
    continueOnError?: boolean;
    updateExisting?: boolean;
    conflictResolution?: 'skip' | 'update' | 'replace';
  };
}

export class PartsService {
  private partsModel: PartsModel;
  private categoryModel: PartCategoryModel;
  private brandModel: PartBrandModel;
  private imageModel: PartImageModel;
  private db: DatabaseManager;

  constructor(db: DatabaseManager) {
    this.db = db;
    this.partsModel = new PartsModel(db);
    this.categoryModel = new PartCategoryModel(db);
    this.brandModel = new PartBrandModel(db);
    this.imageModel = new PartImageModel(db);
  }

  // =================================
  // Part CRUD Operations
  // =================================

  /**
   * Create a new part
   */
  async createPart(partData: CreatePartRequest): Promise<Part> {
    try {
      // Validate required fields
      if (!partData.categoryId) {
        throw new Error('Category ID is required');
      }

      if (!partData.brandId) {
        throw new Error('Brand ID is required');
      }

      if (!partData.partNumber) {
        throw new Error('Part number is required');
      }

      // Validate category exists
      const category = await this.categoryModel.getCategoryById(partData.categoryId);
      if (!category) {
        throw new Error('Category not found');
      }

      // Validate brand exists
      const brand = await this.brandModel.getBrandById(partData.brandId);
      if (!brand) {
        throw new Error('Brand not found');
      }

      // Check if part number already exists
      const existingPart = await this.partsModel.partNumberExists(partData.partNumber);
      if (existingPart) {
        throw new Error('Part number already exists');
      }

      // Create the part
      const part = await this.partsModel.createPart(partData);

      // Update search keywords
      await this.partsModel.updateSearchKeywords(part.id);

      return part;
    } catch (error) {
      console.error('Error creating part:', error);
      throw error;
    }
  }

  /**
   * Update an existing part
   */
  async updatePart(partId: string, updateData: UpdatePartRequest): Promise<Part> {
    try {
      // Check if part exists
      const existingPart = await this.partsModel.getPartById(partId);
      if (!existingPart) {
        throw new Error('Part not found');
      }

      // Validate category if provided
      if (updateData.categoryId) {
        const category = await this.categoryModel.getCategoryById(updateData.categoryId);
        if (!category) {
          throw new Error('Category not found');
        }
      }

      // Validate brand if provided
      if (updateData.brandId) {
        const brand = await this.brandModel.getBrandById(updateData.brandId);
        if (!brand) {
          throw new Error('Brand not found');
        }
      }

      // Check for part number conflicts
      if (updateData.partNumber && updateData.partNumber !== existingPart.partNumber) {
        const partNumberExists = await this.partsModel.partNumberExists(
          updateData.partNumber,
          partId
        );
        if (partNumberExists) {
          throw new Error('Part number already exists');
        }
      }

      // Update the part
      const updatedPart = await this.partsModel.updatePart(partId, updateData);

      // Update search keywords if relevant fields changed
      const relevantFieldsChanged = [
        'name', 'nameAr', 'partNumber', 'oemNumber', 'material', 'color', 'positionVehicle'
      ].some(field => updateData[field as keyof UpdatePartRequest] !== undefined);

      if (relevantFieldsChanged) {
        await this.partsModel.updateSearchKeywords(partId);
      }

      return updatedPart;
    } catch (error) {
      console.error('Error updating part:', error);
      throw error;
    }
  }

  /**
   * Get a part by ID with optional details
   */
  async getPartById(
    partId: string,
    includeDetails = false,
    language: 'en' | 'ar' = 'en'
  ): Promise<PartWithDetails | null> {
    try {
      const part = await this.partsModel.getPartById(partId);
      if (!part) {
        return null;
      }

      const result: PartWithDetails = part;

      if (includeDetails) {
        // Get category details
        if (part.categoryId) {
          result.category = await this.categoryModel.getCategoryById(part.categoryId);
        }

        // Get brand details
        if (part.brandId) {
          result.brand = await this.brandModel.getBrandById(part.brandId);
        }

        // Get images
        result.images = await this.imageModel.getPartImages(part.id);
      }

      return result;
    } catch (error) {
      console.error('Error getting part by ID:', error);
      throw error;
    }
  }

  /**
   * Search parts with advanced filters
   */
  async searchParts(
    params: PartSearchParams,
    includeDetails = false
  ): Promise<PaginatedResponse<PartWithDetails>> {
    try {
      const searchResult = await this.partsModel.searchParts(params);

      if (!includeDetails) {
        return searchResult as PaginatedResponse<PartWithDetails>;
      }

      // Enrich with details
      const enrichedData = await Promise.all(
        searchResult.data.map(async (part) => {
          const enriched = part as PartWithDetails;

          // Get category details
          if (part.categoryId) {
            enriched.category = await this.categoryModel.getCategoryById(part.categoryId);
          }

          // Get brand details
          if (part.brandId) {
            enriched.brand = await this.brandModel.getBrandById(part.brandId);
          }

          // Get main image
          const mainImage = await this.imageModel.getMainImage(part.id);
          enriched.images = mainImage ? [mainImage] : [];

          return enriched;
        })
      );

      return {
        ...searchResult,
        data: enrichedData,
      };
    } catch (error) {
      console.error('Error searching parts:', error);
      throw error;
    }
  }

  /**
   * Delete a part (soft delete)
   */
  async deletePart(partId: string): Promise<boolean> {
    try {
      // Check if part exists
      const part = await this.partsModel.getPartById(partId);
      if (!part) {
        throw new Error('Part not found');
      }

      // Soft delete the part
      return await this.partsModel.deletePart(partId);
    } catch (error) {
      console.error('Error deleting part:', error);
      throw error;
    }
  }

  /**
   * Get parts by category with details
   */
  async getPartsByCategory(
    categoryId: string,
    limit = 10,
    language: 'en' | 'ar' = 'en'
  ): Promise<PartWithDetails[]> {
    try {
      const parts = await this.partsModel.getPartsByCategory(categoryId, limit);

      return await Promise.all(
        parts.map(async (part) => {
          const enriched = part as PartWithDetails;

          // Get brand details
          if (part.brandId) {
            enriched.brand = await this.brandModel.getBrandById(part.brandId);
          }

          // Get main image
          const mainImage = await this.imageModel.getMainImage(part.id);
          enriched.images = mainImage ? [mainImage] : [];

          return enriched;
        })
      );
    } catch (error) {
      console.error('Error getting parts by category:', error);
      throw error;
    }
  }

  /**
   * Get parts by brand with details
   */
  async getPartsByBrand(
    brandId: string,
    limit = 10,
    language: 'en' | 'ar' = 'en'
  ): Promise<PartWithDetails[]> {
    try {
      const parts = await this.partsModel.getPartsByBrand(brandId, limit);

      return await Promise.all(
        parts.map(async (part) => {
          const enriched = part as PartWithDetails;

          // Get category details
          if (part.categoryId) {
            enriched.category = await this.categoryModel.getCategoryById(part.categoryId);
          }

          // Get main image
          const mainImage = await this.imageModel.getMainImage(part.id);
          enriched.images = mainImage ? [mainImage] : [];

          return enriched;
        })
      );
    } catch (error) {
      console.error('Error getting parts by brand:', error);
      throw error;
    }
  }

  /**
   * Get featured parts
   */
  async getFeaturedParts(
    limit = 10,
    language: 'en' | 'ar' = 'en'
  ): Promise<PartWithDetails[]> {
    try {
      const parts = await this.partsModel.getFeaturedParts(limit);

      return await Promise.all(
        parts.map(async (part) => {
          const enriched = part as PartWithDetails;

          // Get category details
          if (part.categoryId) {
            enriched.category = await this.categoryModel.getCategoryById(part.categoryId);
          }

          // Get brand details
          if (part.brandId) {
            enriched.brand = await this.brandModel.getBrandById(part.brandId);
          }

          // Get main image
          const mainImage = await this.imageModel.getMainImage(part.id);
          enriched.images = mainImage ? [mainImage] : [];

          return enriched;
        })
      );
    } catch (error) {
      console.error('Error getting featured parts:', error);
      throw error;
    }
  }

  // =================================
  // Bulk Operations
  // =================================

  /**
   * Perform bulk operations on parts
   */
  async bulkOperation(bulkOp: BulkPartOperation): Promise<{
    totalItems: number;
    successfulItems: Part[];
    failedItems: Array<{ item: any; error: string }>;
    errors: string[];
  }> {
    const { operation, parts, options = {} } = bulkOp;
    const { validateOnly = false, continueOnError = true } = options;

    const successfulItems: Part[] = [];
    const failedItems: Array<{ item: any; error: string }> = [];
    const errors: string[] = [];

    console.log(`Starting bulk ${operation} for ${parts.length} parts`);

    for (const partItem of parts) {
      try {
        if (validateOnly) {
          // Validate the item
          if (operation === 'create') {
            await this.validateCreatePartData(partItem as CreatePartRequest);
          } else if (operation === 'update') {
            await this.validateUpdatePartData(partItem as UpdatePartRequest);
          }
        } else {
          // Perform the actual operation
          let result: Part;

          if (operation === 'create') {
            result = await this.createPart(partItem as CreatePartRequest);
          } else if (operation === 'update') {
            const updateData = partItem as UpdatePartRequest;
            result = await this.updatePart(updateData.id!, updateData);
          } else if (operation === 'delete') {
            const success = await this.deletePart((partItem as any).id);
            if (!success) {
              throw new Error('Failed to delete part');
            }
            continue; // Delete operations don't return a part
          } else {
            throw new Error(`Unsupported bulk operation: ${operation}`);
          }

          successfulItems.push(result);
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        failedItems.push({ item: partItem, error: errorMessage });
        errors.push(`${errorMessage} for item: ${JSON.stringify(partItem)}`);

        if (!continueOnError) {
          break;
        }
      }
    }

    console.log(`Bulk ${operation} completed. Success: ${successfulItems.length}, Failed: ${failedItems.length}`);

    return {
      totalItems: parts.length,
      successfulItems,
      failedItems,
      errors,
    };
  }

  // =================================
  // Validation Methods
  // =================================

  /**
   * Validate create part data
   */
  private async validateCreatePartData(partData: CreatePartRequest): Promise<void> {
    if (!partData.categoryId) {
      throw new Error('Category ID is required');
    }

    if (!partData.brandId) {
      throw new Error('Brand ID is required');
    }

    if (!partData.partNumber) {
      throw new Error('Part number is required');
    }

    if (!partData.name) {
      throw new Error('Part name is required');
    }

    // Validate category exists
    const category = await this.categoryModel.getCategoryById(partData.categoryId);
    if (!category) {
      throw new Error('Category not found');
    }

    // Validate brand exists
    const brand = await this.brandModel.getBrandById(partData.brandId);
    if (!brand) {
      throw new Error('Brand not found');
    }

    // Check for part number conflicts
    if (await this.partsModel.partNumberExists(partData.partNumber)) {
      throw new Error('Part number already exists');
    }
  }

  /**
   * Validate update part data
   */
  private async validateUpdatePartData(partData: UpdatePartRequest): Promise<void> {
    if (!partData.id) {
      throw new Error('Part ID is required for update');
    }

    // Check if part exists
    const existingPart = await this.partsModel.getPartById(partData.id);
    if (!existingPart) {
      throw new Error('Part not found');
    }

    // Validate category if provided
    if (partData.categoryId) {
      const category = await this.categoryModel.getCategoryById(partData.categoryId);
      if (!category) {
        throw new Error('Category not found');
      }
    }

    // Validate brand if provided
    if (partData.brandId) {
      const brand = await this.brandModel.getBrandById(partData.brandId);
      if (!brand) {
        throw new Error('Brand not found');
      }
    }

    // Check for part number conflicts
    if (partData.partNumber && partData.partNumber !== existingPart.partNumber) {
      if (await this.partsModel.partNumberExists(partData.partNumber, partData.id)) {
        throw new Error('Part number already exists');
      }
    }
  }

  // =================================
  // Statistics and Analytics
  // =================================

  /**
   * Get parts statistics
   */
  async getPartsStatistics(): Promise<{
    totalParts: number;
    activeParts: number;
    inactiveParts: number;
    partsByCondition: Record<PartCondition, number>;
    partsByStatus: Record<PartStatus, number>;
    topCategories: Array<{ category: string; count: number }>;
    topBrands: Array<{ brand: string; count: number }>;
  }> {
    try {
      const statsQuery = `
        SELECT
          COUNT(*) as total_parts,
          COUNT(CASE WHEN status = 'active' THEN 1 END) as active_parts,
          COUNT(CASE WHEN status = 'inactive' THEN 1 END) as inactive_parts,
          COUNT(CASE WHEN condition = 'new' THEN 1 END) as new_parts,
          COUNT(CASE WHEN condition = 'refurbished' THEN 1 END) as refurbished_parts,
          COUNT(CASE WHEN condition = 'used' THEN 1 END) as used_parts,
          COUNT(CASE WHEN condition = 'remanufactured' THEN 1 END) as remanufactured_parts,
          COUNT(CASE WHEN condition = 'oem_takeoff' THEN 1 END) as oem_takeoff_parts,
          COUNT(CASE WHEN condition = 'core' THEN 1 END) as core_parts
        FROM parts
      `;

      const statusQuery = `
        SELECT
          COUNT(CASE WHEN status = 'active' THEN 1 END) as active_count,
          COUNT(CASE WHEN status = 'inactive' THEN 1 END) as inactive_count,
          COUNT(CASE WHEN status = 'discontinued' THEN 1 END) as discontinued_count,
          COUNT(CASE WHEN status = 'superseded' THEN 1 END) as superseded_count,
          COUNT(CASE WHEN status = 'restricted' THEN 1 END) as restricted_count
        FROM parts
      `;

      const categoryQuery = `
        SELECT
          pc.name as category_name,
          COUNT(p.id) as count
        FROM parts p
        JOIN parts_categories pc ON p.category_id = pc.id
        WHERE p.status = 'active'
        GROUP BY pc.name
        ORDER BY count DESC
        LIMIT 10
      `;

      const brandQuery = `
        SELECT
          pb.name as brand_name,
          COUNT(p.id) as count
        FROM parts p
        JOIN parts_brands pb ON p.brand_id = pb.id
        WHERE p.status = 'active'
        GROUP BY pb.name
        ORDER BY count DESC
        LIMIT 10
      `;

      const [statsResult, statusResult, categoryResult, brandResult] = await Promise.all([
        this.db.query(statsQuery),
        this.db.query(statusQuery),
        this.db.query(categoryQuery),
        this.db.query(brandQuery),
      ]);

      const stats = statsResult.rows[0];

      return {
        totalParts: parseInt(stats.total_parts),
        activeParts: parseInt(stats.active_parts),
        inactiveParts: parseInt(stats.inactive_parts),
        partsByCondition: {
          new: parseInt(stats.new_parts),
          refurbished: parseInt(stats.refurbished_parts),
          used: parseInt(stats.used_parts),
          remanufactured: parseInt(stats.remanufactured_parts),
          oem_takeoff: parseInt(stats.oem_takeoff_parts),
          core: parseInt(stats.core_parts),
        },
        partsByStatus: {
          active: parseInt(statusResult.rows[0].active_count),
          inactive: parseInt(statusResult.rows[0].inactive_count),
          discontinued: parseInt(statusResult.rows[0].discontinued_count),
          superseded: parseInt(statusResult.rows[0].superseded_count),
          restricted: parseInt(statusResult.rows[0].restricted_count),
        },
        topCategories: categoryResult.rows.map(row => ({
          category: row.category_name,
          count: parseInt(row.count),
        })),
        topBrands: brandResult.rows.map(row => ({
          brand: row.brand_name,
          count: parseInt(row.count),
        })),
      };
    } catch (error) {
      console.error('Error getting parts statistics:', error);
      throw error;
    }
  }

  // =================================
  // Search and Recommendation Methods
  // =================================

  /**
   * Find similar parts based on various criteria
   */
  async findSimilarParts(
    partId: string,
    limit = 10,
    criteria: 'category' | 'brand' | 'specifications' | 'all' = 'all'
  ): Promise<Part[]> {
    try {
      const part = await this.partsModel.getPartById(partId);
      if (!part) {
        throw new Error('Part not found');
      }

      let query = `
        SELECT DISTINCT p.* FROM parts p
        WHERE p.id != $1 AND p.status = 'active'
      `;
      const values = [partId];
      let paramIndex = 2;

      switch (criteria) {
        case 'category':
          query += ` AND p.category_id = $${paramIndex}`;
          values.push(part.categoryId);
          paramIndex++;
          break;
        case 'brand':
          query += ` AND p.brand_id = $${paramIndex}`;
          values.push(part.brandId);
          paramIndex++;
          break;
        case 'specifications':
          query += ` AND p.material = $${paramIndex}`;
          values.push(part.material);
          paramIndex++;

          query += ` AND ABS(p.weight - COALESCE($${paramIndex}, 0)) < 0.5`;
          values.push(part.weight || 0);
          paramIndex++;
          break;
        case 'all':
        default:
          query += ` AND (
            p.category_id = $${paramIndex} OR
            p.brand_id = $${paramIndex + 1} OR
            (p.material = $${paramIndex + 2} AND
             ABS(p.weight - COALESCE($${paramIndex + 3}, 0)) < 0.5)
          )`;
          values.push(
            part.categoryId,
            part.brandId,
            part.material,
            part.weight || 0
          );
          paramIndex += 4;
          break;
      }

      query += ` ORDER BY p.featured DESC, p.created_at DESC LIMIT $${paramIndex}`;
      values.push(limit);

      const result = await this.db.query(query, values);
      return result.rows;
    } catch (error) {
      console.error('Error finding similar parts:', error);
      throw error;
    }
  }

  /**
   * Get parts with low stock (if inventory is tracked)
   */
  async getLowStockParts(threshold = 5): Promise<Part[]> {
    try {
      // This would typically join with inventory table
      // For now, return featured parts as placeholder
      return await this.partsModel.getFeaturedParts(threshold);
    } catch (error) {
      console.error('Error getting low stock parts:', error);
      throw error;
    }
  }

  /**
   * Update part inventory status (placeholder for future inventory integration)
   */
  async updatePartInventoryStatus(partId: string, status: string): Promise<void> {
    try {
      console.log(`Updating inventory status for part ${partId} to ${status}`);
      // This would integrate with inventory service
    } catch (error) {
      console.error('Error updating part inventory status:', error);
      throw error;
    }
  }
}

export default PartsService;