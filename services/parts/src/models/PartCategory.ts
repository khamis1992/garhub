import { DatabaseManager } from '../../config/database';
import {
  PartsCategory,
  BaseEntity,
  PaginatedResponse,
  PaginationParams
} from '@garhub/shared/types';

export interface CreateCategoryRequest {
  parentId?: string;
  name: string;
  nameAr?: string;
  description?: string;
  descriptionAr?: string;
  iconUrl?: string;
  imageUrl?: string;
  position?: number;
  isActive?: boolean;
  metadata?: Record<string, any>;
}

export interface UpdateCategoryRequest extends Partial<CreateCategoryRequest> {
  id: string;
}

export class PartCategoryModel {
  private db: DatabaseManager;

  constructor(db: DatabaseManager) {
    this.db = db;
  }

  /**
   * Create a new parts category
   */
  async createCategory(categoryData: CreateCategoryRequest): Promise<PartsCategory> {
    const {
      parentId,
      name,
      nameAr,
      description,
      descriptionAr,
      iconUrl,
      imageUrl,
      position = 0,
      isActive = true,
      metadata = {},
    } = categoryData;

    // Get parent category level and path
    let level = 0;
    let path: string[] = [];

    if (parentId) {
      const parent = await this.getCategoryById(parentId);
      if (parent) {
        level = parent.level + 1;
        path = [...parent.path, parentId];
      } else {
        throw new Error('Parent category not found');
      }
    }

    const slug = this.generateSlug(name);

    const query = `
      INSERT INTO parts_categories (
        id, parent_id, name, name_ar, description, description_ar,
        icon_url, image_url, slug, level, path, position,
        is_active, metadata, created_at, updated_at
      ) VALUES (
        gen_random_uuid(),
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10,
        $11, $12, $13,
        NOW(),
        NOW()
      )
      RETURNING *
    `;

    const result = await this.db.query<PartsCategory>(query, [
      parentId || null,
      name,
      nameAr,
      description,
      descriptionAr,
      iconUrl,
      imageUrl,
      slug,
      level,
      JSON.stringify(path),
      position,
      isActive,
      JSON.stringify(metadata),
    ]);

    return result.rows[0];
  }

  /**
   * Update an existing category
   */
  async updateCategory(categoryId: string, updateData: UpdateCategoryRequest): Promise<PartsCategory> {
    const updateFields: string[] = [];
    const updateValues: any[] = [];
    let paramIndex = 1;

    // Build dynamic update query
    const allowedFields = [
      'parentId', 'name', 'nameAr', 'description', 'descriptionAr',
      'iconUrl', 'imageUrl', 'position', 'isActive', 'metadata'
    ];

    for (const field of allowedFields) {
      if (updateData[field as keyof UpdateCategoryRequest] !== undefined) {
        const fieldMap: Record<string, string> = {
          parentId: 'parent_id',
          name: 'name',
          nameAr: 'name_ar',
          description: 'description',
          descriptionAr: 'description_ar',
          iconUrl: 'icon_url',
          imageUrl: 'image_url',
          position: 'position',
          isActive: 'is_active',
          metadata: 'metadata'
        };

        const dbField = fieldMap[field];
        const value = updateData[field as keyof UpdateCategoryRequest];

        if (field === 'parentId' && value) {
          // Recalculate level and path if parent changes
          const parent = await this.getCategoryById(value as string);
          if (parent) {
            updateFields.push(`level = $${paramIndex}`);
            updateValues.push(parent.level + 1);
            paramIndex++;

            const newPath = [...parent.path, value as string];
            updateFields.push(`path = $${paramIndex}`);
            updateValues.push(JSON.stringify(newPath));
            paramIndex++;

            // Update all child categories recursively
            await this.updateChildCategoriesPath(categoryId, newPath);
          } else {
            throw new Error('Parent category not found');
          }
        } else if (typeof value === 'object' && value !== null) {
          updateFields.push(`${dbField} = $${paramIndex}`);
          updateValues.push(JSON.stringify(value));
          paramIndex++;
        } else if (field === 'name') {
          // Update slug when name changes
          updateFields.push(`${dbField} = $${paramIndex}`);
          updateValues.push(value);
          paramIndex++;

          updateFields.push(`slug = $${paramIndex}`);
          updateValues.push(this.generateSlug(value as string));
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
    updateValues.push(categoryId);

    const query = `
      UPDATE parts_categories
      SET ${updateFields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await this.db.query<PartsCategory>(query, updateValues);
    return result.rows[0];
  }

  /**
   * Get a category by ID
   */
  async getCategoryById(categoryId: string): Promise<PartsCategory | null> {
    const query = 'SELECT * FROM parts_categories WHERE id = $1';
    const result = await this.db.query<PartsCategory>(query, [categoryId]);
    return result.rows[0] || null;
  }

  /**
   * Get a category by slug
   */
  async getCategoryBySlug(slug: string): Promise<PartsCategory | null> {
    const query = 'SELECT * FROM parts_categories WHERE slug = $1';
    const result = await this.db.query<PartsCategory>(query, [slug]);
    return result.rows[0] || null;
  }

  /**
   * Get all categories as a flat list
   */
  async getAllCategories(includeInactive = false): Promise<PartsCategory[]> {
    const query = includeInactive
      ? 'SELECT * FROM parts_categories ORDER BY level, position, name'
      : 'SELECT * FROM parts_categories WHERE is_active = true ORDER BY level, position, name';

    const result = await this.db.query<PartsCategory>(query);
    return result.rows;
  }

  /**
   * Get root categories (no parent)
   */
  async getRootCategories(): Promise<PartsCategory[]> {
    const query = `
      SELECT * FROM parts_categories
      WHERE parent_id IS NULL AND is_active = true
      ORDER BY position, name
    `;
    const result = await this.db.query<PartsCategory>(query);
    return result.rows;
  }

  /**
   * Get child categories of a parent
   */
  async getChildCategories(parentId: string): Promise<PartsCategory[]> {
    const query = `
      SELECT * FROM parts_categories
      WHERE parent_id = $1 AND is_active = true
      ORDER BY position, name
    `;
    const result = await this.db.query<PartsCategory>(query, [parentId]);
    return result.rows;
  }

  /**
   * Get category hierarchy (nested structure)
   */
  async getCategoryHierarchy(): Promise<PartsCategory[]> {
    const allCategories = await this.getAllCategories();

    // Create a map of categories by id
    const categoryMap = new Map<string, PartsCategory & { children: PartsCategory[] }>();

    // First pass: add all categories to map with empty children array
    allCategories.forEach(category => {
      categoryMap.set(category.id, { ...category, children: [] });
    });

    // Second pass: build hierarchy
    const rootCategories: PartsCategory[] = [];
    categoryMap.forEach((category, id) => {
      const parentId = (category as any).parent_id;
      if (parentId && categoryMap.has(parentId)) {
        categoryMap.get(parentId)!.children.push(category);
      } else if (!parentId) {
        rootCategories.push(category);
      }
    });

    return rootCategories;
  }

  /**
   * Get categories with pagination
   */
  async getCategoriesPaginated(
    params: PaginationParams & { parentId?: string; includeInactive?: boolean }
  ): Promise<PaginatedResponse<PartsCategory>> {
    const { page = 1, limit = 20, parentId, includeInactive = false } = params;
    const offset = (page - 1) * limit;

    const conditions: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (parentId) {
      conditions.push(`parent_id = $${paramIndex}`);
      values.push(parentId);
      paramIndex++;
    }

    if (!includeInactive) {
      conditions.push(`is_active = true`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM parts_categories
      ${whereClause}
    `;
    const countResult = await this.db.query<{ total: string }>(countQuery, values);
    const total = parseInt(countResult.rows[0].total);

    // Get paginated results
    const dataQuery = `
      SELECT * FROM parts_categories
      ${whereClause}
      ORDER BY level, position, name
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    values.push(limit, offset);

    const dataResult = await this.db.query<PartsCategory>(dataQuery, values);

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
   * Delete a category (soft delete)
   */
  async deleteCategory(categoryId: string): Promise<boolean> {
    // Check if category has children
    const childrenCount = await this.getChildCategoriesCount(categoryId);
    if (childrenCount > 0) {
      throw new Error('Cannot delete category with child categories');
    }

    // Check if category has parts
    const partsCount = await this.getPartsCountInCategory(categoryId);
    if (partsCount > 0) {
      throw new Error('Cannot delete category that contains parts');
    }

    const query = `
      UPDATE parts_categories
      SET is_active = false, updated_at = NOW()
      WHERE id = $1
    `;
    const result = await this.db.query(query, [categoryId]);
    return result.rowCount > 0;
  }

  /**
   * Get category breadcrumbs
   */
  async getCategoryBreadcrumbs(categoryId: string): Promise<PartsCategory[]> {
    const category = await this.getCategoryById(categoryId);
    if (!category) return [];

    const path = category.path;
    if (path.length === 0) {
      return [category];
    }

    const query = `
      SELECT * FROM parts_categories
      WHERE id = ANY($1)
      ORDER BY level
    `;
    const result = await this.db.query<PartsCategory>(query, [path]);

    return [...result.rows, category];
  }

  /**
   * Check if category name exists
   */
  async categoryNameExists(name: string, excludeId?: string): Promise<boolean> {
    let query = 'SELECT 1 FROM parts_categories WHERE LOWER(name) = LOWER($1)';
    const values = [name];

    if (excludeId) {
      query += ' AND id != $2';
      values.push(excludeId);
    }

    const result = await this.db.query(query, values);
    return result.rowCount > 0;
  }

  /**
   * Update child categories path when parent path changes
   */
  private async updateChildCategoriesPath(parentId: string, newParentPath: string[]): Promise<void> {
    const query = `
      UPDATE parts_categories
      SET path = $1,
          level = array_length($1, 1) + 1,
          updated_at = NOW()
      WHERE parent_id = $2
    `;

    await this.db.query(query, [JSON.stringify(newParentPath), parentId]);

    // Recursively update all descendants
    const children = await this.getChildCategories(parentId);
    for (const child of children) {
      await this.updateChildCategoriesPath(child.id, [...newParentPath, parentId]);
    }
  }

  /**
   * Get count of child categories
   */
  private async getChildCategoriesCount(parentId: string): Promise<number> {
    const query = 'SELECT COUNT(*) as count FROM parts_categories WHERE parent_id = $1';
    const result = await this.db.query<{ count: string }>(query, [parentId]);
    return parseInt(result.rows[0].count);
  }

  /**
   * Get count of parts in category
   */
  private async getPartsCountInCategory(categoryId: string): Promise<number> {
    const query = 'SELECT COUNT(*) as count FROM parts WHERE category_id = $1 AND status = $2';
    const result = await this.db.query<{ count: string }>(query, [categoryId, 'active']);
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

  /**
   * Search categories
   */
  async searchCategories(
    query: string,
    language: 'en' | 'ar' = 'en',
    limit = 10
  ): Promise<PartsCategory[]> {
    const searchField = language === 'ar' ? 'name_ar' : 'name';
    const searchQuery = `
      SELECT * FROM parts_categories
      WHERE is_active = true
      AND (
        ${searchField} ILIKE $1 OR
        description ILIKE $1 OR
        description_ar ILIKE $1
      )
      ORDER BY level, position
      LIMIT $2
    `;

    const result = await this.db.query<PartsCategory>(searchQuery, [`%${query}%`, limit]);
    return result.rows;
  }
}

export default PartCategoryModel;