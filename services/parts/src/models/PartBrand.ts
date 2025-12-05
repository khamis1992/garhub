import { DatabaseManager } from '../../config/database';
import {
  PartsBrand,
  BrandType,
  QualityRating,
  BaseEntity,
  PaginatedResponse,
  PaginationParams
} from '@garhub/shared/types';

export interface CreateBrandRequest {
  name: string;
  nameAr?: string;
  website?: string;
  description?: string;
  descriptionAr?: string;
  brandType: BrandType;
  countryOrigin?: string;
  qualityRating?: QualityRating;
  gccPresence?: boolean;
  authorizedDistributors?: string[];
  isActive?: boolean;
  sortOrder?: number;
  logoUrl?: string;
  metadata?: Record<string, any>;
}

export interface UpdateBrandRequest extends Partial<CreateBrandRequest> {
  id: string;
}

export class PartBrandModel {
  private db: DatabaseManager;

  constructor(db: DatabaseManager) {
    this.db = db;
  }

  /**
   * Create a new parts brand
   */
  async createBrand(brandData: CreateBrandRequest): Promise<PartsBrand> {
    const {
      name,
      nameAr,
      website,
      description,
      descriptionAr,
      brandType,
      countryOrigin,
      qualityRating,
      gccPresence = false,
      authorizedDistributors = [],
      isActive = true,
      sortOrder = 0,
      logoUrl,
      metadata = {},
    } = brandData;

    const slug = this.generateSlug(name);

    const brandQuery = `
      INSERT INTO parts_brands (
        id, name, name_ar, slug, website, description, description_ar,
        brand_type, country_origin, quality_rating, gcc_presence,
        authorized_distributors, is_active, sort_order, logo_url,
        metadata, created_at, updated_at
      ) VALUES (
        gen_random_uuid(),
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10,
        $11, $12, $13, $14,
        $15,
        NOW(),
        NOW()
      )
      RETURNING *
    `;

    const result = await this.db.query<PartsBrand>(brandQuery, [
      name,
      nameAr,
      slug,
      website,
      description,
      descriptionAr,
      brandType,
      countryOrigin,
      qualityRating,
      gccPresence,
      JSON.stringify(authorizedDistributors),
      isActive,
      sortOrder,
      logoUrl,
      JSON.stringify(metadata),
    ]);

    return result.rows[0];
  }

  /**
   * Update an existing brand
   */
  async updateBrand(brandId: string, updateData: UpdateBrandRequest): Promise<PartsBrand> {
    const updateFields: string[] = [];
    const updateValues: any[] = [];
    let paramIndex = 1;

    // Build dynamic update query
    const allowedFields = [
      'name', 'nameAr', 'website', 'description', 'descriptionAr',
      'brandType', 'countryOrigin', 'qualityRating', 'gccPresence',
      'authorizedDistributors', 'isActive', 'sortOrder', 'logoUrl',
      'metadata'
    ];

    for (const field of allowedFields) {
      if (updateData[field as keyof UpdateBrandRequest] !== undefined) {
        const fieldMap: Record<string, string> = {
          name: 'name',
          nameAr: 'name_ar',
          website: 'website',
          description: 'description',
          descriptionAr: 'description_ar',
          brandType: 'brand_type',
          countryOrigin: 'country_origin',
          qualityRating: 'quality_rating',
          gccPresence: 'gcc_presence',
          authorizedDistributors: 'authorized_distributors',
          isActive: 'is_active',
          sortOrder: 'sort_order',
          logoUrl: 'logo_url',
          metadata: 'metadata'
        };

        const dbField = fieldMap[field];
        const value = updateData[field as keyof UpdateBrandRequest];

        if (field === 'name') {
          // Update slug when name changes
          updateFields.push(`name = $${paramIndex}`);
          updateValues.push(value);
          paramIndex++;

          updateFields.push(`slug = $${paramIndex}`);
          updateValues.push(this.generateSlug(value as string));
          paramIndex++;
        } else if (Array.isArray(value) || typeof value === 'object') {
          updateFields.push(`${dbField} = $${paramIndex}`);
          updateValues.push(JSON.stringify(value));
          paramIndex++;
        } else {
          updateFields.push(`${dbField} = $${paramIndex}`);
          updateValues.push(value);
          paramIndex++;
        }
      }
    }

    // Add updated_at timestamp
    updateFields.push(`updated_at = NOW()`);
    updateValues.push(brandId);

    const query = `
      UPDATE parts_brands
      SET ${updateFields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await this.db.query<PartsBrand>(query, updateValues);
    return result.rows[0];
  }

  /**
   * Get a brand by ID
   */
  async getBrandById(brandId: string): Promise<PartsBrand | null> {
    const query = 'SELECT * FROM parts_brands WHERE id = $1';
    const result = await this.db.query<PartsBrand>(query, [brandId]);
    return result.rows[0] || null;
  }

  /**
   * Get a brand by slug
   */
  async getBrandBySlug(slug: string): Promise<PartsBrand | null> {
    const query = 'SELECT * FROM parts_brands WHERE slug = $1';
    const result = await this.db.query<PartsBrand>(query, [slug]);
    return result.rows[0] || null;
  }

  /**
   * Get all brands with pagination
   */
  async getBrandsPaginated(
    params: PaginationParams & {
      brandType?: BrandType;
      qualityRating?: QualityRating;
      gccPresence?: boolean;
      includeInactive?: boolean;
      sortBy?: 'name' | 'sort_order' | 'created_at';
    }
  ): Promise<PaginatedResponse<PartsBrand>> {
    const {
      page = 1,
      limit = 20,
      brandType,
      qualityRating,
      gccPresence,
      includeInactive = false,
      sortBy = 'sort_order'
    } = params;

    const offset = (page - 1) * limit;
    const conditions: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    // Build WHERE conditions
    if (!includeInactive) {
      conditions.push(`is_active = true`);
    }

    if (brandType) {
      conditions.push(`brand_type = $${paramIndex}`);
      values.push(brandType);
      paramIndex++;
    }

    if (qualityRating) {
      conditions.push(`quality_rating = $${paramIndex}`);
      values.push(qualityRating);
      paramIndex++;
    }

    if (gccPresence !== undefined) {
      conditions.push(`gcc_presence = $${paramIndex}`);
      values.push(gccPresence);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Build ORDER BY clause
    const validSortFields = ['name', 'sort_order', 'created_at'];
    const orderField = validSortFields.includes(sortBy) ? sortBy : 'sort_order';
    const orderDirection = sortBy === 'name' ? 'ASC' : 'ASC';

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM parts_brands
      ${whereClause}
    `;
    const countResult = await this.db.query<{ total: string }>(countQuery, values);
    const total = parseInt(countResult.rows[0].total);

    // Get paginated results
    const dataQuery = `
      SELECT * FROM parts_brands
      ${whereClause}
      ORDER BY ${orderField} ${orderDirection}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    values.push(limit, offset);

    const dataResult = await this.db.query<PartsBrand>(dataQuery, values);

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
   * Get all active brands sorted by sort order
   */
  async getAllActiveBrands(): Promise<PartsBrand[]> {
    const query = `
      SELECT * FROM parts_brands
      WHERE is_active = true
      ORDER BY sort_order ASC, name ASC
    `;
    const result = await this.db.query<PartsBrand>(query);
    return result.rows;
  }

  /**
   * Get featured brands (brands with high quality or GCC presence)
   */
  async getFeaturedBrands(limit = 20): Promise<PartsBrand[]> {
    const query = `
      SELECT * FROM parts_brands
      WHERE is_active = true
      AND (quality_rating IN ('premium', 'oem_equivalent', 'oem') OR gcc_presence = true)
      ORDER BY sort_order ASC, name ASC
      LIMIT $1
    `;
    const result = await this.db.query<PartsBrand>(query, [limit]);
    return result.rows;
  }

  /**
   * Get OEM brands
   */
  async getOemBrands(): Promise<PartsBrand[]> {
    const query = `
      SELECT * FROM parts_brands
      WHERE is_active = true AND brand_type = 'oem'
      ORDER BY sort_order ASC, name ASC
    `;
    const result = await this.db.query<PartsBrand>(query);
    return result.rows;
  }

  /**
   * Get brands by type
   */
  async getBrandsByType(brandType: BrandType): Promise<PartsBrand[]> {
    const query = `
      SELECT * FROM parts_brands
      WHERE is_active = true AND brand_type = $1
      ORDER BY sort_order ASC, name ASC
    `;
    const result = await this.db.query<PartsBrand>(query, [brandType]);
    return result.rows;
  }

  /**
   * Get GCC-focused brands
   */
  async getGccBrands(): Promise<PartsBrand[]> {
    const query = `
      SELECT * FROM parts_brands
      WHERE is_active = true AND gcc_presence = true
      ORDER BY sort_order ASC, name ASC
    `;
    const result = await this.db.query<PartsBrand>(query);
    return result.rows;
  }

  /**
   * Search brands
   */
  async searchBrands(
    query: string,
    language: 'en' | 'ar' = 'en',
    limit = 10
  ): Promise<PartsBrand[]> {
    const searchField = language === 'ar' ? 'name_ar' : 'name';
    const searchQuery = `
      SELECT * FROM parts_brands
      WHERE is_active = true
      AND (
        ${searchField} ILIKE $1 OR
        name ILIKE $1 OR
        name_ar ILIKE $1 OR
        description ILIKE $1 OR
        description_ar ILIKE $1
      )
      ORDER BY sort_order ASC, name ASC
      LIMIT $2
    `;

    const result = await this.db.query<PartsBrand>(searchQuery, [`%${query}%`, limit]);
    return result.rows;
  }

  /**
   * Delete a brand (soft delete)
   */
  async deleteBrand(brandId: string): Promise<boolean> {
    // Check if brand has parts
    const partsCount = await this.getPartsCountForBrand(brandId);
    if (partsCount > 0) {
      throw new Error('Cannot delete brand that has associated parts');
    }

    const query = `
      UPDATE parts_brands
      SET is_active = false, updated_at = NOW()
      WHERE id = $1
    `;
    const result = await this.db.query(query, [brandId]);
    return result.rowCount > 0;
  }

  /**
   * Check if brand name exists
   */
  async brandNameExists(name: string, excludeId?: string): Promise<boolean> {
    let brandQuery = 'SELECT 1 FROM parts_brands WHERE LOWER(name) = LOWER($1)';
    const values = [name];

    if (excludeId) {
      brandQuery += ' AND id != $2';
      values.push(excludeId);
    }

    const result = await this.db.query(brandQuery, values);
    return result.rowCount > 0;
  }

  /**
   * Get brand statistics
   */
  async getBrandStatistics(brandId: string): Promise<{
    totalParts: number;
    activeParts: number;
    partsByCondition: Record<string, number>;
    partsByCategory: Array<{ categoryName: string; count: number }>;
  }> {
    const statsQuery = `
      SELECT
        COUNT(*) as total_parts,
        COUNT(CASE WHEN status = 'active' THEN 1 END) as active_parts,
        COUNT(CASE WHEN condition = 'new' THEN 1 END) as new_parts,
        COUNT(CASE WHEN condition = 'refurbished' THEN 1 END) as refurbished_parts,
        COUNT(CASE WHEN condition = 'used' THEN 1 END) as used_parts,
        COUNT(CASE WHEN condition = 'remanufactured' THEN 1 END) as remanufactured_parts
      FROM parts
      WHERE brand_id = $1
    `;

    const statsResult = await this.db.query(statsQuery, [brandId]);
    const stats = statsResult.rows[0];

    const categoryQuery = `
      SELECT
        pc.name as category_name,
        COUNT(p.id) as count
      FROM parts p
      JOIN parts_categories pc ON p.category_id = pc.id
      WHERE p.brand_id = $1 AND p.status = 'active'
      GROUP BY pc.name
      ORDER BY count DESC
      LIMIT 10
    `;

    const categoryResult = await this.db.query(categoryQuery, [brandId]);

    return {
      totalParts: parseInt(stats.total_parts),
      activeParts: parseInt(stats.active_parts),
      partsByCondition: {
        new: parseInt(stats.new_parts),
        refurbished: parseInt(stats.refurbished_parts),
        used: parseInt(stats.used_parts),
        remanufactured: parseInt(stats.remanufactured_parts),
      },
      partsByCategory: categoryResult.rows,
    };
  }

  /**
   * Get popular brands (brands with most parts)
   */
  async getPopularBrands(limit = 20): Promise<Array<{ brand: PartsBrand; partsCount: number }>> {
    const query = `
      SELECT
        b.*,
        COUNT(p.id) as parts_count
      FROM parts_brands b
      JOIN parts p ON b.id = p.brand_id
      WHERE b.is_active = true AND p.status = 'active'
      GROUP BY b.id
      ORDER BY parts_count DESC
      LIMIT $1
    `;

    const result = await this.db.query(query, [limit]);

    return result.rows.map(row => ({
      brand: {
        id: row.id,
        name: row.name,
        nameAr: row.name_ar,
        slug: row.slug,
        logoUrl: row.logo_url,
        website: row.website,
        description: row.description,
        descriptionAr: row.description_ar,
        brandType: row.brand_type,
        countryOrigin: row.country_origin,
        qualityRating: row.quality_rating,
        gccPresence: row.gcc_presence,
        authorizedDistributors: row.authorized_distributors,
        isActive: row.is_active,
        sortOrder: row.sort_order,
        metadata: row.metadata,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      },
      partsCount: parseInt(row.parts_count),
    }));
  }

  /**
   * Get count of parts for a brand
   */
  private async getPartsCountForBrand(brandId: string): Promise<number> {
    const query = 'SELECT COUNT(*) as count FROM parts WHERE brand_id = $1';
    const result = await this.db.query<{ count: string }>(query, [brandId]);
    return parseInt(result.rows[0].count);
  }

  /**
   * Generate URL-friendly slug from name
   */
  private generateSlug(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .trim();
  }
}

export default PartBrandModel;