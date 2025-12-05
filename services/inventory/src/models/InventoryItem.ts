import { v4 as uuidv4 } from 'uuid';
import { PartCondition } from '@garhub/shared';

export interface InventoryItem {
  id: string;
  tenantId: string;
  partId: string;
  locationId?: string;

  // Identification
  sku: string;
  batchNumber?: string;
  lotNumber?: string;
  serialNumber?: string;

  // Stock quantities
  quantityOnHand: number;
  quantityAvailable: number;
  quantityReserved: number;
  quantityCommitted: number;
  quantityOnOrder: number;

  // Cost and pricing
  unitCost?: number;
  listPrice?: number;
  minimumPrice?: number;

  // Supplier information
  supplierId?: string;
  supplierPartNumber?: string;
  supplierCode?: string;

  // Quality and condition
  condition: PartCondition;
  qualityGrade?: string;
  inspectionRequired: boolean;
  inspectionDate?: Date;

  // Location and tracking
  location?: string;
  binLocation?: string;
  shelfLocation?: string;

  // Lead time and reorder
  leadTimeDays: number;
  reorderLevel: number;
  reorderQuantity: number;

  // Metadata
  metadata: Record<string, any>;
  notes?: string;

  // Timestamps
  createdAt: Date;
  updatedAt: Date;
}

export interface InventoryTransaction {
  id: string;
  inventoryItemId: string;
  tenantId: string;

  // Transaction details
  transactionType: 'purchase' | 'sale' | 'adjustment' | 'transfer' | 'return' | 'damage' | 'expired';
  quantityChange: number;
  quantityBefore: number;
  quantityAfter: number;

  // Reference information
  referenceId?: string; // Order ID, Purchase Order ID, etc.
  referenceType?: string;

  // Transaction metadata
  reason?: string;
  cost?: number;
  notes?: string;

  // User who performed the transaction
  userId?: string;

  // Timestamps
  createdAt: Date;
}

export interface PriceTier {
  id: string;
  listingId: string;

  // Tier definition
  minimumQuantity: number;
  maximumQuantity?: number;

  // Discount configuration
  discountType: 'fixed_amount' | 'percentage' | 'fixed_price';
  discountValue: number;

  // Calculated tier price
  tierPrice?: number;

  // Customer eligibility
  customerType?: string;
  customerIds?: string[];

  // Time-based pricing
  validFrom?: Date;
  validUntil?: Date;

  // Timestamps
  createdAt: Date;
  updatedAt: Date;
}

export interface LowStockAlert {
  id: string;
  tenantId: string;
  inventoryItemId: string;

  // Alert details
  currentStock: number;
  reorderLevel: number;
  thresholdType: 'reorder_level' | 'out_of_stock' | 'critical_low';

  // Notification status
  notificationSent: boolean;
  notificationSentAt?: Date;
  acknowledged: boolean;
  acknowledgedAt?: Date;
  acknowledgedBy?: string;

  // Resolution
  resolved: boolean;
  resolvedAt?: Date;
  resolutionNotes?: string;

  // Timestamps
  createdAt: Date;
  updatedAt: Date;
}

export interface InventoryStats {
  totalItems: number;
  totalValue: number;
  lowStockItems: number;
  outOfStockItems: number;
  itemsOnOrder: number;
  reservedItems: number;
  totalQuantityOnHand: number;
  totalQuantityAvailable: number;
  averageTurnoverDays: number;

  // Breakdown by condition
  byCondition: Record<PartCondition, {
    count: number;
    value: number;
    quantity: number;
  }>;

  // Breakdown by location
  byLocation: Array<{
    location: string;
    count: number;
    value: number;
    quantity: number;
  }>;
}

// Database query helpers
export class InventoryQueryBuilder {
  static getBaseQuery(tenantId: string): string {
    return `
      SELECT
        ii.*,
        p.name as part_name,
        p.part_number,
        p.name_ar as part_name_ar,
        pb.name as brand_name,
        pb.name_ar as brand_name_ar,
        pc.name as category_name,
        pc.name_ar as category_name_ar
      FROM inventory_items ii
      LEFT JOIN parts p ON ii.part_id = p.id
      LEFT JOIN parts_brands pb ON p.brand_id = pb.id
      LEFT JOIN parts_categories pc ON p.category_id = pc.id
      WHERE ii.tenant_id = $1
    `;
  }

  static getLowStockQuery(tenantId: string): string {
    return `
      SELECT
        ii.*,
        p.name as part_name,
        p.part_number,
        pb.name as brand_name,
        pc.name as category_name,
        (ii.quantity_available - ii.reorder_level) as stock_deficit
      FROM inventory_items ii
      LEFT JOIN parts p ON ii.part_id = p.id
      LEFT JOIN parts_brands pb ON p.brand_id = pb.id
      LEFT JOIN parts_categories pc ON p.category_id = pc.id
      WHERE ii.tenant_id = $1
        AND ii.quantity_available <= ii.reorder_level
      ORDER BY (ii.quantity_available - ii.reorder_level) ASC
    `;
  }

  static getInventoryStatsQuery(tenantId: string): string {
    return `
      SELECT
        COUNT(*) as total_items,
        COALESCE(SUM(ii.quantity_available * ii.unit_cost), 0) as total_value,
        COUNT(CASE WHEN ii.quantity_available <= ii.reorder_level THEN 1 END) as low_stock_items,
        COUNT(CASE WHEN ii.quantity_available = 0 THEN 1 END) as out_of_stock_items,
        COALESCE(SUM(ii.quantity_on_order), 0) as items_on_order,
        COALESCE(SUM(ii.quantity_reserved), 0) as reserved_items,
        COALESCE(SUM(ii.quantity_on_hand), 0) as total_quantity_on_hand,
        COALESCE(SUM(ii.quantity_available), 0) as total_quantity_available
      FROM inventory_items ii
      WHERE ii.tenant_id = $1
    `;
  }

  static getTransactionQuery(tenantId: string, inventoryItemId?: string): string {
    let query = `
      SELECT
        it.*,
        p.name as part_name,
        p.part_number,
        ii.sku
      FROM inventory_transactions it
      LEFT JOIN inventory_items ii ON it.inventory_item_id = ii.id
      LEFT JOIN parts p ON ii.part_id = p.id
      WHERE it.tenant_id = $1
    `;

    const params: any[] = [tenantId];
    let paramIndex = 2;

    if (inventoryItemId) {
      query += ` AND it.inventory_item_id = $${paramIndex}`;
      params.push(inventoryItemId);
      paramIndex++;
    }

    query += ` ORDER BY it.created_at DESC`;

    return { query, params };
  }
}

// Validation helpers
export const inventoryValidation = {
  sku: (sku: string): boolean => /^[A-Z0-9-_]{3,50}$/.test(sku),
  quantity: (quantity: number): boolean => quantity >= 0 && Number.isInteger(quantity),
  price: (price: number): boolean => price >= 0,
  leadTimeDays: (days: number): boolean => days >= 0 && Number.isInteger(days),
  reorderLevel: (level: number): boolean => level >= 0 && Number.isInteger(level),
  reorderQuantity: (quantity: number): boolean => quantity > 0 && Number.isInteger(quantity),
};