import { Pool } from 'pg';
import { logger } from '../config/logger';
import { getCacheService } from '../config/redis';
import { getDatabasePool } from '../config/database';
import config from '../config/config';
import { PriceTier } from '../models/InventoryItem';

export interface PricingRule {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  ruleType: 'volume_discount' | 'customer_tier' | 'time_based' | 'location_based' | 'promotion';
  priority: number;
  isActive: boolean;
  conditions: {
    customerType?: string;
    customerIds?: string[];
    minimumQuantity?: number;
    maximumQuantity?: number;
    totalAmount?: number;
    locationIds?: string[];
    productCategories?: string[];
    validFrom?: Date;
    validUntil?: Date;
  };
  actions: {
    discountType: 'percentage' | 'fixed_amount' | 'fixed_price';
    discountValue: number;
    applyTo: 'base_price' | 'total_amount';
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface PricingCalculation {
  basePrice: number;
  finalPrice: number;
  totalDiscount: number;
  appliedRules: Array<{
    ruleId: string;
    ruleName: string;
    discountType: string;
    discountValue: number;
    discountAmount: number;
  }>;
  bulkPricingTier?: PriceTier;
}

export interface PriceHistory {
  id: string;
  tenantId: string;
  listingId: string;
  price: number;
  currency: string;
  priceType: 'base' | 'wholesale' | 'dealer' | 'bulk';
  effectiveFrom: Date;
  effectiveUntil?: Date;
  reason?: string;
  userId?: string;
  createdAt: Date;
}

export class PricingService {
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

  async calculatePrice(
    tenantId: string,
    listingId: string,
    quantity: number,
    customerData: {
      customerType?: string;
      customerId?: string;
      locationId?: string;
    } = {}
  ): Promise<PricingCalculation> {
    await this.initializeCache();

    // Get base listing data
    const listingQuery = `
      SELECT
        ml.*,
        p.name as part_name,
        p.part_number,
        p.name_ar as part_name_ar,
        pb.name as brand_name
      FROM marketplace_listings ml
      LEFT JOIN parts p ON ml.part_id = p.id
      LEFT JOIN parts_brands pb ON p.brand_id = pb.id
      WHERE ml.tenant_id = $1 AND ml.id = $2
    `;

    const listingResult = await this.db.query(listingQuery, [tenantId, listingId]);
    if (listingResult.rows.length === 0) {
      throw new Error('Listing not found');
    }

    const listing = listingResult.rows[0];

    // Check for bulk pricing tiers
    const bulkTier = await this.get BulkPricingTier(listingId, quantity);

    // Get applicable pricing rules
    const applicableRules = await this.getApplicablePricingRules(
      tenantId,
      {
        listingId,
        quantity,
        customerType: customerData.customerType,
        customerId: customerData.customerId,
        locationId: customerData.locationId,
        basePrice: parseFloat(listing.base_price),
        productCategory: listing.category_id,
      }
    );

    // Calculate final price
    let currentPrice = parseFloat(listing.base_price);
    const appliedRules: PricingCalculation['appliedRules'] = [];

    // Apply bulk pricing first (highest priority)
    if (bulkTier) {
      const bulkPrice = this.calculateBulkPrice(currentPrice, bulkTier, quantity);
      const bulkDiscount = currentPrice - bulkPrice;

      if (bulkDiscount > 0) {
        appliedRules.push({
          ruleId: bulkTier.id,
          ruleName: `Bulk Discount (${bulkTier.minimumQuantity}+ units)`,
          discountType: bulkTier.discountType,
          discountValue: bulkTier.discountValue,
          discountAmount: bulkDiscount,
        });
        currentPrice = bulkPrice;
      }
    }

    // Apply other pricing rules in priority order
    for (const rule of applicableRules.sort((a, b) => b.priority - a.priority)) {
      const discountAmount = this.calculateRuleDiscount(currentPrice, rule, quantity);

      if (discountAmount > 0) {
        appliedRules.push({
          ruleId: rule.id,
          ruleName: rule.name,
          discountType: rule.actions.discountType,
          discountValue: rule.actions.discountValue,
          discountAmount,
        });
        currentPrice -= discountAmount;
      }
    }

    const totalDiscount = parseFloat(listing.base_price) - currentPrice;

    const calculation: PricingCalculation = {
      basePrice: parseFloat(listing.base_price),
      finalPrice: Math.max(0, currentPrice),
      totalDiscount,
      appliedRules,
      bulkPricingTier: bulkTier || undefined,
    };

    // Cache the calculation
    const cacheKey = `${this.cache.getListingKey(tenantId, listingId)}:price:${quantity}:${JSON.stringify(customerData)}`;
    await this.cache.set(cacheKey, calculation, 300); // 5 minutes

    return calculation;
  }

  async getBulkPricingTier(listingId: string, quantity: number): Promise<PriceTier | null> {
    const query = `
      SELECT *
      FROM bulk_pricing_tiers
      WHERE listing_id = $1
        AND quantity <= $2
        AND (maximum_quantity IS NULL OR quantity > maximum_quantity)
      ORDER BY minimum_quantity DESC
      LIMIT 1
    `;

    const result = await this.db.query(query, [listingId, quantity]);
    if (result.rows.length === 0) {
      return null;
    }

    return this.mapRowToPriceTier(result.rows[0]);
  }

  async createBulkPricingTier(
    tenantId: string,
    listingId: string,
    tierData: Omit<PriceTier, 'id' | 'listingId' | 'createdAt' | 'updatedAt'>
  ): Promise<PriceTier> {
    // Verify listing belongs to tenant
    const listingQuery = 'SELECT id FROM marketplace_listings WHERE tenant_id = $1 AND id = $2';
    const listingResult = await this.db.query(listingQuery, [tenantId, listingId]);

    if (listingResult.rows.length === 0) {
      throw new Error('Listing not found or access denied');
    }

    const query = `
      INSERT INTO bulk_pricing_tiers (
        listing_id, minimum_quantity, maximum_quantity,
        discount_type, discount_value, tier_price
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;

    const values = [
      listingId, tierData.minimumQuantity, tierData.maximumQuantity,
      tierData.discountType, tierData.discountValue, tierData.tierPrice
    ];

    const result = await this.db.query(query, values);
    const tier = this.mapRowToPriceTier(result.rows[0]);

    // Clear pricing cache for this listing
    await this.clearListingPricingCache(tenantId, listingId);

    logger.info('Bulk pricing tier created', {
      tenantId,
      listingId,
      tierId: tier.id,
      minimumQuantity: tierData.minimumQuantity,
    });

    return tier;
  }

  async updateBulkPricingTier(
    tenantId: string,
    tierId: string,
    updates: Partial<Omit<PriceTier, 'id' | 'listingId' | 'createdAt' | 'updatedAt'>>
  ): Promise<PriceTier> {
    // Get current tier with listing verification
    const currentQuery = `
      SELECT bpt.*, ml.tenant_id
      FROM bulk_pricing_tiers bpt
      JOIN marketplace_listings ml ON bpt.listing_id = ml.id
      WHERE bpt.id = $1 AND ml.tenant_id = $2
    `;

    const currentResult = await this.db.query(currentQuery, [tierId, tenantId]);
    if (currentResult.rows.length === 0) {
      throw new Error('Pricing tier not found or access denied');
    }

    // Build dynamic update query
    const updateFields: string[] = [];
    const values: any[] = [tierId];
    let paramIndex = 2;

    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) {
        const columnKey = this.camelToSnake(key);
        updateFields.push(`${columnKey} = $${paramIndex}`);
        values.push(value);
        paramIndex++;
      }
    }

    if (updateFields.length === 0) {
      return this.mapRowToPriceTier(currentResult.rows[0]);
    }

    updateFields.push('updated_at = NOW()');

    const query = `
      UPDATE bulk_pricing_tiers
      SET ${updateFields.join(', ')}
      WHERE id = $1
      RETURNING *
    `;

    const result = await this.db.query(query, values);
    const updatedTier = this.mapRowToPriceTier(result.rows[0]);

    // Clear pricing cache for the listing
    await this.clearListingPricingCache(tenantId, currentResult.rows[0].listing_id);

    logger.info('Bulk pricing tier updated', {
      tenantId,
      tierId,
      updatedFields: Object.keys(updates),
    });

    return updatedTier;
  }

  async deleteBulkPricingTier(tenantId: string, tierId: string): Promise<void> {
    // Get listing_id for cache clearing
    const getListingQuery = `
      SELECT bpt.listing_id
      FROM bulk_pricing_tiers bpt
      JOIN marketplace_listings ml ON bpt.listing_id = ml.id
      WHERE bpt.id = $1 AND ml.tenant_id = $2
    `;

    const getListingResult = await this.db.query(getListingQuery, [tierId, tenantId]);
    if (getListingResult.rows.length === 0) {
      throw new Error('Pricing tier not found or access denied');
    }

    const listingId = getListingResult.rows[0].listing_id;

    // Delete the tier
    const deleteQuery = `
      DELETE FROM bulk_pricing_tiers
      WHERE id = $1
    `;

    const result = await this.db.query(deleteQuery, [tierId]);
    if (result.rowCount === 0) {
      throw new Error('Pricing tier not found');
    }

    // Clear pricing cache for the listing
    await this.clearListingPricingCache(tenantId, listingId);

    logger.info('Bulk pricing tier deleted', {
      tenantId,
      tierId,
      listingId,
    });
  }

  async getListingBulkPricingTiers(
    tenantId: string,
    listingId: string
  ): Promise<PriceTier[]> {
    const query = `
      SELECT bpt.*
      FROM bulk_pricing_tiers bpt
      JOIN marketplace_listings ml ON bpt.listing_id = ml.id
      WHERE ml.tenant_id = $1 AND bpt.listing_id = $2
      ORDER BY bpt.minimum_quantity ASC
    `;

    const result = await this.db.query(query, [tenantId, listingId]);
    return result.rows.map(row => this.mapRowToPriceTier(row));
  }

  async createPricingRule(
    tenantId: string,
    ruleData: Omit<PricingRule, 'id' | 'tenantId' | 'createdAt' | 'updatedAt'>
  ): Promise<PricingRule> {
    const query = `
      INSERT INTO pricing_rules (
        tenant_id, name, description, rule_type, priority, is_active,
        conditions, actions
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `;

    const values = [
      tenantId, ruleData.name, ruleData.description, ruleData.ruleType,
      ruleData.priority, ruleData.isActive,
      JSON.stringify(ruleData.conditions),
      JSON.stringify(ruleData.actions)
    ];

    const result = await this.db.query(query, values);
    return this.mapRowToPricingRule(result.rows[0]);
  }

  async updatePricingRule(
    tenantId: string,
    ruleId: string,
    updates: Partial<Omit<PricingRule, 'id' | 'tenantId' | 'createdAt' | 'updatedAt'>>
  ): Promise<PricingRule> {
    // Build dynamic update query
    const updateFields: string[] = [];
    const values: any[] = [tenantId, ruleId];
    let paramIndex = 3;

    for (const [key, value] of Object.entries(updates)) {
      if (value !== undefined) {
        const columnKey = this.camelToSnake(key);
        updateFields.push(`${columnKey} = $${paramIndex}`);
        values.push(key === 'conditions' || key === 'actions' ? JSON.stringify(value) : value);
        paramIndex++;
      }
    }

    if (updateFields.length === 0) {
      const currentQuery = 'SELECT * FROM pricing_rules WHERE tenant_id = $1 AND id = $2';
      const currentResult = await this.db.query(currentQuery, values);
      return this.mapRowToPricingRule(currentResult.rows[0]);
    }

    updateFields.push('updated_at = NOW()');

    const query = `
      UPDATE pricing_rules
      SET ${updateFields.join(', ')}
      WHERE tenant_id = $1 AND id = $2
      RETURNING *
    `;

    const result = await this.db.query(query, values);
    if (result.rows.length === 0) {
      throw new Error('Pricing rule not found or access denied');
    }

    return this.mapRowToPricingRule(result.rows[0]);
  }

  async deletePricingRule(tenantId: string, ruleId: string): Promise<void> {
    const query = 'DELETE FROM pricing_rules WHERE tenant_id = $1 AND id = $2';
    const result = await this.db.query(query, [tenantId, ruleId]);

    if (result.rowCount === 0) {
      throw new Error('Pricing rule not found or access denied');
    }
  }

  async getPricingRules(
    tenantId: string,
    filters: {
      ruleType?: string;
      isActive?: boolean;
    } = {}
  ): Promise<PricingRule[]> {
    let query = 'SELECT * FROM pricing_rules WHERE tenant_id = $1';
    const params: any[] = [tenantId];
    let paramIndex = 2;

    if (filters.ruleType) {
      query += ` AND rule_type = $${paramIndex}`;
      params.push(filters.ruleType);
      paramIndex++;
    }

    if (filters.isActive !== undefined) {
      query += ` AND is_active = $${paramIndex}`;
      params.push(filters.isActive);
      paramIndex++;
    }

    query += ' ORDER BY priority DESC, created_at DESC';

    const result = await this.db.query(query, params);
    return result.rows.map(row => this.mapRowToPricingRule(row));
  }

  private async getApplicablePricingRules(
    tenantId: string,
    context: {
      listingId: string;
      quantity: number;
      customerType?: string;
      customerId?: string;
      locationId?: string;
      basePrice: number;
      productCategory?: string;
    }
  ): Promise<PricingRule[]> {
    const query = `
      SELECT * FROM pricing_rules
      WHERE tenant_id = $1
        AND is_active = true
        AND (conditions->>'validFrom' IS NULL OR conditions->>'validFrom' <= NOW())
        AND (conditions->>'validUntil' IS NULL OR conditions->>'validUntil' >= NOW())
    `;

    const result = await this.db.query(query, [tenantId]);
    const rules = result.rows.map(row => this.mapRowToPricingRule(row));

    // Filter rules based on conditions
    return rules.filter(rule => {
      const conditions = rule.conditions;

      // Customer type condition
      if (conditions.customerType && conditions.customerType !== context.customerType) {
        return false;
      }

      // Customer ID condition
      if (conditions.customerIds && conditions.customerIds.length > 0) {
        if (!context.customerId || !conditions.customerIds.includes(context.customerId)) {
          return false;
        }
      }

      // Quantity conditions
      if (conditions.minimumQuantity && context.quantity < conditions.minimumQuantity) {
        return false;
      }
      if (conditions.maximumQuantity && context.quantity > conditions.maximumQuantity) {
        return false;
      }

      // Total amount condition
      if (conditions.totalAmount) {
        const totalAmount = context.basePrice * context.quantity;
        if (totalAmount < conditions.totalAmount) {
          return false;
        }
      }

      // Location condition
      if (conditions.locationIds && conditions.locationIds.length > 0) {
        if (!context.locationId || !conditions.locationIds.includes(context.locationId)) {
          return false;
        }
      }

      // Product category condition
      if (conditions.productCategories && conditions.productCategories.length > 0) {
        if (!context.productCategory || !conditions.productCategories.includes(context.productCategory)) {
          return false;
        }
      }

      return true;
    });
  }

  private calculateBulkPrice(basePrice: number, tier: PriceTier, quantity: number): number {
    switch (tier.discountType) {
      case 'fixed_amount':
        return basePrice - tier.discountValue;
      case 'percentage':
        return basePrice * (1 - tier.discountValue / 100);
      case 'fixed_price':
        return tier.tierPrice || basePrice;
      default:
        return basePrice;
    }
  }

  private calculateRuleDiscount(currentPrice: number, rule: PricingRule, quantity: number): number {
    const { discountType, discountValue, applyTo } = rule.actions;

    const baseAmount = applyTo === 'total_amount' ? currentPrice * quantity : currentPrice;

    switch (discountType) {
      case 'percentage':
        return (baseAmount * discountValue) / 100;
      case 'fixed_amount':
        return discountValue;
      case 'fixed_price':
        return Math.max(0, baseAmount - discountValue);
      default:
        return 0;
    }
  }

  private async clearListingPricingCache(tenantId: string, listingId: string): Promise<void> {
    // In a real implementation, you'd use pattern matching to clear all price-related cache keys
    // For now, we'll just note that the cache should be cleared
    logger.info('Clearing pricing cache for listing', { tenantId, listingId });
  }

  private mapRowToPriceTier(row: any): PriceTier {
    return {
      id: row.id,
      listingId: row.listing_id,
      minimumQuantity: row.minimum_quantity,
      maximumQuantity: row.maximum_quantity,
      discountType: row.discount_type,
      discountValue: row.discount_value,
      tierPrice: row.tier_price,
      customerType: row.customer_type,
      customerIds: row.customer_ids,
      validFrom: row.valid_from,
      validUntil: row.valid_until,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private mapRowToPricingRule(row: any): PricingRule {
    return {
      id: row.id,
      tenantId: row.tenant_id,
      name: row.name,
      description: row.description,
      ruleType: row.rule_type,
      priority: row.priority,
      isActive: row.is_active,
      conditions: row.conditions || {},
      actions: row.actions || {},
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  private camelToSnake(str: string): string {
    return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
  }
}