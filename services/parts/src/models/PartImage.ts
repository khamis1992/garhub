import { DatabaseManager } from '../../config/database';
import { BaseEntity, PaginatedResponse, PaginationParams } from '@garhub/shared/types';

export interface PartImage {
  id: string;
  partId: string;
  imageUrl: string;
  thumbnailUrl?: string;
  imageType: 'main' | 'gallery' | 'detail' | 'technical' | 'installation';
  altText?: string;
  altTextAr?: string;
  sortOrder: number;
  fileSize: number;
  dimensions: {
    width: number;
    height: number;
  };
  format: string;
  uploadedBy: string;
  isActive: boolean;
  metadata: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface CreatePartImageRequest {
  partId: string;
  imageUrl: string;
  thumbnailUrl?: string;
  imageType?: 'main' | 'gallery' | 'detail' | 'technical' | 'installation';
  altText?: string;
  altTextAr?: string;
  sortOrder?: number;
  fileSize: number;
  dimensions: {
    width: number;
    height: number;
  };
  format: string;
  uploadedBy: string;
  isActive?: boolean;
  metadata?: Record<string, any>;
}

export interface UpdatePartImageRequest extends Partial<CreatePartImageRequest> {
  id: string;
}

export class PartImageModel {
  private db: DatabaseManager;

  constructor(db: DatabaseManager) {
    this.db = db;
  }

  /**
   * Create a new part image
   */
  async createPartImage(imageData: CreatePartImageRequest): Promise<PartImage> {
    const {
      partId,
      imageUrl,
      thumbnailUrl,
      imageType = 'gallery',
      altText,
      altTextAr,
      sortOrder = 0,
      fileSize,
      dimensions,
      format,
      uploadedBy,
      isActive = true,
      metadata = {},
    } = imageData;

    // If this is a main image, update existing main image to gallery
    if (imageType === 'main') {
      await this.updateExistingMainImage(partId);
    }

    const query = `
      INSERT INTO parts_images (
        id, part_id, image_url, thumbnail_url, image_type,
        alt_text, alt_text_ar, sort_order, file_size,
        dimensions, format, uploaded_by, is_active,
        metadata, created_at, updated_at
      ) VALUES (
        gen_random_uuid(),
        $1, $2, $3, $4,
        $5, $6, $7, $8,
        $9, $10, $11, $12,
        $13,
        NOW(),
        NOW()
      )
      RETURNING *
    `;

    const result = await this.db.query<PartImage>(query, [
      partId,
      imageUrl,
      thumbnailUrl,
      imageType,
      altText,
      altTextAr,
      sortOrder,
      fileSize,
      JSON.stringify(dimensions),
      format,
      uploadedBy,
      isActive,
      JSON.stringify(metadata),
    ]);

    return result.rows[0];
  }

  /**
   * Update an existing part image
   */
  async updatePartImage(imageId: string, updateData: UpdatePartImageRequest): Promise<PartImage> {
    const updateFields: string[] = [];
    const updateValues: any[] = [];
    let paramIndex = 1;

    // Build dynamic update query
    const allowedFields = [
      'imageUrl', 'thumbnailUrl', 'imageType', 'altText', 'altTextAr',
      'sortOrder', 'fileSize', 'dimensions', 'format', 'isActive', 'metadata'
    ];

    for (const field of allowedFields) {
      if (updateData[field as keyof UpdatePartImageRequest] !== undefined) {
        const fieldMap: Record<string, string> = {
          imageUrl: 'image_url',
          thumbnailUrl: 'thumbnail_url',
          imageType: 'image_type',
          altText: 'alt_text',
          altTextAr: 'alt_text_ar',
          sortOrder: 'sort_order',
          fileSize: 'file_size',
          dimensions: 'dimensions',
          format: 'format',
          isActive: 'is_active',
          metadata: 'metadata'
        };

        const dbField = fieldMap[field];
        const value = updateData[field as keyof UpdatePartImageRequest];

        if (field === 'imageType' && value === 'main') {
          // Get the part ID first
          const currentImage = await this.getImageById(imageId);
          if (currentImage) {
            await this.updateExistingMainImage(currentImage.partId);
          }
        }

        if (typeof value === 'object' && value !== null) {
          updateFields.push(`${dbField} = $${paramIndex}`);
          updateValues.push(JSON.stringify(value));
        } else {
          updateFields.push(`${dbField} = $${paramIndex}`);
          updateValues.push(value);
        }
        paramIndex++;
      }
    }

    // Add updated_at timestamp
    updateFields.push(`updated_at = NOW()`);
    updateValues.push(imageId);

    const query = `
      UPDATE parts_images
      SET ${updateFields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await this.db.query<PartImage>(query, updateValues);
    return result.rows[0];
  }

  /**
   * Get an image by ID
   */
  async getImageById(imageId: string): Promise<PartImage | null> {
    const query = 'SELECT * FROM parts_images WHERE id = $1';
    const result = await this.db.query<PartImage>(query, [imageId]);
    return result.rows[0] || null;
  }

  /**
   * Get all images for a part
   */
  async getPartImages(
    partId: string,
    options: {
      imageType?: 'main' | 'gallery' | 'detail' | 'technical' | 'installation';
      activeOnly?: boolean;
      includeInactive?: boolean;
    } = {}
  ): Promise<PartImage[]> {
    const { imageType, activeOnly = true, includeInactive = false } = options;

    let query = 'SELECT * FROM parts_images WHERE part_id = $1';
    const values = [partId];

    if (imageType) {
      query += ' AND image_type = $2';
      values.push(imageType);
    }

    if (activeOnly && !includeInactive) {
      query += ' AND is_active = true';
    }

    query += ' ORDER BY sort_order ASC, created_at ASC';

    const result = await this.db.query<PartImage>(query, values);
    return result.rows;
  }

  /**
   * Get main image for a part
   */
  async getMainImage(partId: string): Promise<PartImage | null> {
    const query = `
      SELECT * FROM parts_images
      WHERE part_id = $1 AND image_type = 'main' AND is_active = true
      ORDER BY sort_order ASC
      LIMIT 1
    `;

    const result = await this.db.query<PartImage>(query, [partId]);
    return result.rows[0] || null;
  }

  /**
   * Get gallery images for a part
   */
  async getGalleryImages(partId: string, limit = 10): Promise<PartImage[]> {
    const query = `
      SELECT * FROM parts_images
      WHERE part_id = $1 AND image_type = 'gallery' AND is_active = true
      ORDER BY sort_order ASC, created_at DESC
      LIMIT $2
    `;

    const result = await this.db.query<PartImage>(query, [partId, limit]);
    return result.rows;
  }

  /**
   * Get technical images for a part
   */
  async getTechnicalImages(partId: string): Promise<PartImage[]> {
    const query = `
      SELECT * FROM parts_images
      WHERE part_id = $1 AND image_type = 'technical' AND is_active = true
      ORDER BY sort_order ASC, created_at DESC
    `;

    const result = await this.db.query<PartImage>(query, [partId]);
    return result.rows;
  }

  /**
   * Get images with pagination
   */
  async getImagesPaginated(
    params: PaginationParams & {
      partId?: string;
      imageType?: string;
      uploadedBy?: string;
      format?: string;
    }
  ): Promise<PaginatedResponse<PartImage>> {
    const {
      page = 1,
      limit = 20,
      partId,
      imageType,
      uploadedBy,
      format,
    } = params;

    const offset = (page - 1) * limit;
    const conditions: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    // Build WHERE conditions
    if (partId) {
      conditions.push(`part_id = $${paramIndex}`);
      values.push(partId);
      paramIndex++;
    }

    if (imageType) {
      conditions.push(`image_type = $${paramIndex}`);
      values.push(imageType);
      paramIndex++;
    }

    if (uploadedBy) {
      conditions.push(`uploaded_by = $${paramIndex}`);
      values.push(uploadedBy);
      paramIndex++;
    }

    if (format) {
      conditions.push(`format = $${paramIndex}`);
      values.push(format);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM parts_images
      ${whereClause}
    `;
    const countResult = await this.db.query<{ total: string }>(countQuery, values);
    const total = parseInt(countResult.rows[0].total);

    // Get paginated results
    const dataQuery = `
      SELECT * FROM parts_images
      ${whereClause}
      ORDER BY sort_order ASC, created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    values.push(limit, offset);

    const dataResult = await this.db.query<PartImage>(dataQuery, values);

    return {
      data: dataResult.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page < Math.ceil(total / limit),
        hasPrev: page > 1,
      },
    };
  }

  /**
   * Delete an image
   */
  async deleteImage(imageId: string): Promise<boolean> {
    const query = 'DELETE FROM parts_images WHERE id = $1';
    const result = await this.db.query(query, [imageId]);
    return result.rowCount > 0;
  }

  /**
   * Soft delete an image (set inactive)
   */
  async deactivateImage(imageId: string): Promise<boolean> {
    const query = `
      UPDATE parts_images
      SET is_active = false, updated_at = NOW()
      WHERE id = $1
    `;
    const result = await this.db.query(query, [imageId]);
    return result.rowCount > 0;
  }

  /**
   * Reorder images for a part
   */
  async reorderPartImages(partId: string, imageOrders: Array<{ imageId: string; sortOrder: number }>): Promise<PartImage[]> {
    const results: PartImage[] = [];

    for (const { imageId, sortOrder } of imageOrders) {
      const query = `
        UPDATE parts_images
        SET sort_order = $1, updated_at = NOW()
        WHERE id = $2 AND part_id = $3
        RETURNING *
      `;
      const result = await this.db.query<PartImage>(query, [sortOrder, imageId, partId]);
      if (result.rows[0]) {
        results.push(result.rows[0]);
      }
    }

    return results;
  }

  /**
   * Set main image for a part
   */
  async setMainImage(partId: string, imageId: string): Promise<PartImage> {
    // First, update existing main image to gallery
    await this.updateExistingMainImage(partId);

    // Then set the new main image
    const query = `
      UPDATE parts_images
      SET image_type = 'main', sort_order = 0, updated_at = NOW()
      WHERE id = $1 AND part_id = $2
      RETURNING *
    `;

    const result = await this.db.query<PartImage>(query, [imageId, partId]);
    return result.rows[0];
  }

  /**
   * Get image statistics
   */
  async getImageStatistics(partId?: string): Promise<{
    totalImages: number;
    activeImages: number;
    imagesByType: Record<string, number>;
    totalFileSize: number;
    averageFileSize: number;
    mostCommonFormat: string;
  }> {
    let whereClause = partId ? 'WHERE part_id = $1' : '';
    const values = partId ? [partId] : [];

    const query = `
      SELECT
        COUNT(*) as total_images,
        COUNT(CASE WHEN is_active = true THEN 1 END) as active_images,
        COUNT(CASE WHEN image_type = 'main' THEN 1 END) as main_images,
        COUNT(CASE WHEN image_type = 'gallery' THEN 1 END) as gallery_images,
        COUNT(CASE WHEN image_type = 'detail' THEN 1 END) as detail_images,
        COUNT(CASE WHEN image_type = 'technical' THEN 1 END) as technical_images,
        COUNT(CASE WHEN image_type = 'installation' THEN 1 END) as installation_images,
        SUM(file_size) as total_file_size,
        AVG(file_size) as avg_file_size,
        mode() WITHIN GROUP (ORDER BY format) as most_common_format
      FROM parts_images
      ${whereClause}
    `;

    const result = await this.db.query(query, values);
    const stats = result.rows[0];

    return {
      totalImages: parseInt(stats.total_images),
      activeImages: parseInt(stats.active_images),
      imagesByType: {
        main: parseInt(stats.main_images),
        gallery: parseInt(stats.gallery_images),
        detail: parseInt(stats.detail_images),
        technical: parseInt(stats.technical_images),
        installation: parseInt(stats.installation_images),
      },
      totalFileSize: parseInt(stats.total_file_size) || 0,
      averageFileSize: parseInt(stats.avg_file_size) || 0,
      mostCommonFormat: stats.most_common_format || 'unknown',
    };
  }

  /**
   * Get large images (above size threshold)
   */
  async getLargeImages(thresholdBytes = 5 * 1024 * 1024): Promise<PartImage[]> {
    const query = `
      SELECT * FROM parts_images
      WHERE file_size > $1 AND is_active = true
      ORDER BY file_size DESC
    `;

    const result = await this.db.query<PartImage>(query, [thresholdBytes]);
    return result.rows;
  }

  /**
   * Get unused images (not associated with any active part)
   */
  async getUnusedImages(): Promise<PartImage[]> {
    const query = `
      SELECT pi.* FROM parts_images pi
      LEFT JOIN parts p ON pi.part_id = p.id
      WHERE p.id IS NULL OR p.status != 'active'
      ORDER BY pi.created_at DESC
    `;

    const result = await this.db.query<PartImage>(query);
    return result.rows;
  }

  /**
   * Bulk delete unused images
   */
  async deleteUnusedImages(): Promise<number> {
    const query = `
      DELETE FROM parts_images
      WHERE part_id NOT IN (SELECT id FROM parts WHERE status = 'active')
    `;

    const result = await this.db.query(query);
    return result.rowCount || 0;
  }

  /**
   * Update existing main image to gallery type
   */
  private async updateExistingMainImage(partId: string): Promise<void> {
    const query = `
      UPDATE parts_images
      SET image_type = 'gallery', updated_at = NOW()
      WHERE part_id = $1 AND image_type = 'main'
    `;

    await this.db.query(query, [partId]);
  }

  /**
   * Validate image URL format and accessibility
   */
  async validateImageUrl(imageUrl: string): Promise<boolean> {
    // Basic URL format validation
    try {
      new URL(imageUrl);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Get images by uploader
   */
  async getImagesByUploader(
    uploadedBy: string,
    limit = 50
  ): Promise<PartImage[]> {
    const query = `
      SELECT * FROM parts_images
      WHERE uploaded_by = $1
      ORDER BY created_at DESC
      LIMIT $2
    `;

    const result = await this.db.query<PartImage>(query, [uploadedBy, limit]);
    return result.rows;
  }

  /**
   * Update image alt text
   */
  async updateImageAltText(
    imageId: string,
    altText?: string,
    altTextAr?: string
  ): Promise<PartImage> {
    const query = `
      UPDATE parts_images
      SET alt_text = $1, alt_text_ar = $2, updated_at = NOW()
      WHERE id = $3
      RETURNING *
    `;

    const result = await this.db.query<PartImage>(query, [altText, altTextAr, imageId]);
    return result.rows[0];
  }
}

export default PartImageModel;