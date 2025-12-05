import { Pool } from 'pg';
import { logger } from '../config/logger';
import { getCacheService } from '../config/redis';
import { getDatabasePool } from '../config/database';
import config from '../config/config';
import { InventoryService } from './InventoryService';
import { InventoryItem, BulkOperationRequest, BulkOperationResponse } from '../models/InventoryItem';

export interface BulkImportItem {
  sku: string;
  partNumber: string;
  quantity: number;
  unitCost?: number;
  listPrice?: number;
  condition?: string;
  location?: string;
  binLocation?: string;
  notes?: string;
}

export interface BulkOperationStatus {
  id: string;
  tenantId: string;
  operationType: 'import' | 'export' | 'update' | 'delete';
  status: 'pending' | 'processing' | 'completed' | 'failed';
  totalItems: number;
  processedItems: number;
  successfulItems: number;
  failedItems: number;
  errors: string[];
  startedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
}

export class BulkOperationsService {
  private db: Pool;
  private cache: Awaited<ReturnType<typeof getCacheService>>;
  private inventoryService: InventoryService;

  constructor() {
    this.db = getDatabasePool();
    this.inventoryService = new InventoryService();
  }

  private async initializeCache() {
    if (!this.cache) {
      this.cache = await getCacheService();
    }
  }

  async bulkImportInventory(
    tenantId: string,
    items: BulkImportItem[],
    options: {
      validateOnly?: boolean;
      continueOnError?: boolean;
      userId?: string;
    } = {}
  ): Promise<BulkOperationResponse<InventoryItem>> {
    await this.initializeCache();

    const operationId = `import_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const status: BulkOperationStatus = {
      id: operationId,
      tenantId,
      operationType: 'import',
      status: 'pending',
      totalItems: items.length,
      processedItems: 0,
      successfulItems: 0,
      failedItems: 0,
      errors: [],
      createdAt: new Date(),
    };

    // Store operation status
    await this.storeOperationStatus(status);

    if (options.validateOnly) {
      return this.validateBulkImport(tenantId, items);
    }

    // Process in background
    this.processBulkImport(tenantId, items, options, status);

    return {
      success: true,
      totalItems: items.length,
      processedItems: 0,
      successfulItems: [],
      failedItems: [],
      errors: [],
    };
  }

  async bulkUpdateInventory(
    tenantId: string,
    updates: Array<{ id: string; changes: Partial<InventoryItem> }>,
    options: {
      validateOnly?: boolean;
      continueOnError?: boolean;
      userId?: string;
    } = {}
  ): Promise<BulkOperationResponse<InventoryItem>> {
    await this.initializeCache();

    const operationId = `update_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const status: BulkOperationStatus = {
      id: operationId,
      tenantId,
      operationType: 'update',
      status: 'pending',
      totalItems: updates.length,
      processedItems: 0,
      successfulItems: 0,
      failedItems: 0,
      errors: [],
      createdAt: new Date(),
    };

    // Store operation status
    await this.storeOperationStatus(status);

    if (options.validateOnly) {
      return this.validateBulkUpdate(tenantId, updates);
    }

    // Process in background
    this.processBulkUpdate(tenantId, updates, options, status);

    return {
      success: true,
      totalItems: updates.length,
      processedItems: 0,
      successfulItems: [],
      failedItems: [],
      errors: [],
    };
  }

  async bulkExportInventory(
    tenantId: string,
    filters: {
      partIds?: string[];
      locationIds?: string[];
      conditions?: string[];
      format: 'csv' | 'json' | 'xlsx';
    }
  ): Promise<{ data: string; filename: string; mimeType: string }> {
    await this.initializeCache();

    // Get inventory items
    const { items } = await this.inventoryService.getInventoryItems(tenantId, {
      partId: filters.partIds?.[0], // TODO: Support multiple part IDs
    }, { page: 1, limit: config.inventory.bulkOperationLimit });

    const exportData = items.map(item => ({
      id: item.id,
      sku: item.sku,
      partNumber: item.partNumber || '', // Will need to join with parts table
      partName: '', // Will need to join with parts table
      quantityOnHand: item.quantityOnHand,
      quantityAvailable: item.quantityAvailable,
      quantityReserved: item.quantityReserved,
      unitCost: item.unitCost || 0,
      listPrice: item.listPrice || 0,
      condition: item.condition,
      location: item.location,
      binLocation: item.binLocation,
      reorderLevel: item.reorderLevel,
      leadTimeDays: item.leadTimeDays,
      createdAt: item.createdAt,
      updatedAt: item.updatedAt,
    }));

    switch (filters.format) {
      case 'csv':
        return {
          data: this.convertToCSV(exportData),
          filename: `inventory_export_${new Date().toISOString().split('T')[0]}.csv`,
          mimeType: 'text/csv',
        };
      case 'json':
        return {
          data: JSON.stringify(exportData, null, 2),
          filename: `inventory_export_${new Date().toISOString().split('T')[0]}.json`,
          mimeType: 'application/json',
        };
      case 'xlsx':
        return {
          data: await this.convertToXLSX(exportData),
          filename: `inventory_export_${new Date().toISOString().split('T')[0]}.xlsx`,
          mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        };
      default:
        throw new Error(`Unsupported export format: ${filters.format}`);
    }
  }

  async getBulkOperationStatus(tenantId: string, operationId: string): Promise<BulkOperationStatus | null> {
    await this.initializeCache();

    // Try cache first
    const cacheKey = this.cache.getBulkOperationKey(operationId);
    const cached = await this.cache.get<BulkOperationStatus>(cacheKey);
    if (cached && cached.tenantId === tenantId) {
      return cached;
    }

    // Try database
    const query = `
      SELECT *
      FROM bulk_operations
      WHERE tenant_id = $1 AND id = $2
    `;

    const result = await this.db.query(query, [tenantId, operationId]);
    if (result.rows.length === 0) {
      return null;
    }

    const status = this.mapRowToOperationStatus(result.rows[0]);

    // Cache for 1 hour
    await this.cache.set(cacheKey, status, 3600);

    return status;
  }

  async getBulkOperationsList(
    tenantId: string,
    pagination: { page: number; limit: number } = { page: 1, limit: 20 }
  ): Promise<{ operations: BulkOperationStatus[]; total: number }> {
    const query = `
      SELECT *
      FROM bulk_operations
      WHERE tenant_id = $1
      ORDER BY created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const countQuery = `
      SELECT COUNT(*) FROM bulk_operations WHERE tenant_id = $1
    `;

    const [result, countResult] = await Promise.all([
      this.db.query(query, [tenantId, pagination.limit, (pagination.page - 1) * pagination.limit]),
      this.db.query(countQuery, [tenantId])
    ]);

    const operations = result.rows.map(row => this.mapRowToOperationStatus(row));
    const total = parseInt(countResult.rows[0].count);

    return { operations, total };
  }

  private async processBulkImport(
    tenantId: string,
    items: BulkImportItem[],
    options: any,
    status: BulkOperationStatus
  ): Promise<void> {
    const successfulItems: InventoryItem[] = [];
    const failedItems: Array<{ item: BulkImportItem; error: string }> = [];
    const errors: string[] = [];

    status.status = 'processing';
    status.startedAt = new Date();
    await this.updateOperationStatus(status);

    try {
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        status.processedItems = i + 1;

        try {
          // Find part by part number
          const partQuery = `
            SELECT id FROM parts WHERE part_number = $1 LIMIT 1
          `;
          const partResult = await this.db.query(partQuery, [item.partNumber]);

          if (partResult.rows.length === 0) {
            throw new Error(`Part not found: ${item.partNumber}`);
          }

          const partId = partResult.rows[0].id;

          // Create inventory item
          const inventoryItem = await this.inventoryService.createInventoryItem(tenantId, {
            partId,
            sku: item.sku,
            quantityOnHand: item.quantity,
            quantityAvailable: item.quantity,
            quantityReserved: 0,
            quantityCommitted: 0,
            quantityOnOrder: 0,
            unitCost: item.unitCost,
            listPrice: item.listPrice,
            condition: (item.condition as any) || 'new',
            location: item.location,
            binLocation: item.binLocation,
            leadTimeDays: 0,
            reorderLevel: 10,
            reorderQuantity: 50,
            inspectionRequired: false,
            metadata: {},
            notes: item.notes,
          });

          successfulItems.push(inventoryItem);
          status.successfulItems++;
        } catch (error) {
          const errorMsg = `Row ${i + 1}: ${error.message}`;
          failedItems.push({ item, error: errorMsg });
          errors.push(errorMsg);
          status.failedItems++;

          if (!options.continueOnError) {
            break;
          }
        }

        // Update status every 10 items
        if (i % 10 === 0) {
          await this.updateOperationStatus(status);
        }
      }

      status.status = errors.length > 0 && !options.continueOnError ? 'failed' : 'completed';
      status.completedAt = new Date();
    } catch (error) {
      status.status = 'failed';
      errors.push(`Processing failed: ${error.message}`);
      status.completedAt = new Date();
    }

    await this.updateOperationStatus(status);

    logger.info('Bulk import completed', {
      tenantId,
      operationId: status.id,
      totalItems: status.totalItems,
      successfulItems: status.successfulItems,
      failedItems: status.failedItems,
      errors: errors.length,
    });
  }

  private async processBulkUpdate(
    tenantId: string,
    updates: Array<{ id: string; changes: Partial<InventoryItem> }>,
    options: any,
    status: BulkOperationStatus
  ): Promise<void> {
    const successfulItems: InventoryItem[] = [];
    const failedItems: Array<{ item: any; error: string }> = [];
    const errors: string[] = [];

    status.status = 'processing';
    status.startedAt = new Date();
    await this.updateOperationStatus(status);

    try {
      for (let i = 0; i < updates.length; i++) {
        const update = updates[i];
        status.processedItems = i + 1;

        try {
          const updatedItem = await this.inventoryService.updateInventoryItem(
            tenantId,
            update.id,
            update.changes
          );

          successfulItems.push(updatedItem);
          status.successfulItems++;
        } catch (error) {
          const errorMsg = `Item ${update.id}: ${error.message}`;
          failedItems.push({ item: update, error: errorMsg });
          errors.push(errorMsg);
          status.failedItems++;

          if (!options.continueOnError) {
            break;
          }
        }

        // Update status every 10 items
        if (i % 10 === 0) {
          await this.updateOperationStatus(status);
        }
      }

      status.status = errors.length > 0 && !options.continueOnError ? 'failed' : 'completed';
      status.completedAt = new Date();
    } catch (error) {
      status.status = 'failed';
      errors.push(`Processing failed: ${error.message}`);
      status.completedAt = new Date();
    }

    await this.updateOperationStatus(status);

    logger.info('Bulk update completed', {
      tenantId,
      operationId: status.id,
      totalItems: status.totalItems,
      successfulItems: status.successfulItems,
      failedItems: status.failedItems,
      errors: errors.length,
    });
  }

  private async validateBulkImport(
    tenantId: string,
    items: BulkImportItem[]
  ): Promise<BulkOperationResponse<InventoryItem>> {
    const errors: string[] = [];
    const successfulItems: InventoryItem[] = [];
    const failedItems: Array<{ item: BulkImportItem; error: string }> = [];

    for (let i = 0; i < items.length; i++) {
      const item = items[i];

      // Validate required fields
      if (!item.sku) {
        errors.push(`Row ${i + 1}: SKU is required`);
        failedItems.push({ item, error: 'SKU is required' });
        continue;
      }

      if (!item.partNumber) {
        errors.push(`Row ${i + 1}: Part number is required`);
        failedItems.push({ item, error: 'Part number is required' });
        continue;
      }

      if (item.quantity < 0) {
        errors.push(`Row ${i + 1}: Quantity cannot be negative`);
        failedItems.push({ item, error: 'Quantity cannot be negative' });
        continue;
      }

      // Check if part exists
      const partQuery = `
        SELECT id FROM parts WHERE part_number = $1 LIMIT 1
      `;
      const partResult = await this.db.query(partQuery, [item.partNumber]);

      if (partResult.rows.length === 0) {
        errors.push(`Row ${i + 1}: Part not found: ${item.partNumber}`);
        failedItems.push({ item, error: `Part not found: ${item.partNumber}` });
        continue;
      }

      // Check for duplicate SKU
      const skuQuery = `
        SELECT id FROM inventory_items WHERE tenant_id = $1 AND sku = $2
      `;
      const skuResult = await this.db.query(skuQuery, [tenantId, item.sku]);

      if (skuResult.rows.length > 0) {
        errors.push(`Row ${i + 1}: SKU already exists: ${item.sku}`);
        failedItems.push({ item, error: `SKU already exists: ${item.sku}` });
        continue;
      }
    }

    return {
      success: errors.length === 0,
      totalItems: items.length,
      processedItems: items.length,
      successfulItems,
      failedItems,
      errors,
    };
  }

  private async validateBulkUpdate(
    tenantId: string,
    updates: Array<{ id: string; changes: Partial<InventoryItem> }>
  ): Promise<BulkOperationResponse<InventoryItem>> {
    const errors: string[] = [];
    const successfulItems: InventoryItem[] = [];
    const failedItems: Array<{ item: any; error: string }> = [];

    for (let i = 0; i < updates.length; i++) {
      const update = updates[i];

      // Check if inventory item exists
      const existingItem = await this.inventoryService.getInventoryItem(tenantId, update.id);

      if (!existingItem) {
        errors.push(`Item ${update.id}: Inventory item not found`);
        failedItems.push({ item: update, error: 'Inventory item not found' });
        continue;
      }
    }

    return {
      success: errors.length === 0,
      totalItems: updates.length,
      processedItems: updates.length,
      successfulItems,
      failedItems,
      errors,
    };
  }

  private async storeOperationStatus(status: BulkOperationStatus): Promise<void> {
    const cacheKey = this.cache.getBulkOperationKey(status.id);
    await this.cache.set(cacheKey, status, 3600); // Cache for 1 hour

    // Also store in database for persistence
    const query = `
      INSERT INTO bulk_operations (
        id, tenant_id, operation_type, status, total_items, processed_items,
        successful_items, failed_items, errors, started_at, completed_at, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
    `;

    await this.db.query(query, [
      status.id, status.tenantId, status.operationType, status.status,
      status.totalItems, status.processedItems, status.successfulItems,
      status.failedItems, JSON.stringify(status.errors),
      status.startedAt, status.completedAt, status.createdAt
    ]);
  }

  private async updateOperationStatus(status: BulkOperationStatus): Promise<void> {
    const cacheKey = this.cache.getBulkOperationKey(status.id);
    await this.cache.set(cacheKey, status, 3600);

    const query = `
      UPDATE bulk_operations
      SET status = $1, processed_items = $2, successful_items = $3,
          failed_items = $4, errors = $5, started_at = $6, completed_at = $7
      WHERE id = $8
    `;

    await this.db.query(query, [
      status.status, status.processedItems, status.successfulItems,
      status.failedItems, JSON.stringify(status.errors),
      status.startedAt, status.completedAt, status.id
    ]);
  }

  private convertToCSV(data: any[]): string {
    if (data.length === 0) {
      return '';
    }

    const headers = Object.keys(data[0]);
    const csvRows = [
      headers.join(','),
      ...data.map(row =>
        headers.map(header => {
          const value = row[header];
          return typeof value === 'string' && value.includes(',')
            ? `"${value.replace(/"/g, '""')}"`
            : value;
        }).join(',')
      )
    ];

    return csvRows.join('\n');
  }

  private async convertToXLSX(data: any[]): Promise<string> {
    // TODO: Implement XLSX conversion using xlsx library
    // For now, return JSON as fallback
    return JSON.stringify(data, null, 2);
  }

  private mapRowToOperationStatus(row: any): BulkOperationStatus {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      operationType: row.operation_type,
      status: row.status,
      totalItems: row.total_items,
      processedItems: row.processed_items,
      successfulItems: row.successful_items,
      failedItems: row.failed_items,
      errors: row.errors || [],
      startedAt: row.started_at,
      completedAt: row.completed_at,
      createdAt: row.created_at,
    };
  }
}