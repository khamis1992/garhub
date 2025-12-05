import axios, { AxiosInstance } from 'axios';
import { cache } from '@shared/config/redis';
import { db } from '@shared/config/database';
import config from '@config/config';
import {
  Vehicle,
  VehicleMake,
  VehicleModel,
  VehicleTrim,
  VinDecodingCache,
  VehicleCompatibilityRequest,
  VehicleCompatibilityResponse,
} from '@types/index';
import { ExternalServiceError, NotFoundError } from '@shared/middleware/errorHandler';
import { logger } from '@config/logger';

export interface VinDecodedData {
  vin: string;
  make: string;
  model: string;
  year: number;
  trim?: string;
  bodyStyle?: string;
  drivetrain?: string;
  engine?: string;
  transmission?: string;
  fuelType?: string;
  doors?: number;
  plantCountry?: string;
  plantState?: string;
  vehicleType?: string;
  manufacturer?: string;
  series?: string;
  notes?: string[];
}

export interface NHTSAResponse {
  Count: number;
  Message: string;
  Results: Array<{
    VIN: string;
    Make: string;
    Model: string;
    ModelYear: string;
    Trim?: string;
    DisplacementCC?: string;
    DisplacementL?: string;
    EngineCylinders?: string;
    TransmissionStyle?: string;
    TransmissionSpeeds?: string;
    Transmission?: string;
    DrivenWheels?: string;
    BodyClass?: string;
    Doors?: string;
    FuelTypePrimary?: string;
    FuelTypeSecondary?: string;
    PlantCountry?: string;
    PlantState?: string;
    PlantCity?: string;
    GVWR?: string;
    VehicleType?: string;
    Manufacturer?: string;
    Series?: string;
    Series2?: string;
    Turbo?: string;
    DoS?: string;
    Abs?: string;
    ManufacturerId?: string;
    TrailerBodyLength?: string;
    TrailerWidth?: string;
    GVWR2?: string;
    AirBagLocFront?: string;
    AirBagLocSide?: string;
    CoolingCapacity?: string;
    EngineModel?: string;
    ValveTrainDesign?: string;
    DisplacementCI?: string;
    EngineBrakeHP?: string;
    BatteryType?: string;
    BatteryVoltage?: string;
    BatteryAmps?: string;
    AlternatorOutput?: string;
    FuelSystemControlType?: string;
    FuelInjectionType?: string;
    EngineConfiguration?: string;
    OtherEngineInfo?: string;
    BrakeSystemType?: string;
    FrontBrakeType?: string;
    RearBrakeType?: string;
    FrontSuspension?: string;
    RearSuspension?: string;
    SteeringType?: string;
    AdditionalErrorText?: string;
  }>;
}

export class VinDecoderService {
  private httpClient: AxiosInstance;
  private cache: typeof cache;

  constructor() {
    this.cache = new CacheManager(cache.client, 'garhub:vin:');

    // Configure HTTP client for VIN decoding
    this.httpClient = axios.create({
      baseURL: config.vinDecoder.baseUrl,
      timeout: config.vinDecoder.timeout,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'GarHub-Vehicle-Service/1.0',
      },
    });

    // Request interceptor for logging
    this.httpClient.interceptors.request.use(
      (request) => {
        logger.debug('VIN decoder request', {
          url: request.url,
          method: request.method,
        });
        return request;
      },
      (error) => {
        logger.error('VIN decoder request error', { error: error.message });
        return Promise.reject(error);
      }
    );

    // Response interceptor for logging
    this.httpClient.interceptors.response.use(
      (response) => {
        logger.debug('VIN decoder response', {
          status: response.status,
          url: response.config.url,
        });
        return response;
      },
      (error) => {
        logger.error('VIN decoder response error', {
          status: error.response?.status,
          url: error.config?.url,
          error: error.message,
        });
        return Promise.reject(error);
      }
    );
  }

  // Decode VIN from external API
  async decodeVin(vin: string): Promise<VinDecodedData> {
    try {
      // Validate VIN format
      this.validateVinFormat(vin);

      // Check cache first
      const cacheKey = `decode:${vin}`;
      let cachedData = await this.cache.get<VinDecodedData>(cacheKey);

      if (cachedData) {
        logger.info('VIN data retrieved from cache', { vin });
        return cachedData;
      }

      // Decode VIN from NHTSA API
      const nhtsaData = await this.decodeFromNHTSA(vin);

      // Transform NHTSA data to our format
      const decodedData: VinDecodedData = {
        vin,
        make: nhtsaData.Make || '',
        model: nhtsaData.Model || '',
        year: parseInt(nhtsaData.ModelYear) || 0,
        trim: nhtsaData.Trim,
        bodyStyle: nhtsaData.BodyClass,
        drivetrain: nhtsaData.DrivenWheels,
        engine: this.formatEngineInfo(nhtsaData),
        transmission: this.formatTransmissionInfo(nhtsaData),
        fuelType: this.getFuelType(nhtsaData.FuelTypePrimary, nhtsaData.FuelTypeSecondary),
        doors: nhtsaData.Doors ? parseInt(nhtsaData.Doors) : undefined,
        plantCountry: nhtsaData.PlantCountry,
        plantState: nhtsaData.PlantState,
        vehicleType: nhtsaData.VehicleType,
        manufacturer: nhtsaData.Manufacturer,
        series: nhtsaData.Series,
        notes: this.getDecodingNotes(nhtsaData),
      };

      // Cache the decoded data
      await this.cache.set(cacheKey, decodedData, 86400); // 24 hours

      // Store in database for analytics
      await this.storeVinDecodingCache(vin, decodedData, 'nhtsa');

      logger.info('VIN decoded successfully', { vin, make: decodedData.make, model: decodedData.model });

      return decodedData;
    } catch (error) {
      logger.error('VIN decoding failed', { error: error.message, vin });
      throw new ExternalServiceError('VIN Decoder', `Failed to decode VIN: ${error.message}`);
    }
  }

  // Decode from NHTSA API
  private async decodeFromNHTSA(vin: string): Promise<NHTSAResponse['Results'][0]> {
    const maxRetries = config.vinDecoder.retries;
    let lastError: Error;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        const response = await this.httpClient.get<NHTSAResponse>(
          `vehicles/DecodeVin/${vin}?format=json`
        );

        if (response.data.Count === 0) {
          throw new NotFoundError('VIN not found in database');
        }

        if (response.data.Message === 'Results returned successfully') {
          return response.data.Results[0];
        }

        throw new Error(`NHTSA API error: ${response.data.Message}`);
      } catch (error) {
        lastError = error;

        if (attempt < maxRetries) {
          const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
          logger.warn(`VIN decoding attempt ${attempt} failed, retrying in ${delay}ms`, {
            vin,
            error: error.message,
          });
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }

    throw lastError;
  }

  // Get vehicle compatibility by VIN
  async getCompatibilityByVin(request: VehicleCompatibilityRequest): Promise<VehicleCompatibilityResponse> {
    try {
      const { vin, partNumber, category } = request;

      // Decode VIN first
      const decodedVin = await this.decodeVin(vin);

      // Get vehicle make and model IDs from database
      const vehicleData = await this.getOrCreateVehicleFromVin(decodedVin);

      // Check compatibility in database
      const compatibility = await this.checkCompatibility(vehicleData.id, partNumber, category);

      // If no direct compatibility found, check AI-powered compatibility if enabled
      if (!compatibility.compatible && config.compatibility.enableAI) {
        const aiCompatibility = await this.getAICompatibility(vehicleData, partNumber, category);
        if (aiCompatibility.compatible && aiCompatibility.confidence >= config.compatibility.confidenceThreshold) {
          return aiCompatibility;
        }
      }

      return compatibility;
    } catch (error) {
      logger.error('Compatibility check failed', { error: error.message, request });
      throw error;
    }
  }

  // Get or create vehicle from VIN data
  private async getOrCreateVehicleFromVin(vinData: VinDecodedData): Promise<Vehicle> {
    // Find existing make
    let makeResult = await db.query(
      'SELECT id FROM vehicle_makes WHERE name = $1',
      [vinData.make]
    );

    let makeId: string;

    if (makeResult.rows.length === 0) {
      // Create new make
      const insertMake = await db.query(`
        INSERT INTO vehicle_makes (name, slug, is_active, created_at, updated_at)
        VALUES ($1, $2, true, NOW(), NOW())
        RETURNING id
      `, [vinData.make, vinData.make.toLowerCase().replace(/\s+/g, '-')]);

      makeId = insertMake.rows[0].id;
    } else {
      makeId = makeResult.rows[0].id;
    }

    // Find existing model
    let modelResult = await db.query(
      'SELECT id FROM vehicle_models WHERE make_id = $1 AND name = $2',
      [makeId, vinData.model]
    );

    let modelId: string;

    if (modelResult.rows.length === 0) {
      // Create new model
      const insertModel = await db.query(`
        INSERT INTO vehicle_models (
          make_id, name, slug, model_code, vehicle_type, year_start, year_end,
          is_active, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, true, NOW(), NOW())
        RETURNING id
      `, [
        makeId,
        vinData.model,
        vinData.model.toLowerCase().replace(/\s+/g, '-'),
        `${vinData.year}-${vinData.make}-${vinData.model}`,
        this.getVehicleType(vinData.vehicleType),
        vinData.year,
        vinData.year, // Assume same year if not specified
      ]);

      modelId = insertModel.rows[0].id;
    } else {
      modelId = modelResult.rows[0].id;
    }

    // Check if vehicle with VIN already exists
    const existingVehicle = await db.query(
      'SELECT id FROM vehicles WHERE vin = $1',
      [vinData.vin]
    );

    if (existingVehicle.rows.length > 0) {
      // Update existing vehicle with latest data
      await db.query(`
        UPDATE vehicles SET
          make_id = $1, model_id = $2, year = $3, updated_at = NOW()
        WHERE vin = $4
      `, [makeId, modelId, vinData.year, vinData.vin]);

      return { id: existingVehicle.rows[0].id } as Vehicle;
    }

    // Create new vehicle
    const insertVehicle = await db.query(`
      INSERT INTO vehicles (
        vin, make_id, model_id, year, status, created_at, updated_at
      ) VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
      RETURNING id, vin, make_id, model_id, year, status, created_at, updated_at
    `, [vinData.vin, makeId, modelId, vinData.year, 'active']);

    return this.mapDbVehicleToVehicle(insertVehicle.rows[0]);
  }

  // Check compatibility in database
  private async checkCompatibility(
    vehicleId: string,
    partNumber: string,
    category?: string
  ): Promise<VehicleCompatibilityResponse> {
    try {
      let query = `
        SELECT pc.*, p.name as part_name, p.part_number
        FROM part_compatibility pc
        JOIN parts p ON pc.part_id = p.id
        WHERE pc.vehicle_id = $1
      `;

      const params = [vehicleId];

      if (partNumber) {
        query += ' AND p.part_number ILIKE $2';
        params.push(`%${partNumber}%`);
      }

      if (category) {
        query += ' AND EXISTS (SELECT 1 FROM parts_categories pc2 WHERE pc.category_id = pc2.id AND pc2.slug = $3)';
        params.push(category);
      }

      const result = await db.query(query, params);

      if (result.rows.length === 0) {
        return {
          compatible: false,
          confidence: 0,
        };
      }

      const compatibility = result.rows[0];

      return {
        compatible: compatibility.status === 'confirmed',
        confidence: compatibility.compatibility_confidence,
        fitmentNotes: compatibility.fitment_notes,
        requiredParts: compatibility.additional_parts_required,
        modifications: compatibility.modifications_required,
        compatibilityDetails: {
          // This would be populated from vehicle data
          make: '',
          model: '',
          year: 0,
        },
      };
    } catch (error) {
      logger.error('Database compatibility check failed', { error: error.message });
      throw error;
    }
  }

  // AI-powered compatibility (placeholder implementation)
  private async getAICompatibility(
    vehicle: Vehicle,
    partNumber: string,
    category?: string
  ): Promise<VehicleCompatibilityResponse> {
    // This is a placeholder for AI-powered compatibility checking
    // In a real implementation, this would call an ML service or use pattern matching

    logger.debug('AI compatibility check', { vehicleId: vehicle.id, partNumber, category });

    return {
      compatible: false,
      confidence: 0.5,
      fitmentNotes: 'AI compatibility check not implemented yet',
    };
  }

  // Store VIN decoding cache in database
  private async storeVinDecodingCache(vin: string, data: VinDecodedData, source: string): Promise<void> {
    try {
      await db.query(`
        INSERT INTO vin_decoding_cache (
          vin, decoded_data, confidence_score, source, decoded_at, expires_at, access_count
        ) VALUES ($1, $2, $3, $4, NOW(), NOW() + INTERVAL '24 hours', 1)
        ON CONFLICT (vin) DO UPDATE SET
          decoded_data = $2,
          confidence_score = $3,
          source = $4,
          decoded_at = NOW(),
          expires_at = NOW() + INTERVAL '24 hours',
          access_count = vin_decoding_cache.access_count + 1
      `, [vin, JSON.stringify(data), 1.0, source]);
    } catch (error) {
      logger.error('Failed to store VIN decoding cache', { error: error.message, vin });
    }
  }

  // Helper methods

  private validateVinFormat(vin: string): void {
    if (!vin || typeof vin !== 'string') {
      throw new Error('VIN is required and must be a string');
    }

    // Remove any spaces or dashes
    const cleanVin = vin.replace(/[-\s]/g, '').toUpperCase();

    if (cleanVin.length !== 17) {
      throw new Error('VIN must be exactly 17 characters long');
    }

    if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(cleanVin)) {
      throw new Error('VIN contains invalid characters');
    }
  }

  private formatEngineInfo(data: any): string {
    const parts = [];

    if (data.DisplacementL) {
      parts.push(`${data.DisplacementL}L`);
    }

    if (data.EngineCylinders) {
      parts.push(`${data.EngineCylinders}-cylinder`);
    }

    if (data.EngineModel) {
      parts.push(data.EngineModel);
    }

    return parts.join(' ');
  }

  private formatTransmissionInfo(data: any): string {
    const parts = [];

    if (data.TransmissionStyle) {
      parts.push(data.TransmissionStyle);
    }

    if (data.TransmissionSpeeds) {
      parts.push(`${data.TransmissionSpeeds}-speed`);
    }

    return parts.join(' ');
  }

  private getFuelType(primary?: string, secondary?: string): string {
    if (primary && secondary) {
      return `${primary}/${secondary}`;
    }
    return primary || '';
  }

  private getVehicleType(type?: string): string {
    const typeMap: Record<string, string> = {
      'MOTORCYCLE': 'motorcycle',
      'PASSENGER CAR': 'sedan',
      'TRUCK': 'truck',
      'BUS': 'bus',
      'TRAILER': 'truck',
      'MPV': 'suv',
    };

    return typeMap[type || ''] || 'sedan';
  }

  private getDecodingNotes(data: any): string[] {
    const notes: string[] = [];

    if (data.Turbo === 'Y') {
      notes.push('Turbocharged');
    }

    if (data.Abs === 'Y') {
      notes.push('ABS equipped');
    }

    if (data.AirBagLocFront === 'Y') {
      notes.push('Front airbags');
    }

    if (data.AirBagLocSide === 'Y') {
      notes.push('Side airbags');
    }

    return notes;
  }

  private mapDbVehicleToVehicle(dbVehicle: any): Vehicle {
    return {
      id: dbVehicle.id,
      vin: dbVehicle.vin,
      makeId: dbVehicle.make_id,
      modelId: dbVehicle.model_id,
      year: dbVehicle.year,
      status: dbVehicle.status,
      createdAt: dbVehicle.created_at,
      updatedAt: dbVehicle.updated_at,
    } as Vehicle;
  }
}

export const vinDecoderService = new VinDecoderService();