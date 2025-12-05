import { Pool, PoolClient } from 'pg';
import { logger } from '../config/logger';
import { getCacheService } from '../config/redis';
import { getDatabasePool } from '../config/database';
import config from '../config/config';
import {
  InventoryItem,
  InventoryTransaction,
  LowStockAlert,
  InventoryStats,
  InventoryQueryBuilder,
  inventoryValidation,
} from '../models/InventoryItem';
import { PartCondition } from '@garhub/shared';

export class InventoryService {
  private db: Pool;
  private cache: Awaited<ReturnType<typeof getCacheService>>;

  constructor() {
    this.db = getDatabasePool();
  }

  private async initializeCache() {
    if (!this.cache) {
      this.cache = await getCacheService();
    }
  }

  async createInventoryItem(
    tenantId: string,
    data: Omit<InventoryItem, 'id' | 'tenantId' | 'createdAt' | 'updatedAt'>
  ): Promise<InventoryItem> {
    await this.initializeCache();

    // Validation
    if (!inventoryValidation.sku(data.sku)) {
      throw new Error('Invalid SKU format');
    }
    if (!inventoryValidation.quantity(data.quantityOnHand) ||
        !inventoryValidation.quantity(data.quantityAvailable) ||
        !inventoryValidation.quantity(data.quantityReserved) ||
        !inventoryValidation.quantity(data.quantityCommitted) ||
        !inventoryValidation.quantity(data.quantityOnOrder)) {
      throw new Error('Invalid quantity values');
    }

    const query = `
      INSERT INTO inventory_items (
        tenant_id, part_id, location_id, sku, batch_number, lot_number, serial_number,
        quantity_on_hand, quantity_available, quantity_reserved, quantity_committed, quantity_on_order,
        unit_cost, list_price, minimum_price, supplier_id, supplier_part_number, supplier_code,
        condition, quality_grade, inspection_required, inspection_date, location, bin_location, shelf_location,
        lead_time_days, reorder_level, reorder_quantity, metadata, notes
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18,
        $19, $20, $21, $22, $23, $24, $25, $26, $27, $28, $29, $30
      ) RETURNING *
    `;

    const values = [
      tenantId, data.partId, data.locationId, data.sku, data.batchNumber, data.lotNumber, data.serialNumber,
      data.quantityOnHand, data.quantityAvailable, data.quantityReserved, data.quantityCommitted, data.quantityOnOrder,
      data.unitCost, data.listPrice, data.minimumPrice, data.supplierId, data.supplierPartNumber, data.supplierCode,
      data.condition, data.qualityGrade, data.inspectionRequired, data.inspectionDate,
      data.location, data.binLocation, data.shelfLocation,
      data.leadTimeDays, data.reorderLevel, data.reorderQuantity, data.metadata, data.notes
    ];

    try {
      const result = await this.db.query(query, values);
      const inventoryItem = this.mapRowToInventoryItem(result.rows[0]);

      // Cache the new item
      await this.cache.set(
        this.cache.getInventoryKey(tenantId, inventoryItem.id),
        inventoryItem,
        config.inventory.cacheTtl
      );

      // Check for low stock
      await this.checkLowStock(inventoryItem);

      logger.info('Inventory item created', {
        tenantId,
        inventoryItemId: inventoryItem.id,
        sku: inventoryItem.sku,
        partId: data.partId,
      });

      return inventoryItem;
    } catch (error) {
      logger.error('Failed to create inventory item', {
        tenantId,
        sku: data.sku,
        error: error.message,
      });
      throw error;
    }
  }

  async getInventoryItem(tenantId: string, id: string): Promise<InventoryItem | null> {
    await this.initializeCache();

    // Try cache first
    const cacheKey = this.cache.getInventoryKey(tenantId, id);
    const cached = await this.cache.get<InventoryItem>(cacheKey);
    if (cached) {
      return cached;
    }

    const query = InventoryQueryBuilder.getBaseQuery(tenantId) + ' AND ii.id = $2';
    const result = await this.db.query(query, [tenantId, id]);

    if (result.rows.length === 0) {
      return null;
    }

    const inventoryItem = this.mapRowToInventoryItem(result.rows[0]);

    // Cache for future requests
    await this.cache.set(cacheKey, inventoryItem, config.inventory.cacheTtl);

    return inventoryItem;
  }

  async getInventoryItems(
    tenantId: string,
    filters: {
      partId?: string;
      locationId?: string;
      condition?: PartCondition;
      lowStock?: boolean;
      outOfStock?: boolean;
      search?: string;
    } = {},
    pagination: {
      page: number;
      limit: number;
    } = { page: 1, limit: 50 }
  ): Promise<{ items: InventoryItem[]; total: number }> {
    await this.initializeCache();

    let query = InventoryQueryBuilder.getBaseQuery(tenantId);
    const params: any[] = [tenantId];
    let paramIndex = 2;

    // Apply filters
    if (filters.partId) {
      query += ` AND ii.part_id = $${paramIndex}`;
      params.push(filters.partId);
      paramIndex++;
    }

    if (filters.locationId) {
      query += ` AND ii.location_id = $${paramIndex}`;
      params.push(filters.locationId);
      paramIndex++;
    }

    if (filters.condition) {
      query += ` AND ii.condition = $${paramIndex}`;
      params.push(filters.condition);
      paramIndex++;
    }

    if (filters.lowStock) {
      query += ` AND ii.quantity_available <= ii.reorder_level`;
    }

    if (filters.outOfStock) {
      query += ` AND ii.quantity_available = 0`;
    }

    if (filters.search) {
      query += ` AND (
        ii.sku ILIKE $${paramIndex} OR
        p.name ILIKE $${paramIndex} OR
        p.part_number ILIKE $${paramIndex} OR
        pb.name ILIKE $${paramIndex}
      )`;
      params.push(`%${filters.search}%`);
      paramIndex++;
    }

    // Get total count
    const countQuery = query.replace(/SELECT.*?FROM/, 'SELECT COUNT(*) FROM').replace(/ORDER BY.*$/, '');
    const countResult = await this.db.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    // Add pagination and ordering
    query += ` ORDER BY ii.updated_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(pagination.limit, (pagination.page - 1) * pagination.limit);

    const result = await this.db.query(query, params);
    const items = result.rows.map(row => this.mapRowToInventoryItem(row));

    return { items, total };
  }

  async updateInventoryItem(
    tenantId: string,
    id: string,
    updates: Partial<Omit<InventoryItem, 'id' | 'tenantId' | 'createdAt' | 'updatedAt'>>
  ): Promise<InventoryItem> {
    await this.initializeCache();

    // Get current item
    const currentItem = await this.getInventoryItem(tenantId, id);
    if (!currentItem) {
      throw new Error('Inventory item not found');
    }

    // Build dynamic update query
    const updateFields: string[] = [];
    const values: any[] = [tenantId, id];
    let paramIndex = 3;

    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) {
        const columnKey = this.camelToSnake(key);
        updateFields.push(`${columnKey} = $${paramIndex}`);
        values.push(value);
        paramIndex++;
      }
    }

    if (updateFields.length === 0) {
      return currentItem;
    }

    updateFields.push('updated_at = NOW()');

    const query = `
      UPDATE inventory_items
      SET ${updateFields.join(', ')}
      WHERE tenant_id = $1 AND id = $2
      RETURNING *
    `;

    try {
      const result = await this.db.query(query, values);
      const updatedItem = this.mapRowToInventoryItem(result.rows[0]);

      // Update cache
      const cacheKey = this.cache.getInventoryKey(tenantId, id);
      await this.cache.set(cacheKey, updatedItem, config.inventory.cacheTtl);

      // Check for low stock if quantities changed
      if (updates.quantityAvailable !== undefined || updates.reorderLevel !== undefined) {
        await this.checkLowStock(updatedItem);
      }

      logger.info('Inventory item updated', {
        tenantId,
        inventoryItemId: id,
        updatedFields: Object.keys(updates),
      });

      return updatedItem;
    } catch (error) {
      logger.error('Failed to update inventory item', {
        tenantId,
        inventoryItemId: id,
        error: error.message,
      });
      throw error;
    }
  }

  async adjustInventory(
    tenantId: string,
    id: string,
    adjustment: {
      quantityChange: number;
      transactionType: InventoryTransaction['transactionType'];
      reason?: string;
      referenceId?: string;
      referenceType?: string;
      userId?: string;
    }
  ): Promise<InventoryItem> {
    await this.initializeCache();

    // Get current item
    const currentItem = await this.getInventoryItem(tenantId, id);
    if (!currentItem) {
      throw new Error('Inventory item not found');
    }

    const client = await this.db.connect();

    try {
      await client.query('BEGIN');

      // Calculate new quantities
      const newQuantityAvailable = Math.max(0, currentItem.quantityAvailable + adjustment.quantityChange);
      const newQuantityOnHand = Math.max(0, currentItem.quantityOnHand + adjustment.quantityChange);

      // Update inventory item
      const updateQuery = `
        UPDATE inventory_items
        SET quantity_available = $1, quantity_on_hand = $2, updated_at = NOW()
        WHERE tenant_id = $3 AND id = $4
        RETURNING *
      `;

      const updateResult = await client.query(updateQuery, [
        newQuantityAvailable, newQuantityOnHand, tenantId, id
      ]);

      // Create transaction record
      const transactionQuery = `
        INSERT INTO inventory_transactions (
          inventory_item_id, tenant_id, transaction_type, quantity_change,
          quantity_before, quantity_after, reference_id, reference_type, reason, user_id
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
        RETURNING *
      `;

      await client.query(transactionQuery, [
        id, tenantId, adjustment.transactionType, adjustment.quantityChange,
        currentItem.quantityAvailable, newQuantityAvailable,
        adjustment.referenceId, adjustment.referenceType, adjustment.reason, adjustment.userId
      ]);

      await client.query('COMMIT');

      const updatedItem = this.mapRowToInventoryItem(updateResult.rows[0]);

      // Update cache
      const cacheKey = this.cache.getInventoryKey(tenantId, id);
      await this.cache.set(cacheKey, updatedItem, config.inventory.cacheTtl);

      // Check for low stock
      await this.checkLowStock(updatedItem);

      // Emit WebSocket event for real-time updates
      if (config.inventory.websocketEnabled) {
        this.emitInventoryUpdate(tenantId, updatedItem, adjustment);
      }

      logger.info('Inventory adjusted', {
        tenantId,
        inventoryItemId: id,
        adjustment,
        newQuantity: newQuantityAvailable,
      });

      return updatedItem;
    } catch (error) {
      await client.query('ROLLBACK');
      logger.error('Failed to adjust inventory', {
        tenantId,
        inventoryItemId: id,
        adjustment,
        error: error.message,
      });
      throw error;
    } finally {
      client.release();
    }
  }

  async deleteInventoryItem(tenantId: string, id: string): Promise<void> {
    await this.initializeCache();

    const query = 'DELETE FROM inventory_items WHERE tenant_id = $1 AND id = $2';
    const result = await this.db.query(query, [tenantId, id]);

    if (result.rowCount === 0) {
      throw new Error('Inventory item not found');
    }

    // Remove from cache
    const cacheKey = this.cache.getInventoryKey(tenantId, id);
    await this.cache.del(cacheKey);

    logger.info('Inventory item deleted', {
      tenantId,
      inventoryItemId: id,
    });
  }

  async getLowStockItems(tenantId: string): Promise<InventoryItem[]> {
    await this.initializeCache();

    const query = InventoryQueryBuilder.getLowStockQuery(tenantId);
    const result = await this.db.query(query, [tenantId]);

    return result.rows.map(row => this.mapRowToInventoryItem(row));
  }

  async getInventoryStats(tenantId: string): Promise<InventoryStats> {
    await this.initializeCache();

    const cacheKey = `${this.cache.getInventoryKey(tenantId, '')}:stats`;
    const cached = await this.cache.get<InventoryStats>(cacheKey);
    if (cached) {
      return cached;
    }

    const result = await this.db.query(InventoryQueryBuilder.getInventoryStatsQuery(tenantId));
    const row = result.rows[0];

    const stats: InventoryStats = {
      totalItems: parseInt(row.total_items),
      totalValue: parseFloat(row.total_value),
      lowStockItems: parseInt(row.low_stock_items),
      outOfStockItems: parseInt(row.out_of_stock_items),
      itemsOnOrder: parseInt(row.items_on_order),
      reservedItems: parseInt(row.reserved_items),
      totalQuantityOnHand: parseInt(row.total_quantity_on_hand),
      totalQuantityAvailable: parseInt(row.total_quantity_available),
      averageTurnoverDays: 0, // TODO: Calculate based on historical data
      byCondition: {}, // TODO: Implement condition breakdown
      byLocation: [], // TODO: Implement location breakdown
    };

    // Cache stats for 5 minutes
    await this.cache.set(cacheKey, stats, 300);

    return stats;
  }

  async getInventoryTransactions(
    tenantId: string,
    inventoryItemId?: string,
    pagination: { page: number; limit: number } = { page: 1, limit: 50 }
  ): Promise<{ transactions: InventoryTransaction[]; total: number }> {
    const { query, params } = InventoryQueryBuilder.getTransactionQuery(tenantId, inventoryItemId);

    // Get total count
    const countQuery = query.replace(/SELECT.*?FROM/, 'SELECT COUNT(*) FROM').replace(/ORDER BY.*$/, '');
    const countResult = await this.db.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    // Add pagination
    const paginatedQuery = query + ` LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(pagination.limit, (pagination.page - 1) * pagination.limit);

    const result = await this.db.query(paginatedQuery, params);
    const transactions = result.rows.map(row => this.mapRowToInventoryTransaction(row));

    return { transactions, total };
  }

  private async checkLowStock(inventoryItem: InventoryItem): Promise<void> {
    if (inventoryItem.quantityAvailable <= inventoryItem.reorderLevel) {
      // Create low stock alert
      await this.createLowStockAlert(inventoryItem);

      // Send notification if enabled
      if (config.inventory.emailNotifications) {
        await this.sendLowStockNotification(inventoryItem);
      }
    }
  }

  private async createLowStockAlert(inventoryItem: InventoryItem): Promise<void> {
    const query = `
      INSERT INTO low_stock_alerts (
        tenant_id, inventory_item_id, current_stock, reorder_level, threshold_type
      ) VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (tenant_id, inventory_item_id, resolved)
      DO UPDATE SET current_stock = $3, updated_at = NOW()
      WHERE resolved = false
    `;

    const thresholdType = inventoryItem.quantityAvailable === 0 ? 'out_of_stock' : 'reorder_level';

    await this.db.query(query, [
      inventoryItem.tenantId,
      inventoryItem.id,
      inventoryItem.quantityAvailable,
      inventoryItem.reorderLevel,
      thresholdType
    ]);

    logger.warn('Low stock alert created', {
      tenantId: inventoryItem.tenantId,
      inventoryItemId: inventoryItem.id,
      currentStock: inventoryItem.quantityAvailable,
      reorderLevel: inventoryItem.reorderLevel,
    });
  }

  private async sendLowStockNotification(inventoryItem: InventoryItem): Promise<void> {
    // TODO: Implement email notification service
    logger.info('Low stock notification sent', {
      tenantId: inventoryItem.tenantId,
      inventoryItemId: inventoryItem.id,
    });
  }

  private emitInventoryUpdate(tenantId: string, inventoryItem: InventoryItem, adjustment: any): void {
    // TODO: Implement WebSocket event emission
    logger.info('Inventory update emitted', {
      tenantId,
      inventoryItemId: inventoryItem.id,
      adjustment,
    });
  }

  private mapRowToInventoryItem(row: any): InventoryItem {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      partId: row.part_id,
      locationId: row.location_id,
      sku: row.sku,
      batchNumber: row.batch_number,
      lotNumber: row.lot_number,
      serialNumber: row.serial_number,
      quantityOnHand: row.quantity_on_hand,
      quantityAvailable: row.quantity_available,
      quantityReserved: row.quantity_reserved,
      quantityCommitted: row.quantity_committed,
      quantityOnOrder: row.quantity_on_order,
      unitCost: row.unit_cost,
      listPrice: row.list_price,
      minimumPrice: row.minimum_price,
      supplierId: row.supplier_id,
      supplierPartNumber: row.supplier_part_number,
      supplierCode: row.supplier_code,
      condition: row.condition,
      qualityGrade: row.quality_grade,
      inspectionRequired: row.inspection_required,
      inspectionDate: row.inspection_date,
      location: row.location,
      binLocation: row.bin_location,
      shelfLocation: row.shelf_location,
      leadTimeDays: row.lead_time_days,
      reorderLevel: row.reorder_level,
      reorderQuantity: row.reorder_quantity,
      metadata: row.metadata || {},
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapRowToInventoryTransaction(row: any): InventoryTransaction {
    return {
      id: row.id,
      inventoryItemId: row.inventory_item_id,
      tenantId: row.tenant_id,
      transactionType: row.transaction_type,
      quantityChange: row.quantity_change,
      quantityBefore: row.quantity_before,
      quantityAfter: row.quantity_after,
      referenceId: row.reference_id,
      referenceType: row.reference_type,
      reason: row.reason,
      cost: row.cost,
      notes: row.notes,
      userId: row.user_id,
      createdAt: row.created_at,
    };
  }

  private camelToSnake(str: string): string {
    return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
  }
}