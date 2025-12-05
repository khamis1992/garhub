import { DatabaseManager } from '../config/database';
import {
  PartsModel,
  CreatePartRequest,
  UpdatePartRequest
} from '../models/Part';
import {
  PartImageModel,
  CreatePartImageRequest
} from '../models/PartImage';
import { PartsService } from './PartsService';
import { CompatibilityService } from './CompatibilityService';
import { config } from '../config/config';
import {
  Part,
  PartsCategory,
  PartsBrand,
  ApiResponse,
  PaginatedResponse,
  BulkOperationRequest,
  BulkOperationResponse
} from '@garhub/shared/types';
import { promises as fs } from 'fs';
import path from 'path';

export interface BulkImportRequest {
  operation: 'create' | 'update' | 'delete';
  dataType: 'parts' | 'categories' | 'brands' | 'compatibility' | 'images';
  data: any[];
  options?: {
    validateOnly?: boolean;
    continueOnError?: boolean;
    updateExisting?: boolean;
    conflictResolution?: 'skip' | 'update' | 'replace';
    batchSize?: number;
    generateIds?: boolean;
    timestamp?: string;
  };
}

export interface BulkImportResult {
  operationId: string;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'cancelled';
  totalItems: number;
  processedItems: number;
  successfulItems: any[];
  failedItems: Array<{ index: number; item: any; error: string }>;
  errors: string[];
  warnings: string[];
  startTime: string;
  endTime?: string;
  duration?: number;
  metadata: Record<string, any>;
}

export interface BulkExportRequest {
  dataType: 'parts' | 'categories' | 'brands' | 'compatibility' | 'images';
  filters?: Record<string, any>;
  format: 'json' | 'csv' | 'xlsx';
  fields?: string[];
  language?: 'en' | 'ar';
}

export interface InventoryUpdateRequest {
  updates: Array<{
    partId: string;
    partNumber?: string;
    quantity: number;
    price?: number;
    condition?: string;
    location?: string;
    lastUpdated: string;
  }>;
  source: 'manual' | 'api' | 'file_import';
  updateType: 'increment' | 'decrement' | 'set';
}

export interface PriceUpdateRequest {
  updates: Array<{
    partId: string;
    partNumber?: string;
    newPrice: number;
    oldPrice?: number;
    currency: string;
    reason?: string;
    effectiveDate: string;
  }>;
  updateType: 'percentage' | 'fixed' | 'tiered';
  tieredPricing?: Array<{
    minQuantity: number;
    maxQuantity?: number;
    price: number;
  }>;
}

export class BulkOperationsService {
  private partsModel: PartsModel;
  private imageModel: PartImageModel;
  private partsService: PartsService;
  private compatibilityService: CompatibilityService;
  private db: DatabaseManager;

  constructor(db: DatabaseManager) {
    this.db = db;
    this.partsModel = new PartsModel(db);
    this.imageModel = new PartImageModel(db);
    this.partsService = new PartsService(db);
    this.compatibilityService = new CompatibilityService(db);
  }

  // =================================
  // Bulk Import Operations
  // =================================

  /**
   * Process bulk import operation
   */
  async processBulkImport(request: BulkImportRequest): Promise<BulkImportResult> {
    try {
      const operationId = this.generateOperationId();
      const startTime = new Date().toISOString();

      console.log(`Starting bulk import operation ${operationId}`);

      const result: BulkImportResult = {
        operationId,
        status: 'processing',
        totalItems: request.data.length,
        processedItems: 0,
        successfulItems: [],
        failedItems: [],
        errors: [],
        warnings: [],
        startTime,
        metadata: {
          dataType: request.dataType,
          operation: request.operation,
          options: request.options,
        },
      };

      // Set timeout for long-running operations
      const maxItems = config.partsService?.maxBulkItems || 1000;
      if (request.data.length > maxItems) {
        result.warnings.push(`Dataset size (${request.data.length}) exceeds recommended maximum (${maxItems}). Performance may be impacted.`);
      }

      // Process based on data type
      switch (request.dataType) {
        case 'parts':
          await this.processBulkPartsImport(request, result);
          break;
        case 'categories':
          await this.processBulkCategoriesImport(request, result);
          break;
        case 'brands':
          await this.processBulkBrandsImport(request, result);
          break;
        case 'compatibility':
          await this.processBulkCompatibilityImport(request, result);
          break;
        case 'images':
          await this.processBulkImagesImport(request, result);
          break;
        default:
          throw new Error(`Unsupported data type: ${request.dataType}`);
      }

      result.status = result.failedItems.length === 0 ? 'completed' : 'completed_with_errors';
      result.endTime = new Date().toISOString();
      result.duration = new Date(result.endTime).getTime() - new Date(result.startTime).getTime();

      console.log(`Bulk import operation ${operationId} completed in ${result.duration}ms`);

      return result;
    } catch (error) {
      console.error('Error processing bulk import:', error);
      throw error;
    }
  }

  /**
   * Process bulk parts import
   */
  private async processBulkPartsImport(
    request: BulkImportRequest,
    result: BulkImportResult
  ): Promise<void> {
    const { operation, data, options = {} } = request;
    const { validateOnly = false, continueOnError = true, updateExisting = true } = options;

    for (let i = 0; i < data.length; i++) {
      const item = data[i];
      result.processedItems++;

      try {
        if (operation === 'create') {
          if (validateOnly) {
            await this.validatePartData(item as CreatePartRequest);
          } else {
            // Check for existing part by part number
            const existingPart = await this.partsModel.getPartByNumber(item.partNumber);
            if (existingPart && updateExisting) {
              const updatedPart = await this.partsService.updatePart(existingPart.id, item as UpdatePartRequest);
              result.successfulItems.push(updatedPart);
            } else if (!existingPart) {
              const createdPart = await this.partsService.createPart(item as CreatePartRequest);
              result.successfulItems.push(createdPart);
            } else {
              result.warnings.push(`Part ${item.partNumber} already exists and updateExisting is false`);
            }
          }
        } else if (operation === 'update') {
          if (!item.id) {
            throw new Error('Part ID is required for update operation');
          }
          if (validateOnly) {
            const existingPart = await this.partsModel.getPartById(item.id);
            if (!existingPart) {
              throw new Error(`Part with ID ${item.id} not found`);
            }
          } else {
            const updatedPart = await this.partsService.updatePart(item.id, item as UpdatePartRequest);
            result.successfulItems.push(updatedPart);
          }
        } else if (operation === 'delete') {
          if (!item.id) {
            throw new Error('Part ID is required for delete operation');
          }
          if (validateOnly) {
            const existingPart = await this.partsModel.getPartById(item.id);
            if (!existingPart) {
              throw new Error(`Part with ID ${item.id} not found`);
            }
          } else {
            const success = await this.partsService.deletePart(item.id);
            if (success) {
              result.successfulItems.push({ id: item.id, deleted: true });
            } else {
              throw new Error(`Failed to delete part ${item.id}`);
            }
          }
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        result.failedItems.push({
          index: i,
          item,
          error: errorMessage,
        });
        result.errors.push(`Item ${i}: ${errorMessage}`);

        if (!continueOnError) {
          result.status = 'failed';
          break;
        }
      }

      // Log progress every 100 items
      if (result.processedItems % 100 === 0) {
        console.log(`Processed ${result.processedItems}/${result.totalItems} items`);
      }
    }
  }

  /**
   * Process bulk categories import
   */
  private async processBulkCategoriesImport(
    request: BulkImportRequest,
    result: BulkImportResult
  ): Promise<void> {
    // Implementation for bulk categories import
    // This would follow similar pattern to parts import
    console.log('Processing bulk categories import...');
  }

  /**
   * Process bulk brands import
   */
  private async processBulkBrandsImport(
    request: BulkImportRequest,
    result: BulkImportResult
  ): Promise<void> {
    // Implementation for bulk brands import
    // This would follow similar pattern to parts import
    console.log('Processing bulk brands import...');
  }

  /**
   * Process bulk compatibility import
   */
  private async processBulkCompatibilityImport(
    request: BulkImportRequest,
    result: BulkImportResult
  ): Promise<void> {
    const { data, options = {} } = request;
    const { validateOnly = false, continueOnError = true } = options;

    for (let i = 0; i < data.length; i++) {
      const item = data[i];
      result.processedItems++;

      try {
        if (validateOnly) {
          // Validate compatibility data
          if (!item.partId && !item.partNumber) {
            throw new Error('Part ID or part number is required');
          }
          if (!item.makeId && !item.vehicleId) {
            throw new Error('Make ID or vehicle ID is required');
          }
        } else {
          // Find part by ID or number
          let partId = item.partId;
          if (!partId && item.partNumber) {
            const part = await this.partsModel.getPartByNumber(item.partNumber);
            if (!part) {
              throw new Error(`Part with number ${item.partNumber} not found`);
            }
            partId = part.id;
          }

          // Create compatibility record
          await this.compatibilityService.addCompatibility({
            ...item,
            partId,
          });

          result.successfulItems.push({
            partId,
            compatibility: item,
          });
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        result.failedItems.push({
          index: i,
          item,
          error: errorMessage,
        });
        result.errors.push(`Item ${i}: ${errorMessage}`);

        if (!continueOnError) {
          result.status = 'failed';
          break;
        }
      }
    }
  }

  /**
   * Process bulk images import
   */
  private async processBulkImagesImport(
    request: BulkImportRequest,
    result: BulkImportResult
  ): Promise<void> {
    // Implementation for bulk images import
    // This would handle multiple image files for multiple parts
    console.log('Processing bulk images import...');
  }

  // =================================
  // Inventory Management Operations
  // =================================

  /**
   * Update inventory levels in bulk
   */
  async updateInventory(request: InventoryUpdateRequest): Promise<{
    totalUpdates: number;
    successful: number;
    failed: number;
    errors: string[];
  }> {
    try {
      const { updates, source, updateType } = request;
      let successful = 0;
      let failed = 0;
      const errors: string[] = [];

      console.log(`Processing ${updates.length} inventory updates from ${source}`);

      for (const update of updates) {
        try {
          // Find part
          let part;
          if (update.partId) {
            part = await this.partsModel.getPartById(update.partId);
          } else if (update.partNumber) {
            part = await this.partsModel.getPartByNumber(update.partNumber);
          }

          if (!part) {
            throw new Error(`Part not found: ${update.partId || update.partNumber}`);
          }

          // Update inventory (this would integrate with inventory service)
          // For now, just log the update
          console.log(`Updating inventory for part ${part.partNumber}: ${update.quantity} (${updateType})`);

          successful++;
        } catch (error) {
          failed++;
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          errors.push(`${update.partId || update.partNumber}: ${errorMessage}`);
        }
      }

      console.log(`Inventory update completed: ${successful} successful, ${failed} failed`);

      return {
        totalUpdates: updates.length,
        successful,
        failed,
        errors,
      };
    } catch (error) {
      console.error('Error updating inventory:', error);
      throw error;
    }
  }

  /**
   * Update prices in bulk
   */
  async updatePrices(request: PriceUpdateRequest): Promise<{
    totalUpdates: number;
    successful: number;
    failed: number;
    errors: string[];
    totalValueChange: number;
  }> {
    try {
      const { updates, updateType, tieredPricing } = request;
      let successful = 0;
      let failed = 0;
      const errors: string[] = [];
      let totalValueChange = 0;

      console.log(`Processing ${updates.length} price updates (${updateType})`);

      for (const update of updates) {
        try {
          // Find part
          let part;
          if (update.partId) {
            part = await this.partsModel.getPartById(update.partId);
          } else if (update.partNumber) {
            part = await this.partsModel.getPartByNumber(update.partNumber);
          }

          if (!part) {
            throw new Error(`Part not found: ${update.partId || update.partNumber}`);
          }

          const oldPrice = part.msrp || 0;
          let newPrice = update.newPrice;

          // Apply update type logic
          if (updateType === 'percentage' && oldPrice > 0) {
            const percentageChange = (newPrice - oldPrice) / oldPrice * 100;
            newPrice = oldPrice * (1 + percentageChange / 100);
          }

          // Update part price
          const updatedPart = await this.partsService.updatePart(part.id, {
            msrp: newPrice,
          });

          totalValueChange += (newPrice - oldPrice);
          successful++;

          console.log(`Updated price for part ${part.partNumber}: ${oldPrice} -> ${newPrice}`);
        } catch (error) {
          failed++;
          const errorMessage = error instanceof Error ? error.message : 'Unknown error';
          errors.push(`${update.partId || update.partNumber}: ${errorMessage}`);
        }
      }

      console.log(`Price update completed: ${successful} successful, ${failed} failed, total change: ${totalValueChange}`);

      return {
        totalUpdates: updates.length,
        successful,
        failed,
        errors,
        totalValueChange,
      };
    } catch (error) {
      console.error('Error updating prices:', error);
      throw error;
    }
  }

  // =================================
  // Export Operations
  // =================================

  /**
   * Export data in bulk
   */
  async exportData(request: BulkExportRequest): Promise<{
    downloadUrl: string;
    filename: string;
    size: number;
    recordCount: number;
    expiresAt: string;
  }> {
    try {
      const { dataType, filters = {}, format, fields, language = 'en' } = request;

      console.log(`Exporting ${dataType} data in ${format} format`);

      // Generate export filename
      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `${dataType}_export_${timestamp}.${format}`;

      // Get data based on type
      let data: any[] = [];
      switch (dataType) {
        case 'parts':
          const partsResult = await this.partsModel.searchParts({
            ...filters,
            limit: 10000, // Limit for export
          });
          data = partsResult.data;
          break;
        // Add other data types as needed
        default:
          throw new Error(`Unsupported data type for export: ${dataType}`);
      }

      // Process and format data
      let exportData: any;
      let size = 0;

      if (format === 'json') {
        exportData = JSON.stringify(data, null, 2);
        size = Buffer.byteLength(exportData, 'utf8');
      } else if (format === 'csv') {
        exportData = this.convertToCSV(data, fields);
        size = Buffer.byteLength(exportData, 'utf8');
      } else {
        throw new Error(`Unsupported export format: ${format}`);
      }

      // Save export file
      const exportPath = path.join(process.cwd(), 'exports', filename);
      await fs.writeFile(exportPath, exportData);

      // Generate download URL (this would be a proper URL in production)
      const downloadUrl = `/exports/download/${filename}`;
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(); // 24 hours

      console.log(`Export completed: ${data.length} records, ${size} bytes`);

      return {
        downloadUrl,
        filename,
        size,
        recordCount: data.length,
        expiresAt,
      };
    } catch (error) {
      console.error('Error exporting data:', error);
      throw error;
    }
  }

  // =================================
  // Utility Methods
  // =================================

  /**
   * Generate unique operation ID
   */
  private generateOperationId(): string {
    return `bulk_op_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  }

  /**
   * Validate part data
   */
  private async validatePartData(partData: CreatePartRequest): Promise<void> {
    if (!partData.partNumber) {
      throw new Error('Part number is required');
    }

    if (!partData.name) {
      throw new Error('Part name is required');
    }

    if (!partData.categoryId) {
      throw new Error('Category ID is required');
    }

    if (!partData.brandId) {
      throw new Error('Brand ID is required');
    }

    // Check for duplicates
    const existingPart = await this.partsModel.partNumberExists(partData.partNumber);
    if (existingPart) {
      throw new Error(`Part number ${partData.partNumber} already exists`);
    }
  }

  /**
   * Convert data to CSV format
   */
  private convertToCSV(data: any[], fields?: string[]): string {
    if (data.length === 0) {
      return '';
    }

    const headers = fields || Object.keys(data[0]);
    const csvRows = [headers.join(',')];

    for (const row of data) {
      const values = headers.map(header => {
        const value = row[header];
        if (value === null || value === undefined) {
          return '';
        }
        const stringValue = String(value);
        // Escape quotes and wrap in quotes if contains comma
        if (stringValue.includes(',') || stringValue.includes('"')) {
          return `"${stringValue.replace(/"/g, '""')}"`;
        }
        return stringValue;
      });
      csvRows.push(values.join(','));
    }

    return csvRows.join('\n');
  }

  /**
   * Get operation status
   */
  async getOperationStatus(operationId: string): Promise<BulkImportResult | null> {
    // This would typically store and retrieve operation status from database
    // For now, return null
    return null;
  }

  /**
   * Cancel operation
   */
  async cancelOperation(operationId: string): Promise<boolean> {
    // This would typically cancel a running operation
    // For now, return false
    return false;
  }

  /**
   * Get operation history
   */
  async getOperationHistory(
    filters: {
      dataType?: string;
      status?: string;
      dateFrom?: string;
      dateTo?: string;
      limit?: number;
    } = {}
  ): Promise<BulkImportResult[]> {
    // This would typically retrieve operation history from database
    // For now, return empty array
    return [];
  }

  /**
   * Cleanup old export files
   */
  async cleanupOldExports(maxAgeHours = 24): Promise<{
    totalFiles: number;
    deleted: number;
    spaceRecovered: number;
  }> {
    try {
      const exportDir = path.join(process.cwd(), 'exports');
      const files = await fs.readdir(exportDir);
      const maxAge = maxAgeHours * 60 * 60 * 1000;
      const now = Date.now();

      let deleted = 0;
      let spaceRecovered = 0;

      for (const file of files) {
        const filePath = path.join(exportDir, file);
        const stats = await fs.stat(filePath);

        if (now - stats.mtime.getTime() > maxAge) {
          const size = stats.size;
          await fs.unlink(filePath);
          deleted++;
          spaceRecovered += size;
        }
      }

      return {
        totalFiles: files.length,
        deleted,
        spaceRecovered,
      };
    } catch (error) {
      console.error('Error cleaning up old exports:', error);
      return {
        totalFiles: 0,
        deleted: 0,
        spaceRecovered: 0,
      };
    }
  }
}

export default BulkOperationsService;