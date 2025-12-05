import { DatabaseManager } from '../../config/database';
import {
  PartCompatibility,
  CompatibilitySource,
  CompatibilityStatus,
  BaseEntity,
  PaginatedResponse,
  PaginationParams
} from '@garhub/shared/types';

export interface CreateCompatibilityRequest {
  partId: string;
  vehicleId?: string;
  makeId?: string;
  modelId?: string;
  trimId?: string;
  fitmentNotes?: string;
  fitmentNotesAr?: string;
  position?: string;
  quantityRequired?: number;
  compatibilityConfidence?: number;
  verificationSource?: CompatibilitySource;
  additionalPartsRequired?: string[];
  modificationsRequired?: string[];
  toolRequirements?: string[];
  status?: CompatibilityStatus;
}

export interface UpdateCompatibilityRequest extends Partial<CreateCompatibilityRequest> {
  id: string;
  verifiedBy?: string;
  verifiedAt?: string;
}

export interface CompatibilitySearchParams extends PaginationParams {
  partId?: string;
  vehicleId?: string;
  makeId?: string;
  modelId?: string;
  trimId?: string;
  status?: CompatibilityStatus;
  source?: CompatibilitySource;
  minConfidence?: number;
  verified?: boolean;
}

export class PartCompatibilityModel {
  private db: DatabaseManager;

  constructor(db: DatabaseManager) {
    this.db = db;
  }

  /**
   * Create a new part compatibility record
   */
  async createCompatibility(compatibilityData: CreateCompatibilityRequest): Promise<PartCompatibility> {
    const {
      partId,
      vehicleId,
      makeId,
      modelId,
      trimId,
      fitmentNotes,
      fitmentNotesAr,
      position,
      quantityRequired = 1,
      compatibilityConfidence = 0.5,
      verificationSource = 'manufacturer',
      additionalPartsRequired = [],
      modificationsRequired = [],
      toolRequirements = [],
      status = 'provisional',
    } = compatibilityData;

    // Validate that at least vehicle or make/model is provided
    if (!vehicleId && !makeId) {
      throw new Error('Either vehicleId or makeId must be provided');
    }

    const query = `
      INSERT INTO parts_compatibility (
        id, part_id, vehicle_id, make_id, model_id, trim_id,
        fitment_notes, fitment_notes_ar, position, quantity_required,
        compatibility_confidence, verification_source, verified_by,
        verified_at, additional_parts_required, modifications_required,
        tool_requirements, status, created_at, updated_at
      ) VALUES (
        gen_random_uuid(),
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9,
        $10, $11, NULL,
        NULL, $12, $13,
        $14, $15,
        NOW(),
        NOW()
      )
      RETURNING *
    `;

    const result = await this.db.query<PartCompatibility>(query, [
      partId,
      vehicleId || null,
      makeId || null,
      modelId || null,
      trimId || null,
      fitmentNotes,
      fitmentNotesAr,
      position,
      quantityRequired,
      compatibilityConfidence,
      verificationSource,
      JSON.stringify(additionalPartsRequired),
      JSON.stringify(modificationsRequired),
      JSON.stringify(toolRequirements),
      status,
    ]);

    return result.rows[0];
  }

  /**
   * Update an existing compatibility record
   */
  async updateCompatibility(
    compatibilityId: string,
    updateData: UpdateCompatibilityRequest
  ): Promise<PartCompatibility> {
    const updateFields: string[] = [];
    const updateValues: any[] = [];
    let paramIndex = 1;

    // Build dynamic update query
    const allowedFields = [
      'partId', 'vehicleId', 'makeId', 'modelId', 'trimId',
      'fitmentNotes', 'fitmentNotesAr', 'position', 'quantityRequired',
      'compatibilityConfidence', 'verificationSource', 'verifiedBy',
      'verifiedAt', 'additionalPartsRequired', 'modificationsRequired',
      'toolRequirements', 'status'
    ];

    for (const field of allowedFields) {
      if (updateData[field as keyof UpdateCompatibilityRequest] !== undefined) {
        const fieldMap: Record<string, string> = {
          partId: 'part_id',
          vehicleId: 'vehicle_id',
          makeId: 'make_id',
          modelId: 'model_id',
          trimId: 'trim_id',
          fitmentNotes: 'fitment_notes',
          fitmentNotesAr: 'fitment_notes_ar',
          position: 'position',
          quantityRequired: 'quantity_required',
          compatibilityConfidence: 'compatibility_confidence',
          verificationSource: 'verification_source',
          verifiedBy: 'verified_by',
          verifiedAt: 'verified_at',
          additionalPartsRequired: 'additional_parts_required',
          modificationsRequired: 'modifications_required',
          toolRequirements: 'tool_requirements',
          status: 'status'
        };

        const dbField = fieldMap[field];
        const value = updateData[field as keyof UpdateCompatibilityRequest];

        if (Array.isArray(value)) {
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
    updateValues.push(compatibilityId);

    const query = `
      UPDATE parts_compatibility
      SET ${updateFields.join(', ')}
      WHERE id = $${paramIndex}
      RETURNING *
    `;

    const result = await this.db.query<PartCompatibility>(query, updateValues);
    return result.rows[0];
  }

  /**
   * Get compatibility by ID
   */
  async getCompatibilityById(compatibilityId: string): Promise<PartCompatibility | null> {
    const query = 'SELECT * FROM parts_compatibility WHERE id = $1';
    const result = await this.db.query<PartCompatibility>(query, [compatibilityId]);
    return result.rows[0] || null;
  }

  /**
   * Get compatibility for a specific part
   */
  async getPartCompatibility(partId: string): Promise<PartCompatibility[]> {
    const query = `
      SELECT * FROM parts_compatibility
      WHERE part_id = $1 AND status = 'confirmed'
      ORDER BY compatibility_confidence DESC, created_at DESC
    `;
    const result = await this.db.query<PartCompatibility>(query, [partId]);
    return result.rows;
  }

  /**
   * Get compatibility for a specific vehicle
   */
  async getVehicleCompatibility(vehicleId: string): Promise<PartCompatibility[]> {
    const query = `
      SELECT * FROM parts_compatibility
      WHERE vehicle_id = $1 AND status = 'confirmed'
      ORDER BY compatibility_confidence DESC, created_at DESC
    `;
    const result = await this.db.query<PartCompatibility>(query, [vehicleId]);
    return result.rows;
  }

  /**
   * Get compatibility for make/model combination
   */
  async getMakeModelCompatibility(
    makeId: string,
    modelId?: string,
    trimId?: string
  ): Promise<PartCompatibility[]> {
    let query = `
      SELECT * FROM parts_compatibility
      WHERE make_id = $1 AND status = 'confirmed'
    `;
    const values: any[] = [makeId];
    let paramIndex = 2;

    if (modelId) {
      query += ` AND model_id = $${paramIndex}`;
      values.push(modelId);
      paramIndex++;
    }

    if (trimId) {
      query += ` AND trim_id = $${paramIndex}`;
      values.push(trimId);
      paramIndex++;
    }

    query += ' ORDER BY compatibility_confidence DESC, created_at DESC';

    const result = await this.db.query<PartCompatibility>(query, values);
    return result.rows;
  }

  /**
   * Search compatibility records with filters
   */
  async searchCompatibility(params: CompatibilitySearchParams): Promise<PaginatedResponse<PartCompatibility>> {
    const {
      partId,
      vehicleId,
      makeId,
      modelId,
      trimId,
      status,
      source,
      minConfidence,
      verified,
      page = 1,
      limit = 20,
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

    if (vehicleId) {
      conditions.push(`vehicle_id = $${paramIndex}`);
      values.push(vehicleId);
      paramIndex++;
    }

    if (makeId) {
      conditions.push(`make_id = $${paramIndex}`);
      values.push(makeId);
      paramIndex++;
    }

    if (modelId) {
      conditions.push(`model_id = $${paramIndex}`);
      values.push(modelId);
      paramIndex++;
    }

    if (trimId) {
      conditions.push(`trim_id = $${paramIndex}`);
      values.push(trimId);
      paramIndex++;
    }

    if (status) {
      conditions.push(`status = $${paramIndex}`);
      values.push(status);
      paramIndex++;
    }

    if (source) {
      conditions.push(`verification_source = $${paramIndex}`);
      values.push(source);
      paramIndex++;
    }

    if (minConfidence !== undefined) {
      conditions.push(`compatibility_confidence >= $${paramIndex}`);
      values.push(minConfidence);
      paramIndex++;
    }

    if (verified !== undefined) {
      conditions.push(`verified_by IS ${verified ? 'NOT' : ''} NULL`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM parts_compatibility
      ${whereClause}
    `;
    const countResult = await this.db.query<{ total: string }>(countQuery, values);
    const total = parseInt(countResult.rows[0].total);

    // Get paginated results
    const dataQuery = `
      SELECT * FROM parts_compatibility
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    values.push(limit, offset);

    const dataResult = await this.db.query<PartCompatibility>(dataQuery, values);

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
   * Check if compatibility exists
   */
  async compatibilityExists(
    partId: string,
    vehicleId?: string,
    makeId?: string,
    modelId?: string,
    trimId?: string
  ): Promise<boolean> {
    let query = 'SELECT 1 FROM parts_compatibility WHERE part_id = $1';
    const values = [partId];

    if (vehicleId) {
      query += ' AND vehicle_id = $2';
      values.push(vehicleId);
    } else if (makeId) {
      query += ' AND make_id = $2';
      values.push(makeId);

      if (modelId) {
        query += ' AND model_id = $3';
        values.push(modelId);

        if (trimId) {
          query += ' AND trim_id = $4';
          values.push(trimId);
        }
      }
    }

    const result = await this.db.query(query, values);
    return result.rowCount > 0;
  }

  /**
   * Verify compatibility (mark as confirmed)
   */
  async verifyCompatibility(
    compatibilityId: string,
    verifiedBy: string,
    notes?: string
  ): Promise<PartCompatibility> {
    const updateFields = [
      'status = $1',
      'verified_by = $2',
      'verified_at = NOW()',
      'updated_at = NOW()'
    ];

    let query = `
      UPDATE parts_compatibility
      SET ${updateFields.join(', ')}
      WHERE id = $3
      RETURNING *
    `;

    const values = ['confirmed', verifiedBy, compatibilityId];

    if (notes) {
      query = `
        UPDATE parts_compatibility
        SET status = $1,
            verified_by = $2,
            verified_at = NOW(),
            fitment_notes = COALESCE(fitment_notes, '') || ' | Verified: ' || $4,
            updated_at = NOW()
        WHERE id = $3
        RETURNING *
      `;
      values.push(notes);
    }

    const result = await this.db.query<PartCompatibility>(query, values);
    return result.rows[0];
  }

  /**
   * Dispute compatibility
   */
  async disputeCompatibility(
    compatibilityId: string,
    disputeReason: string
  ): Promise<PartCompatibility> {
    const query = `
      UPDATE parts_compatibility
      SET status = 'disputed',
          fitment_notes = COALESCE(fitment_notes, '') || ' | Disputed: ' || $2,
          updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `;

    const result = await this.db.query<PartCompatibility>(query, [compatibilityId, disputeReason]);
    return result.rows[0];
  }

  /**
   * Delete compatibility record
   */
  async deleteCompatibility(compatibilityId: string): Promise<boolean> {
    const query = 'DELETE FROM parts_compatibility WHERE id = $1';
    const result = await this.db.query(query, [compatibilityId]);
    return result.rowCount > 0;
  }

  /**
   * Get compatibility statistics
   */
  async getCompatibilityStatistics(partId?: string): Promise<{
    totalRecords: number;
    confirmedRecords: number;
    provisionalRecords: number;
    disputedRecords: number;
    averageConfidence: number;
    recordsBySource: Record<string, number>;
  }> {
    let whereClause = partId ? 'WHERE part_id = $1' : '';
    const values = partId ? [partId] : [];

    const query = `
      SELECT
        COUNT(*) as total_records,
        COUNT(CASE WHEN status = 'confirmed' THEN 1 END) as confirmed_records,
        COUNT(CASE WHEN status = 'provisional' THEN 1 END) as provisional_records,
        COUNT(CASE WHEN status = 'disputed' THEN 1 END) as disputed_records,
        AVG(compatibility_confidence) as average_confidence,
        COUNT(CASE WHEN verification_source = 'manufacturer' THEN 1 END) as manufacturer_source,
        COUNT(CASE WHEN verification_source = 'interchange_manual' THEN 1 END) as interchange_source,
        COUNT(CASE WHEN verification_source = 'aftermarket_catalog' THEN 1 END) as aftermarket_source,
        COUNT(CASE WHEN verification_source = 'community_verified' THEN 1 END) as community_source,
        COUNT(CASE WHEN verification_source = 'ai_predicted' THEN 1 END) as ai_source
      FROM parts_compatibility
      ${whereClause}
    `;

    const result = await this.db.query(query, values);
    const stats = result.rows[0];

    return {
      totalRecords: parseInt(stats.total_records),
      confirmedRecords: parseInt(stats.confirmed_records),
      provisionalRecords: parseInt(stats.provisional_records),
      disputedRecords: parseInt(stats.disputed_records),
      averageConfidence: parseFloat(stats.average_confidence) || 0,
      recordsBySource: {
        manufacturer: parseInt(stats.manufacturer_source),
        interchange_manual: parseInt(stats.interchange_source),
        aftermarket_catalog: parseInt(stats.aftermarket_source),
        community_verified: parseInt(stats.community_source),
        ai_predicted: parseInt(stats.ai_source),
      },
    };
  }

  /**
   * Find compatible parts for a vehicle
   */
  async findCompatibleParts(vehicleId: string, confidenceThreshold = 0.5): Promise<Array<{
    partId: string;
    confidence: number;
    position?: string;
    quantityRequired: number;
    notes?: string;
  }>> {
    const query = `
      SELECT
        part_id,
        compatibility_confidence,
        position,
        quantity_required,
        fitment_notes
      FROM parts_compatibility
      WHERE vehicle_id = $1
      AND status = 'confirmed'
      AND compatibility_confidence >= $2
      ORDER BY compatibility_confidence DESC
    `;

    const result = await this.db.query(query, [vehicleId, confidenceThreshold]);

    return result.rows.map(row => ({
      partId: row.part_id,
      confidence: parseFloat(row.compatibility_confidence),
      position: row.position,
      quantityRequired: parseInt(row.quantity_required),
      notes: row.fitment_notes,
    }));
  }

  /**
   * Get high confidence compatibility records (above threshold)
   */
  async getHighConfidenceCompatibility(threshold = 0.8, limit = 100): Promise<PartCompatibility[]> {
    const query = `
      SELECT * FROM parts_compatibility
      WHERE status = 'confirmed'
      AND compatibility_confidence >= $1
      ORDER BY compatibility_confidence DESC, created_at DESC
      LIMIT $2
    `;

    const result = await this.db.query<PartCompatibility>(query, [threshold, limit]);
    return result.rows;
  }

  /**
   * Bulk create compatibility records
   */
  async bulkCreateCompatibility(
    compatibilityDataArray: CreateCompatibilityRequest[]
  ): Promise<PartCompatibility[]> {
    const results: PartCompatibility[] = [];

    for (const compatibilityData of compatibilityDataArray) {
      try {
        const compatibility = await this.createCompatibility(compatibilityData);
        results.push(compatibility);
      } catch (error) {
        console.error('Failed to create compatibility record:', error);
        // Continue with next record
      }
    }

    return results;
  }

  /**
   * Update compatibility confidence based on feedback
   */
  async updateCompatibilityConfidence(
    compatibilityId: string,
    feedbackScore: number,
    userId: string
  ): Promise<PartCompatibility> {
    // This would typically involve a more sophisticated algorithm
    // For now, we'll do a simple weighted average
    const current = await this.getCompatibilityById(compatibilityId);
    if (!current) {
      throw new Error('Compatibility record not found');
    }

    const newConfidence = (current.compatibilityConfidence * 0.8) + (feedbackScore * 0.2);

    const query = `
      UPDATE parts_compatibility
      SET compatibility_confidence = $1,
          updated_at = NOW()
      WHERE id = $2
      RETURNING *
    `;

    const result = await this.db.query<PartCompatibility>(query, [newConfidence, compatibilityId]);
    return result.rows[0];
  }
}

export default PartCompatibilityModel;