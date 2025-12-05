import { DatabaseManager } from '../config/database';
import {
  PartCompatibilityModel,
  CreateCompatibilityRequest,
  UpdateCompatibilityRequest,
  CompatibilitySearchParams
} from '../models/PartCompatibility';
import { PartsModel } from '../models/Part';
import {
  PartCompatibility,
  CompatibilitySource,
  CompatibilityStatus,
  Vehicle,
  VehicleMake,
  VehicleModel,
  VehicleTrim,
  ApiResponse
} from '@garhub/shared/types';

export interface VehicleCompatibilityRequest {
  vin?: string;
  makeId?: string;
  modelId?: string;
  trimId?: string;
  year?: number;
  partNumber?: string;
  categoryId?: string;
  includeUnconfirmed?: boolean;
  minConfidence?: number;
}

export interface CompatibilityCheckResult {
  compatible: boolean;
  confidence: number;
  fitmentNotes?: string;
  fitmentNotesAr?: string;
  position?: string;
  quantityRequired: number;
  additionalParts?: string[];
  modifications?: string[];
  tools?: string[];
  status: CompatibilityStatus;
  source: CompatibilitySource;
}

export interface CompatibilityMatrix {
  partId: string;
  partNumber: string;
  partName: string;
  compatibleVehicles: Array<{
    vehicleId?: string;
    makeName: string;
    modelName: string;
    trimName?: string;
    year: number;
    compatibility: CompatibilityCheckResult;
  }>;
}

export interface BulkCompatibilityRequest {
  partId: string;
  vehicles: Array<{
    vehicleId?: string;
    makeId?: string;
    modelId?: string;
    trimId?: string;
    compatibilityConfidence?: number;
    notes?: string;
  }>;
  source?: CompatibilitySource;
}

export class CompatibilityService {
  private compatibilityModel: PartCompatibilityModel;
  private partsModel: PartsModel;
  private db: DatabaseManager;

  constructor(db: DatabaseManager) {
    this.db = db;
    this.compatibilityModel = new PartCompatibilityModel(db);
    this.partsModel = new PartsModel(db);
  }

  // =================================
  // Core Compatibility Operations
  // =================================

  /**
   * Check compatibility between a part and vehicle
   */
  async checkCompatibility(
    request: VehicleCompatibilityRequest
  ): Promise<{
    compatible: boolean;
    results: CompatibilityCheckResult[];
    alternatives: Array<{ partId: string; partNumber: string; name: string; confidence: number }>;
  }> {
    try {
      const {
        vin,
        makeId,
        modelId,
        trimId,
        year,
        partNumber,
        categoryId,
        includeUnconfirmed = false,
        minConfidence = 0.5,
      } = request;

      // If VIN is provided, decode it first to get vehicle details
      let vehicleDetails: any = null;
      if (vin) {
        vehicleDetails = await this.decodeVin(vin);
        if (vehicleDetails) {
          makeId = makeId || vehicleDetails.makeId;
          modelId = modelId || vehicleDetails.modelId;
          trimId = trimId || vehicleDetails.trimId;
          year = year || vehicleDetails.year;
        }
      }

      if (!makeId) {
        throw new Error('Make ID or VIN is required');
      }

      // Get compatibility records
      let compatibilityQuery = `
        SELECT
          pc.*,
          p.part_number,
          p.name as part_name,
          p.brand_id,
          vm.name as make_name,
          vmo.name as model_name,
          vt.name as trim_name,
          v.year as vehicle_year
        FROM parts_compatibility pc
        JOIN parts p ON pc.part_id = p.id
        LEFT JOIN vehicle_makes vm ON pc.make_id = vm.id
        LEFT JOIN vehicle_models vmo ON pc.model_id = vmo.id
        LEFT JOIN vehicle_trims vt ON pc.trim_id = vt.id
        LEFT JOIN vehicles v ON pc.vehicle_id = v.id
        WHERE pc.make_id = $1
        AND pc.status = 'confirmed'
      `;

      const queryParams: any[] = [makeId];
      let paramIndex = 2;

      if (modelId) {
        compatibilityQuery += ` AND (pc.model_id = $${paramIndex} OR pc.model_id IS NULL)`;
        queryParams.push(modelId);
        paramIndex++;
      }

      if (trimId) {
        compatibilityQuery += ` AND (pc.trim_id = $${paramIndex} OR pc.trim_id IS NULL)`;
        queryParams.push(trimId);
        paramIndex++;
      }

      if (year) {
        compatibilityQuery += ` AND (v.year = $${paramIndex} OR v.year IS NULL)`;
        queryParams.push(year);
        paramIndex++;
      }

      if (partNumber) {
        compatibilityQuery += ` AND p.part_number ILIKE $${paramIndex}`;
        queryParams.push(`%${partNumber}%`);
        paramIndex++;
      }

      if (categoryId) {
        compatibilityQuery += ` AND p.category_id = $${paramIndex}`;
        queryParams.push(categoryId);
        paramIndex++;
      }

      if (includeUnconfirmed) {
        compatibilityQuery = compatibilityQuery.replace(
          "AND pc.status = 'confirmed'",
          `AND pc.status IN ('confirmed', 'provisional')`
        );
      }

      compatibilityQuery += `
        AND pc.compatibility_confidence >= $${paramIndex}
        ORDER BY pc.compatibility_confidence DESC
      `;

      queryParams.push(minConfidence);

      const compatibilityResult = await this.db.query(compatibilityQuery, queryParams);

      // Process results
      const results: CompatibilityCheckResult[] = compatibilityResult.rows.map(row => ({
        compatible: row.compatibility_confidence >= minConfidence,
        confidence: parseFloat(row.compatibility_confidence),
        fitmentNotes: row.fitment_notes,
        fitmentNotesAr: row.fitment_notes_ar,
        position: row.position,
        quantityRequired: parseInt(row.quantity_required),
        additionalParts: row.additional_parts_required || [],
        modifications: row.modifications_required || [],
        tools: row.tool_requirements || [],
        status: row.status,
        source: row.verification_source,
      }));

      const compatible = results.length > 0 && results.some(r => r.compatible);

      // Get alternative parts if no exact matches found
      const alternatives: Array<{ partId: string; partNumber: string; name: string; confidence: number }> = [];

      if (!compatible && makeId && modelId) {
        const alternativeQuery = `
          SELECT DISTINCT
            p.id as part_id,
            p.part_number,
            p.name,
            MAX(pc.compatibility_confidence) as max_confidence
          FROM parts p
          JOIN parts_compatibility pc ON p.id = pc.part_id
          WHERE pc.make_id = $1
          AND pc.model_id = $2
          AND pc.status = 'confirmed'
          AND pc.compatibility_confidence < $3
          GROUP BY p.id, p.part_number, p.name
          ORDER BY max_confidence DESC
          LIMIT 5
        `;

        const alternativeResult = await this.db.query(alternativeQuery, [
          makeId,
          modelId,
          minConfidence,
        ]);

        alternatives.push(...alternativeResult.rows.map(row => ({
          partId: row.part_id,
          partNumber: row.part_number,
          name: row.name,
          confidence: parseFloat(row.max_confidence),
        })));
      }

      return {
        compatible,
        results,
        alternatives,
      };
    } catch (error) {
      console.error('Error checking compatibility:', error);
      throw error;
    }
  }

  /**
   * Add compatibility record
   */
  async addCompatibility(compatibilityData: CreateCompatibilityRequest): Promise<PartCompatibility> {
    try {
      // Validate part exists
      const part = await this.partsModel.getPartById(compatibilityData.partId);
      if (!part) {
        throw new Error('Part not found');
      }

      // Check if compatibility already exists
      const exists = await this.compatibilityModel.compatibilityExists(
        compatibilityData.partId,
        compatibilityData.vehicleId,
        compatibilityData.makeId,
        compatibilityData.modelId,
        compatibilityData.trimId
      );

      if (exists) {
        throw new Error('Compatibility record already exists');
      }

      return await this.compatibilityModel.createCompatibility(compatibilityData);
    } catch (error) {
      console.error('Error adding compatibility:', error);
      throw error;
    }
  }

  /**
   * Update compatibility record
   */
  async updateCompatibility(
    compatibilityId: string,
    updateData: UpdateCompatibilityRequest
  ): Promise<PartCompatibility> {
    try {
      return await this.compatibilityModel.updateCompatibility(compatibilityId, updateData);
    } catch (error) {
      console.error('Error updating compatibility:', error);
      throw error;
    }
  }

  /**
   * Verify compatibility record
   */
  async verifyCompatibility(
    compatibilityId: string,
    verifiedBy: string,
    notes?: string
  ): Promise<PartCompatibility> {
    try {
      return await this.compatibilityModel.verifyCompatibility(compatibilityId, verifiedBy, notes);
    } catch (error) {
      console.error('Error verifying compatibility:', error);
      throw error;
    }
  }

  /**
   * Get compatibility matrix for a part
   */
  async getCompatibilityMatrix(
    partId: string,
    includeUnconfirmed = false
  ): Promise<CompatibilityMatrix> {
    try {
      const part = await this.partsModel.getPartById(partId);
      if (!part) {
        throw new Error('Part not found');
      }

      let statusFilter = "pc.status = 'confirmed'";
      if (includeUnconfirmed) {
        statusFilter = "pc.status IN ('confirmed', 'provisional')";
      }

      const query = `
        SELECT
          pc.*,
          vm.name as make_name,
          vmo.name as model_name,
          vt.name as trim_name,
          v.year as vehicle_year
        FROM parts_compatibility pc
        LEFT JOIN vehicle_makes vm ON pc.make_id = vm.id
        LEFT JOIN vehicle_models vmo ON pc.model_id = vmo.id
        LEFT JOIN vehicle_trims vt ON pc.trim_id = vt.id
        LEFT JOIN vehicles v ON pc.vehicle_id = v.id
        WHERE pc.part_id = $1 AND ${statusFilter}
        ORDER BY vm.name, vmo.name, v.year DESC, pc.compatibility_confidence DESC
      `;

      const result = await this.db.query(query, [partId]);

      const compatibleVehicles = result.rows.map(row => ({
        vehicleId: row.vehicle_id,
        makeName: row.make_name,
        modelName: row.model_name,
        trimName: row.trim_name,
        year: parseInt(row.vehicle_year) || 0,
        compatibility: {
          compatible: true,
          confidence: parseFloat(row.compatibility_confidence),
          fitmentNotes: row.fitment_notes,
          fitmentNotesAr: row.fitment_notes_ar,
          position: row.position,
          quantityRequired: parseInt(row.quantity_required),
          additionalParts: row.additional_parts_required || [],
          modifications: row.modifications_required || [],
          tools: row.tool_requirements || [],
          status: row.status,
          source: row.verification_source,
        },
      }));

      return {
        partId,
        partNumber: part.partNumber,
        partName: part.name,
        compatibleVehicles,
      };
    } catch (error) {
      console.error('Error getting compatibility matrix:', error);
      throw error;
    }
  }

  /**
   * Find compatible parts for a vehicle
   */
  async findCompatibleParts(
    vehicleId: string,
    options: {
      categoryId?: string;
      brandId?: string;
      minConfidence?: number;
      includeUnconfirmed?: boolean;
      limit?: number;
    } = {}
  ): Promise<Array<{
    partId: string;
    partNumber: string;
    name: string;
    brandName?: string;
    categoryName?: string;
    confidence: number;
    fitmentNotes?: string;
    position?: string;
    quantityRequired: number;
  }>> {
    try {
      const {
        categoryId,
        brandId,
        minConfidence = 0.5,
        includeUnconfirmed = false,
        limit = 50,
      } = options;

      let query = `
        SELECT
          p.id as part_id,
          p.part_number,
          p.name,
          pb.name as brand_name,
          pc.name as category_name,
          pcx.compatibility_confidence,
          pcx.fitment_notes,
          pcx.position,
          pcx.quantity_required
        FROM parts p
        JOIN parts_compatibility pcx ON p.id = pcx.part_id
        LEFT JOIN parts_brands pb ON p.brand_id = pb.id
        LEFT JOIN parts_categories pc ON p.category_id = pc.id
        WHERE pcx.vehicle_id = $1
      `;

      const queryParams: any[] = [vehicleId];
      let paramIndex = 2;

      if (!includeUnconfirmed) {
        query += ` AND pcx.status = 'confirmed'`;
      } else {
        query += ` AND pcx.status IN ('confirmed', 'provisional')`;
      }

      if (categoryId) {
        query += ` AND p.category_id = $${paramIndex}`;
        queryParams.push(categoryId);
        paramIndex++;
      }

      if (brandId) {
        query += ` AND p.brand_id = $${paramIndex}`;
        queryParams.push(brandId);
        paramIndex++;
      }

      if (minConfidence) {
        query += ` AND pcx.compatibility_confidence >= $${paramIndex}`;
        queryParams.push(minConfidence);
        paramIndex++;
      }

      query += `
        AND p.status = 'active'
        ORDER BY pcx.compatibility_confidence DESC, p.featured DESC
      `;

      if (limit) {
        query += ` LIMIT $${paramIndex}`;
        queryParams.push(limit);
      }

      const result = await this.db.query(query, queryParams);

      return result.rows.map(row => ({
        partId: row.part_id,
        partNumber: row.part_number,
        name: row.name,
        brandName: row.brand_name,
        categoryName: row.category_name,
        confidence: parseFloat(row.compatibility_confidence),
        fitmentNotes: row.fitment_notes,
        position: row.position,
        quantityRequired: parseInt(row.quantity_required),
      }));
    } catch (error) {
      console.error('Error finding compatible parts:', error);
      throw error;
    }
  }

  // =================================
  // Bulk Operations
  // =================================

  /**
   * Bulk add compatibility for a part
   */
  async bulkAddCompatibility(bulkRequest: BulkCompatibilityRequest): Promise<{
    totalVehicles: number;
    successful: number;
    failed: number;
    errors: string[];
  }> {
    try {
      const { partId, vehicles, source = 'manufacturer' } = bulkRequest;
      const part = await this.partsModel.getPartById(partId);

      if (!part) {
        throw new Error('Part not found');
      }

      let successful = 0;
      let failed = 0;
      const errors: string[] = [];

      for (const vehicle of vehicles) {
        try {
          const compatibilityData: CreateCompatibilityRequest = {
            partId,
            vehicleId: vehicle.vehicleId,
            makeId: vehicle.makeId,
            modelId: vehicle.modelId,
            trimId: vehicle.trimId,
            compatibilityConfidence: vehicle.compatibilityConfidence || 0.5,
            verificationSource: source,
            fitmentNotes: vehicle.notes,
          };

          await this.compatibilityModel.createCompatibility(compatibilityData);
          successful++;
        } catch (error) {
          failed++;
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          errors.push(`Vehicle ${JSON.stringify(vehicle)}: ${errorMessage}`);
        }
      }

      return {
        totalVehicles: vehicles.length,
        successful,
        failed,
        errors,
      };
    } catch (error) {
      console.error('Error in bulk add compatibility:', error);
      throw error;
    }
  }

  /**
   * Import compatibility from manufacturer data
   */
  async importManufacturerCompatibility(
    manufacturerData: Array<{
      partNumber: string;
      compatibleMakes: string[];
      compatibleModels: string[];
      years: number[];
      notes?: string;
    }>
  ): Promise<{
    totalRecords: number;
    processed: number;
    skipped: number;
    errors: string[];
  }> {
    try {
      let processed = 0;
      let skipped = 0;
      const errors: string[] = [];

      for (const record of manufacturerData) {
        try {
          // Find part by part number
          const part = await this.partsModel.getPartByNumber(record.partNumber);
          if (!part) {
            skipped++;
            errors.push(`Part not found: ${record.partNumber}`);
            continue;
          }

          // For each combination of make/model/year, create compatibility
          for (const makeName of record.compatibleMakes) {
            // Get make ID (assuming vehicle_makes table exists)
            const makeQuery = 'SELECT id FROM vehicle_makes WHERE name = $1';
            const makeResult = await this.db.query(makeQuery, [makeName]);

            if (makeResult.rows.length === 0) {
              skipped++;
              errors.push(`Make not found: ${makeName}`);
              continue;
            }

            const makeId = makeResult.rows[0].id;

            for (const modelName of record.compatibleModels) {
              // Get model ID
              const modelQuery = 'SELECT id FROM vehicle_models WHERE name = $1 AND make_id = $2';
              const modelResult = await this.db.query(modelQuery, [modelName, makeId]);

              if (modelResult.rows.length === 0) {
                skipped++;
                errors.push(`Model not found: ${modelName} for make ${makeName}`);
                continue;
              }

              const modelId = modelResult.rows[0].id;

              for (const year of record.years) {
                try {
                  const compatibilityData: CreateCompatibilityRequest = {
                    partId: part.id,
                    makeId,
                    modelId,
                    compatibilityConfidence: 0.9, // High confidence for manufacturer data
                    verificationSource: 'manufacturer',
                    fitmentNotes: record.notes,
                  };

                  // Check if already exists
                  const exists = await this.compatibilityModel.compatibilityExists(
                    part.id,
                    undefined,
                    makeId,
                    modelId
                  );

                  if (!exists) {
                    await this.compatibilityModel.createCompatibility(compatibilityData);
                    processed++;
                  } else {
                    skipped++;
                  }
                } catch (error) {
                  skipped++;
                  errors.push(`Error creating compatibility for ${record.partNumber} - ${makeName} ${modelName} ${year}: ${error.message}`);
                }
              }
            }
          }
        } catch (error) {
          skipped++;
          errors.push(`Error processing record ${record.partNumber}: ${error.message}`);
        }
      }

      return {
        totalRecords: manufacturerData.length,
        processed,
        skipped,
        errors,
      };
    } catch (error) {
      console.error('Error importing manufacturer compatibility:', error);
      throw error;
    }
  }

  // =================================
  // VIN Decoding and Vehicle Information
  // =================================

  /**
   * Decode VIN to get vehicle details
   */
  private async decodeVin(vin: string): Promise<{
    makeId?: string;
    modelId?: string;
    trimId?: string;
    year?: number;
    makeName?: string;
    modelName?: string;
  } | null> {
    try {
      // This would typically integrate with a VIN decoding service
      // For now, look up in vehicles table
      const query = `
        SELECT
          v.id,
          v.make_id,
          v.model_id,
          v.trim_id,
          v.year,
          vm.name as make_name,
          vmo.name as model_name
        FROM vehicles v
        LEFT JOIN vehicle_makes vm ON v.make_id = vm.id
        LEFT JOIN vehicle_models vmo ON v.model_id = vmo.id
        WHERE v.vin = $1
      `;

      const result = await this.db.query(query, [vin]);
      return result.rows[0] || null;
    } catch (error) {
      console.error('Error decoding VIN:', error);
      return null;
    }
  }

  /**
   * Get vehicle details by ID
   */
  async getVehicleDetails(vehicleId: string): Promise<{
    makeName?: string;
    modelName?: string;
    trimName?: string;
    year?: number;
    specifications?: Record<string, any>;
  } | null> {
    try {
      const query = `
        SELECT
          v.year,
          vm.name as make_name,
          vmo.name as model_name,
          vt.name as trim_name,
          v.specifications
        FROM vehicles v
        LEFT JOIN vehicle_makes vm ON v.make_id = vm.id
        LEFT JOIN vehicle_models vmo ON v.model_id = vmo.id
        LEFT JOIN vehicle_trims vt ON v.trim_id = vt.id
        WHERE v.id = $1
      `;

      const result = await this.db.query(query, [vehicleId]);
      return result.rows[0] || null;
    } catch (error) {
      console.error('Error getting vehicle details:', error);
      return null;
    }
  }

  // =================================
  // Compatibility Statistics and Analytics
  // =================================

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
    coverageByMake: Array<{ makeName: string; count: number; percentage: number }>;
  }> {
    try {
      const stats = await this.compatibilityModel.getCompatibilityStatistics(partId);

      // Get coverage by make
      const makeQuery = `
        SELECT
          vm.name as make_name,
          COUNT(pc.id) as count
        FROM parts_compatibility pc
        JOIN vehicle_makes vm ON pc.make_id = vm.id
        WHERE pc.status = 'confirmed'
        ${partId ? 'AND pc.part_id = $1' : ''}
        GROUP BY vm.name
        ORDER BY count DESC
        LIMIT 10
      `;

      const makeParams = partId ? [partId] : [];
      const makeResult = await this.db.query(makeQuery, makeParams);
      const totalCoverage = makeResult.rows.reduce((sum, row) => sum + parseInt(row.count), 0);

      const coverageByMake = makeResult.rows.map(row => ({
        makeName: row.make_name,
        count: parseInt(row.count),
        percentage: totalCoverage > 0 ? (parseInt(row.count) / totalCoverage) * 100 : 0,
      }));

      return {
        ...stats,
        coverageByMake,
      };
    } catch (error) {
      console.error('Error getting compatibility statistics:', error);
      throw error;
    }
  }

  /**
   * Get confidence distribution
   */
  async getConfidenceDistribution(partId?: string): Promise<Array<{
    range: string;
    count: number;
    percentage: number;
  }>> {
    try {
      let query = `
        SELECT
          CASE
            WHEN compatibility_confidence >= 0.9 THEN '90-100%'
            WHEN compatibility_confidence >= 0.8 THEN '80-89%'
            WHEN compatibility_confidence >= 0.7 THEN '70-79%'
            WHEN compatibility_confidence >= 0.6 THEN '60-69%'
            WHEN compatibility_confidence >= 0.5 THEN '50-59%'
            ELSE '<50%'
          END as confidence_range,
          COUNT(*) as count
        FROM parts_compatibility
        WHERE status = 'confirmed'
      `;

      const params: any[] = [];

      if (partId) {
        query += ' AND part_id = $1';
        params.push(partId);
      }

      query += ' GROUP BY confidence_range ORDER BY MIN(compatibility_confidence) DESC';

      const result = await this.db.query(query, params);
      const total = result.rows.reduce((sum, row) => sum + parseInt(row.count), 0);

      return result.rows.map(row => ({
        range: row.confidence_range,
        count: parseInt(row.count),
        percentage: total > 0 ? (parseInt(row.count) / total) * 100 : 0,
      }));
    } catch (error) {
      console.error('Error getting confidence distribution:', error);
      throw error;
    }
  }

  /**
   * Get compatibility gaps (parts without confirmed compatibility)
   */
  async getCompatibilityGaps(options: {
    categoryId?: string;
    brandId?: string;
    limit?: number;
  } = {}): Promise<Array<{
    partId: string;
    partNumber: string;
    partName: string;
    brandName?: string;
    categoryName?: string;
    gapReason: string;
  }>> {
    try {
      const { categoryId, brandId, limit = 50 } = options;

      let query = `
        SELECT
          p.id as part_id,
          p.part_number,
          p.name,
          pb.name as brand_name,
          pc.name as category_name,
          CASE
            WHEN pcx_count.total = 0 THEN 'No compatibility records'
            WHEN pcx_count.confirmed = 0 THEN 'No confirmed compatibility'
            WHEN pcx_count.high_confidence = 0 THEN 'No high confidence compatibility'
            ELSE 'Low compatibility coverage'
          END as gap_reason
        FROM parts p
        LEFT JOIN parts_brands pb ON p.brand_id = pb.id
        LEFT JOIN parts_categories pc ON p.category_id = pc.id
        LEFT JOIN (
          SELECT
            part_id,
            COUNT(*) as total,
            COUNT(CASE WHEN status = 'confirmed' THEN 1 END) as confirmed,
            COUNT(CASE WHEN status = 'confirmed' AND compatibility_confidence >= 0.8 THEN 1 END) as high_confidence
          FROM parts_compatibility
          GROUP BY part_id
        ) pcx_count ON p.id = pcx_count.part_id
        WHERE p.status = 'active'
        AND (pcx_count.total = 0 OR pcx_count.confirmed = 0 OR pcx_count.high_confidence = 0)
      `;

      const params: any[] = [];

      if (categoryId) {
        query += ` AND p.category_id = $${params.length + 1}`;
        params.push(categoryId);
      }

      if (brandId) {
        query += ` AND p.brand_id = $${params.length + 1}`;
        params.push(brandId);
      }

      query += ` ORDER BY p.created_at DESC LIMIT $${params.length + 1}`;
      params.push(limit);

      const result = await this.db.query(query, params);

      return result.rows.map(row => ({
        partId: row.part_id,
        partNumber: row.part_number,
        partName: row.name,
        brandName: row.brand_name,
        categoryName: row.category_name,
        gapReason: row.gap_reason,
      }));
    } catch (error) {
      console.error('Error getting compatibility gaps:', error);
      throw error;
    }
  }
}

export default CompatibilityService;