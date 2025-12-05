import { DatabaseManager } from '../../config/database';
import {
  Part,
  PartCondition,
  PartStatus,
  BaseEntity,
  PaginatedResponse,
  PaginationParams,
  SortParams
} from '@garhub/shared/types';

export interface CreatePartRequest {
  categoryId: string;
  brandId: string;
  partNumber: string;
  oemNumber?: string;
  alternativeNumbers?: string[];
  upc?: string;
  isbn?: string;
  name: string;
  nameAr?: string;
  description?: string;
  descriptionAr?: string;
  specifications?: Record<string, any>;
  attributes?: Record<string, any>;
  weight?: number;
  dimensions?: Record<string, any>;
  material?: string;
  color?: string;
  interchangeData?: Record<string, any>;
  positionVehicle?: string;
  quantityRequired?: number;
  condition?: PartCondition;
  warrantyMonths?: number;
  warrantyMiles?: number;
  qualityCertifications?: string[];
  msrp?: number;
  marketPriceMin?: number;
  marketPriceMax?: number;
  costPrice?: number;
  images?: Array<Record<string, any>>;
  documents?: string[];
  videos?: string[];
  status?: PartStatus;
  featured?: boolean;
  verified?: boolean;
  verificationSource?: string;
  slug?: string;
  metaTitle?: string;
  metaDescription?: string;
  searchKeywords?: string[];
}

export interface UpdatePartRequest extends Partial<CreatePartRequest> {
  id: string;
}

export interface PartSearchParams extends PaginationParams, SortParams {
  q?: string;
  categoryId?: string;
  brandId?: string;
  condition?: PartCondition;
  status?: PartStatus;
  featured?: boolean;
  verified?: boolean;
  minPrice?: number;
  maxPrice?: number;
  partNumber?: string;
  oemNumber?: string;
  material?: string;
  language?: 'en' | 'ar';
}

export class PartsModel {
  private db: DatabaseManager;

  constructor(db: DatabaseManager) {
    this.db = db;
  }

  /**
   * Create a new part
   */
  async createPart(partData: CreatePartRequest): Promise<Part> {
    const {
      categoryId,
      brandId,
      partNumber,
      oemNumber,
      alternativeNumbers = [],
      upc,
      isbn,
      name,
      nameAr,
      description,
      descriptionAr,
      specifications = {},
      attributes = {},
      weight,
      dimensions,
      material,
      color,
      interchangeData = {},
      positionVehicle,
      quantityRequired = 1,
      condition = 'new',
      warrantyMonths,
      warrantyMiles,
      qualityCertifications = [],
      msrp,
      marketPriceMin,
      marketPriceMax,
      costPrice,
      images = [],
      documents = [],
      videos = [],
      status = 'active',
      featured = false,
      verified = false,
      verificationSource,
      slug,
      metaTitle,
      metaDescription,
      searchKeywords = [],
    } = partData;

    // Generate slug if not provided
    const partSlug = slug || this.generateSlug(name);

    const query = `
      INSERT INTO parts (
        id, category_id, brand_id, part_number, oem_number, alternative_numbers,
        upc, isbn, name, name_ar, description, description_ar, specifications,
        attributes, weight, dimensions, material, color, interchange_data,
        position_vehicle, quantity_required, condition, warranty_months,
        warranty_miles, quality_certifications, msrp, market_price_min,
        market_price_max, cost_price, images, documents, videos, status,
        featured, verified, verification_source, slug, meta_title, meta_description,
        search_keywords, created_at, updated_at
      ) VALUES (
        gen_random_uuid(),
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10, $11,
        $12, $13, $14, $15, $16,
        $17, $18, $19, $20, $21,
        $22, $23, $24, $25, $26,
        $27, $28, $29, $30, $31,
        $32, $33, $34, $35, $36,
        $37, $38, $39, $40, $41,
        $42, $43,
        NOW(),
        NOW()
      )
      RETURNING *
    `;

    const result = await this.db.query<Part>(query, [
      categoryId,
      brandId,
      partNumber,
      oemNumber,
      JSON.stringify(alternativeNumbers),
      upc,
      isbn,
      name,
      nameAr,
      description,
      descriptionAr,
      JSON.stringify(specifications),
      JSON.stringify(attributes),
      weight,
      dimensions ? JSON.stringify(dimensions) : null,
      material,
      color,
      JSON.stringify(interchangeData),
      positionVehicle,
      quantityRequired,
      condition,
      warrantyMonths,
      warrantyMiles,
      JSON.stringify(qualityCertifications),
      msrp,
      marketPriceMin,
      marketPriceMax,
      costPrice,
      JSON.stringify(images),
      JSON.stringify(documents),
      JSON.stringify(videos),
      status,
      featured,
      verified,
      verificationSource,
      partSlug,
      metaTitle,
      metaDescription,
      JSON.stringify(searchKeywords),
    ]);

    return result.rows[0];
  }

  /**
   * Update an existing part
   */
  async updatePart(partId: string, updateData: UpdatePartRequest): Promise<Part> {
    const updateFields: string[] = [];
    const updateValues: any[] = [];
    let paramIndex = 1;

    // Build dynamic update query
    const allowedFields = [
      'categoryId', 'brandId', 'partNumber', 'oemNumber', 'alternativeNumbers',
      'upc', 'isbn', 'name', 'nameAr', 'description', 'descriptionAr',
      'specifications', 'attributes', 'weight', 'dimensions', 'material',
      'color', 'interchangeData', 'positionVehicle', 'quantityRequired',
      'condition', 'warrantyMonths', 'warrantyMiles', 'qualityCertifications',
      'msrp', 'marketPriceMin', 'marketPriceMax', 'costPrice', 'images',
      'documents', 'videos', 'status', 'featured', 'verified',
      'verificationSource', 'slug', 'metaTitle', 'metaDescription',
      'searchKeywords'
    ];

    for (const field of allowedFields) {
      if (updateData[field as keyof UpdatePartRequest] !== undefined) {
        const fieldMap: Record<string, string> = {
          categoryId: 'category_id',
          brandId: 'brand_id',
          partNumber: 'part_number',
          oemNumber: 'oem_number',
          alternativeNumbers: 'alternative_numbers',
          upc: 'upc',
          isbn: 'isbn',
          name: 'name',
          nameAr: 'name_ar',
          description: 'description',
          descriptionAr: 'description_ar',
          specifications: 'specifications',
          attributes: 'attributes',
          weight: 'weight',
          dimensions: 'dimensions',
          material: 'material',
          color: 'color',
          interchangeData: 'interchange_data',
          positionVehicle: 'position_vehicle',
          quantityRequired: 'quantity_required',
          condition: 'condition',
          warrantyMonths: 'warranty_months',
          warrantyMiles: 'warranty_miles',
          qualityCertifications: 'quality_certifications',
          msrp: 'msrp',
          marketPriceMin: 'market_price_min',
          marketPriceMax: 'market_price_max',
          costPrice: 'cost_price',
          images: 'images',
          documents: 'documents',
          videos: 'videos',
          status: 'status',
          featured: 'featured',
          verified: 'verified',
          verificationSource: 'verification_source',
          slug: 'slug',
          metaTitle: 'meta_title',
          metaDescription: 'meta_description',
          searchKeywords: 'search_keywords'
        };

        const dbField = fieldMap[field];
        const value = updateData[field as keyof UpdatePartRequest];

        if (Array.isArray(value) || typeof value === 'object') {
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
    updateValues.push(partId);

    const query = `
      UPDATE parts
      SET ${updateFields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await this.db.query<Part>(query, updateValues);
    return result.rows[0];
  }

  /**
   * Get a part by ID
   */
  async getPartById(partId: string): Promise<Part | null> {
    const query = 'SELECT * FROM parts WHERE id = $1';
    const result = await this.db.query<Part>(query, [partId]);
    return result.rows[0] || null;
  }

  /**
   * Get a part by part number
   */
  async getPartByNumber(partNumber: string): Promise<Part | null> {
    const query = 'SELECT * FROM parts WHERE part_number = $1';
    const result = await this.db.query<Part>(query, [partNumber]);
    return result.rows[0] || null;
  }

  /**
   * Search parts with filters and pagination
   */
  async searchParts(params: PartSearchParams): Promise<PaginatedResponse<Part>> {
    const {
      q,
      categoryId,
      brandId,
      condition,
      status,
      featured,
      verified,
      minPrice,
      maxPrice,
      partNumber,
      oemNumber,
      material,
      language = 'en',
      page = 1,
      limit = 20,
      sortBy = 'created_at',
      sortOrder = 'desc',
    } = params;

    const offset = (page - 1) * limit;
    const conditions: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    // Build WHERE conditions
    if (q) {
      const searchField = language === 'ar' ? 'name_ar' : 'name';
      conditions.push(`(
        ${searchField} ILIKE $${paramIndex} OR
        part_number ILIKE $${paramIndex} OR
        oem_number ILIKE $${paramIndex} OR
        search_keywords ILIKE $${paramIndex}
      )`);
      values.push(`%${q}%`);
      paramIndex++;
    }

    if (categoryId) {
      conditions.push(`category_id = $${paramIndex}`);
      values.push(categoryId);
      paramIndex++;
    }

    if (brandId) {
      conditions.push(`brand_id = $${paramIndex}`);
      values.push(brandId);
      paramIndex++;
    }

    if (condition) {
      conditions.push(`condition = $${paramIndex}`);
      values.push(condition);
      paramIndex++;
    }

    if (status) {
      conditions.push(`status = $${paramIndex}`);
      values.push(status);
      paramIndex++;
    }

    if (featured !== undefined) {
      conditions.push(`featured = $${paramIndex}`);
      values.push(featured);
      paramIndex++;
    }

    if (verified !== undefined) {
      conditions.push(`verified = $${paramIndex}`);
      values.push(verified);
      paramIndex++;
    }

    if (minPrice !== undefined) {
      conditions.push(`msrp >= $${paramIndex}`);
      values.push(minPrice);
      paramIndex++;
    }

    if (maxPrice !== undefined) {
      conditions.push(`msrp <= $${paramIndex}`);
      values.push(maxPrice);
      paramIndex++;
    }

    if (partNumber) {
      conditions.push(`part_number ILIKE $${paramIndex}`);
      values.push(`%${partNumber}%`);
      paramIndex++;
    }

    if (oemNumber) {
      conditions.push(`oem_number ILIKE $${paramIndex}`);
      values.push(`%${oemNumber}%`);
      paramIndex++;
    }

    if (material) {
      conditions.push(`material = $${paramIndex}`);
      values.push(material);
      paramIndex++;
    }

    // Build WHERE clause
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Build ORDER BY clause
    const validSortFields = [
      'name', 'name_ar', 'part_number', 'created_at', 'updated_at',
      'msrp', 'featured', 'verified', 'quantity_required'
    ];
    const orderField = validSortFields.includes(sortBy) ? sortBy : 'created_at';
    const orderDirection = sortOrder.toUpperCase() as 'ASC' | 'DESC';

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM parts
      ${whereClause}
    `;
    const countResult = await this.db.query<{ total: string }>(countQuery, values);
    const total = parseInt(countResult.rows[0].total);

    // Get paginated results
    const dataQuery = `
      SELECT * FROM parts
      ${whereClause}
      ORDER BY ${orderField} ${orderDirection}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    values.push(limit, offset);

    const dataResult = await this.db.query<Part>(dataQuery, values);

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
   * Delete a part (soft delete by changing status)
   */
  async deletePart(partId: string): Promise<boolean> {
    const query = `
      UPDATE parts
      SET status = 'inactive', updated_at = NOW()
      WHERE id = $1
    `;
    const result = await this.db.query(query, [partId]);
    return result.rowCount > 0;
  }

  /**
   * Get parts by category
   */
  async getPartsByCategory(categoryId: string, limit = 10): Promise<Part[]> {
    const query = `
      SELECT * FROM parts
      WHERE category_id = $1 AND status = 'active'
      ORDER BY featured DESC, name ASC
      LIMIT $2
    `;
    const result = await this.db.query<Part>(query, [categoryId, limit]);
    return result.rows;
  }

  /**
   * Get parts by brand
   */
  async getPartsByBrand(brandId: string, limit = 10): Promise<Part[]> {
    const query = `
      SELECT * FROM parts
      WHERE brand_id = $1 AND status = 'active'
      ORDER BY featured DESC, name ASC
      LIMIT $2
    `;
    const result = await this.db.query<Part>(query, [brandId, limit]);
    return result.rows;
  }

  /**
   * Check if part number exists
   */
  async partNumberExists(partNumber: string, excludeId?: string): Promise<boolean> {
    let query = 'SELECT 1 FROM parts WHERE part_number = $1';
    const values = [partNumber];

    if (excludeId) {
      query += ' AND id != $2';
      values.push(excludeId);
    }

    const result = await this.db.query(query, values);
    return result.rowCount > 0;
  }

  /**
   * Get featured parts
   */
  async getFeaturedParts(limit = 10): Promise<Part[]> {
    const query = `
      SELECT * FROM parts
      WHERE featured = true AND status = 'active'
      ORDER BY created_at DESC
      LIMIT $1
    `;
    const result = await this.db.query<Part>(query, [limit]);
    return result.rows;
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

  /**
   * Update part search keywords
   */
  async updateSearchKeywords(partId: string): Promise<void> {
    const part = await this.getPartById(partId);
    if (!part) return;

    const keywords: string[] = [
      part.name,
      part.nameAr || '',
      part.partNumber,
      part.oemNumber || '',
      ...part.alternativeNumbers,
      part.material || '',
      part.color || '',
      part.positionVehicle || '',
    ].filter(keyword => keyword && keyword.trim() !== '');

    // Remove duplicates and limit to 20 keywords
    const uniqueKeywords = Array.from(new Set(keywords)).slice(0, 20);

    const query = `
      UPDATE parts
      SET search_keywords = $1, updated_at = NOW()
      WHERE id = $2
    `;
    await this.db.query(query, [JSON.stringify(uniqueKeywords), partId]);
  }
}

export default PartsModel;