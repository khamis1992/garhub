export interface InventoryMetrics {
  period: string;
  total_parts: number;
  active_parts: number;
  total_inventory_value: number;
  total_available_quantity: number;
  total_reserved_quantity: number;
  low_stock_items: number;
  out_of_stock_items: number;
  overstock_items: number;
  inventory_turnover: number;
  days_of_supply: number;
  carrying_cost: number;
  stockout_cost: number;
}

export interface PartInventoryAnalytics {
  part_id: string;
  part_name: string;
  part_number: string;
  category_name: string;
  brand_name: string;
  total_quantity: number;
  available_quantity: number;
  reserved_quantity: number;
  reorder_level: number;
  max_stock_level: number;
  unit_cost: number;
  total_value: number;
  turnover_rate: number;
  days_of_supply: number;
  demand_forecast: number;
  stockout_risk: 'low' | 'medium' | 'high' | 'critical';
  last_restocked: Date;
  supplier_count: number;
  avg_lead_time: number;
}

export interface SupplierPerformance {
  tenant_id: string;
  tenant_name: string;
  total_parts_supplied: number;
  total_inventory_value: number;
  avg_lead_time: number;
  on_time_delivery_rate: number;
  quality_score: number;
  fill_rate: number;
  return_rate: number;
  reliability_score: number;
  cost_competitiveness: number;
  preferred_supplier: boolean;
}

export interface InventoryMovement {
  part_id: string;
  part_name: string;
  movement_type: 'inbound' | 'outbound' | 'transfer' | 'adjustment' | 'return';
  quantity: number;
  unit_cost: number;
  total_cost: number;
  reference_type: 'purchase_order' | 'sales_order' | 'transfer' | 'adjustment' | 'return';
  reference_id: string;
  created_at: Date;
  user_id?: string;
  notes?: string;
}

export interface DemandForecast {
  part_id: string;
  part_name: string;
  forecast_date: Date;
  predicted_demand: number;
  confidence_level: number;
  seasonal_factor: number;
  trend_factor: number;
  demand_drivers: {
    historical_sales: number;
    market_trends: number;
    seasonality: number;
    external_factors: number;
  };
  recommended_action: 'reorder' | 'increase_stock' | 'decrease_stock' | 'maintain';
}

export interface InventoryAlert {
  id: string;
  alert_type: 'low_stock' | 'out_of_stock' | 'overstock' | 'expiry' | 'slow_moving' | 'high_demand';
  severity: 'low' | 'medium' | 'high' | 'critical';
  part_id: string;
  part_name: string;
  part_number: string;
  current_quantity: number;
  threshold_value: number;
  message: string;
  recommendation: string;
  created_at: Date;
  acknowledged: boolean;
  acknowledged_by?: string;
  acknowledged_at?: Date;
}

export interface InventoryOptimization {
  part_id: string;
  part_name: string;
  current_stock_level: number;
  optimal_stock_level: number;
  reorder_point: number;
  economic_order_quantity: number;
  safety_stock: number;
  annual_holding_cost: number;
  annual_ordering_cost: number;
  total_annual_cost: number;
  service_level: number;
  stockout_probability: number;
  potential_savings: number;
}

export interface InventoryAnalyticsParams {
  date_from?: Date;
  date_to?: Date;
  category_id?: number[];
  brand_id?: number[];
  tenant_id?: string[];
  warehouse_id?: string[];
  include_forecasts?: boolean;
  group_by?: 'day' | 'week' | 'month' | 'quarter';
}

export class InventoryAnalyticsModel {
  // Get overall inventory metrics
  static async getInventoryMetrics(params: InventoryAnalyticsParams): Promise<InventoryMetrics[]> {
    const { executeQuery } = await import('../config/database');

    const conditions: string[] = ['1=1'];
    const queryParams: any[] = [];
    let paramIndex = 1;

    // Build WHERE clause
    if (params.category_id?.length) {
      conditions.push(`p.category_id = ANY($${paramIndex})`);
      queryParams.push(params.category_id);
      paramIndex++;
    }

    if (params.brand_id?.length) {
      conditions.push(`p.brand_id = ANY($${paramIndex})`);
      queryParams.push(params.brand_id);
      paramIndex++;
    }

    if (params.tenant_id?.length) {
      conditions.push(`ii.tenant_id = ANY($${paramIndex})`);
      queryParams.push(params.tenant_id);
      paramIndex++;
    }

    if (params.warehouse_id?.length) {
      conditions.push(`ii.warehouse_id = ANY($${paramIndex})`);
      queryParams.push(params.warehouse_id);
      paramIndex++;
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const query = `
      WITH inventory_summary AS (
        SELECT
          COUNT(DISTINCT p.id) as total_parts,
          COUNT(DISTINCT CASE WHEN p.status = 'active' THEN p.id END) as active_parts,
          COALESCE(SUM(ii.quantity_available * ii.unit_cost), 0) as total_inventory_value,
          COALESCE(SUM(ii.quantity_available), 0) as total_available_quantity,
          COALESCE(SUM(ii.quantity_reserved), 0) as total_reserved_quantity,
          COUNT(DISTINCT CASE WHEN ii.quantity_available <= ii.reorder_level THEN p.id END) as low_stock_items,
          COUNT(DISTINCT CASE WHEN ii.quantity_available = 0 THEN p.id END) as out_of_stock_items,
          COUNT(DISTINCT CASE WHEN ii.quantity_available > ii.max_stock_level * 1.5 THEN p.id END) as overstock_items
        FROM parts p
        LEFT JOIN inventory_items ii ON p.id = ii.part_id
        ${whereClause}
      ),
      cost_calculations AS (
        SELECT
          COALESCE(SUM(ii.quantity_available * ii.unit_cost * 0.25), 0) as carrying_cost, -- 25% annual carrying cost
          (SELECT COALESCE(SUM(oi.line_total), 0)
           FROM orders o
           JOIN order_items oi ON o.id = oi.order_id
           WHERE o.created_at >= NOW() - INTERVAL '365 days'
             AND EXISTS (
               SELECT 1 FROM inventory_items ii2
               WHERE ii2.part_id = oi.part_id
               AND ii2.quantity_available = 0
             )
          ) as stockout_cost
        FROM parts p
        LEFT JOIN inventory_items ii ON p.id = ii.part_id
        ${whereClause}
      ),
      turnover_calculations AS (
        SELECT
          COALESCE(AVG(
            CASE
              WHEN cogs.total_cost > 0 AND avg_inventory.avg_value > 0
              THEN (cogs.total_cost * 4) / avg_inventory.avg_value -- Quarterly turnover annualized
              ELSE 0
            END
          ), 0) as inventory_turnover,
          COALESCE(AVG(
            CASE
              WHEN avg_inventory.avg_value > 0
              THEN (avg_inventory.avg_value * 365) / (cogs.total_cost * 4 / 12)
              ELSE 0
            END
          ), 0) as days_of_supply
        FROM (
          SELECT
            SUM(oi.quantity * ii.unit_cost) as total_cost
          FROM orders o
          JOIN order_items oi ON o.id = oi.order_id
          JOIN inventory_items ii ON oi.part_id = ii.part_id
          WHERE o.created_at >= NOW() - INTERVAL '90 days'
          ${params.tenant_id ? `AND ii.tenant_id = ANY($${paramIndex})` : ''}
          ${params.category_id ? `AND EXISTS (SELECT 1 FROM parts p WHERE p.id = oi.part_id AND p.category_id = ANY($${paramIndex + 1}))` : ''}
        ) cogs,
        (
          SELECT AVG(ii.quantity_available * ii.unit_cost) as avg_value
          FROM inventory_items ii
          JOIN parts p ON ii.part_id = p.id
          ${whereClause}
        ) avg_inventory
      )
      SELECT
        to_char(NOW(), 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as period,
        total_parts,
        active_parts,
        total_inventory_value,
        total_available_quantity,
        total_reserved_quantity,
        low_stock_items,
        out_of_stock_items,
        overstock_items,
        inventory_turnover,
        days_of_supply,
        carrying_cost,
        stockout_cost
      FROM inventory_summary, cost_calculations, turnover_calculations
    `;

    const result = await executeQuery<InventoryMetrics>(query, queryParams, {
      operation: 'get_inventory_metrics',
    });

    return result.rows;
  }

  // Get detailed part inventory analytics
  static async getPartInventoryAnalytics(params: InventoryAnalyticsParams): Promise<PartInventoryAnalytics[]> {
    const { executeQuery } = await import('../config/database');

    const conditions: string[] = ['1=1'];
    const queryParams: any[] = [];
    let paramIndex = 1;

    if (params.category_id?.length) {
      conditions.push(`p.category_id = ANY($${paramIndex})`);
      queryParams.push(params.category_id);
      paramIndex++;
    }

    if (params.brand_id?.length) {
      conditions.push(`p.brand_id = ANY($${paramIndex})`);
      queryParams.push(params.brand_id);
      paramIndex++;
    }

    if (params.tenant_id?.length) {
      conditions.push(`ii.tenant_id = ANY($${paramIndex})`);
      queryParams.push(params.tenant_id);
      paramIndex++;
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const query = `
      WITH inventory_data AS (
        SELECT
          p.id as part_id,
          p.name as part_name,
          p.part_number,
          c.name as category_name,
          b.name as brand_name,
          COALESCE(SUM(ii.quantity_available), 0) as total_quantity,
          COALESCE(SUM(ii.quantity_available), 0) - COALESCE(SUM(ii.quantity_reserved), 0) as available_quantity,
          COALESCE(SUM(ii.quantity_reserved), 0) as reserved_quantity,
          AVG(ii.reorder_level) as reorder_level,
          AVG(ii.max_stock_level) as max_stock_level,
          AVG(ii.unit_cost) as unit_cost,
          COALESCE(SUM(ii.quantity_available * ii.unit_cost), 0) as total_value,
          COUNT(DISTINCT ii.tenant_id) as supplier_count,
          AVG(ii.last_restocked) as last_restocked
        FROM parts p
        JOIN parts_categories c ON p.category_id = c.id
        JOIN parts_brands b ON p.brand_id = b.id
        LEFT JOIN inventory_items ii ON p.id = ii.part_id
        ${whereClause}
        GROUP BY p.id, p.name, p.part_number, c.name, b.name
      ),
      sales_data AS (
        SELECT
          oi.part_id,
          SUM(oi.quantity) as total_sold,
          COUNT(DISTINCT o.created_at) as selling_days,
          MIN(o.created_at) as first_sale,
          MAX(o.created_at) as last_sale
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        WHERE o.created_at >= NOW() - INTERVAL '365 days'
        GROUP BY oi.part_id
      ),
      turnover_calculations AS (
        SELECT
          id.part_id,
          CASE
            WHEN sd.total_sold > 0 AND id.total_quantity > 0
            THEN (sd.total_sold * 4) / id.total_quantity -- Annualized turnover
            ELSE 0
          END as turnover_rate,
          CASE
            WHEN id.total_quantity > 0 AND sd.total_sold > 0
            THEN (id.total_quantity * 365) / (sd.total_sold * 4 / 12) -- Days of supply
            ELSE 999
          END as days_of_supply,
          COALESCE(sd.total_sold / NULLIF(sd.selling_days, 0), 0) as daily_demand
        FROM inventory_data id
        LEFT JOIN sales_data sd ON id.part_id = sd.part_id
      ),
      lead_time_data AS (
        SELECT
          ii.part_id,
          AVG(EXTRACT(EPOCH FROM (ii.received_date - ii.ordered_date)) / 86400) as avg_lead_time
        FROM inventory_items ii
        WHERE ii.ordered_date IS NOT NULL AND ii.received_date IS NOT NULL
          AND ii.received_date >= NOW() - INTERVAL '180 days'
        GROUP BY ii.part_id
      ),
      demand_forecasts AS (
        SELECT
          part_id,
          predicted_daily_demand,
          confidence_level
        FROM demand_forecasting df
        WHERE df.forecast_date = CURRENT_DATE
      )
      SELECT
        id.part_id::text,
        id.part_name,
        id.part_number,
        id.category_name,
        id.brand_name,
        id.total_quantity,
        id.available_quantity,
        id.reserved_quantity,
        id.reorder_level,
        id.max_stock_level,
        id.unit_cost,
        id.total_value,
        tc.turnover_rate,
        tc.days_of_supply,
        COALESCE(df.predicted_daily_demand * 30, tc.daily_demand * 30) as demand_forecast,
        CASE
          WHEN id.available_quantity <= 0 THEN 'critical'
          WHEN id.available_quantity <= id.reorder_level THEN 'high'
          WHEN id.available_quantity <= id.reorder_level * 2 THEN 'medium'
          ELSE 'low'
        END as stockout_risk,
        id.last_restocked,
        id.supplier_count,
        COALESCE(ltd.avg_lead_time, 7) as avg_lead_time
      FROM inventory_data id
      JOIN turnover_calculations tc ON id.part_id = tc.part_id
      LEFT JOIN lead_time_data ltd ON id.part_id = ltd.part_id
      LEFT JOIN demand_forecasts df ON id.part_id = df.part_id
      ORDER BY (CASE
        WHEN id.available_quantity <= 0 THEN 1
        WHEN id.available_quantity <= id.reorder_level THEN 2
        WHEN tc.turnover_rate < 2 THEN 3
        ELSE 4
      ), id.total_value DESC
      LIMIT 1000
    `;

    const result = await executeQuery<PartInventoryAnalytics>(query, queryParams, {
      operation: 'get_part_inventory_analytics',
    });

    return result.rows;
  }

  // Get supplier performance analytics
  static async getSupplierPerformance(params: {
    date_from: Date;
    date_to: Date;
    tenant_ids?: string[];
    limit?: number;
  }): Promise<SupplierPerformance[]> {
    const { executeQuery } = await import('../config/database');

    const conditions: string[] = ['1=1'];
    const queryParams: any[] = [params.date_from, params.date_to];
    let paramIndex = 3;

    if (params.tenant_ids?.length) {
      conditions.push(`ii.tenant_id = ANY($${paramIndex})`);
      queryParams.push(params.tenant_ids);
      paramIndex++;
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const query = `
      WITH supplier_inventory AS (
        SELECT
          ii.tenant_id,
          t.tenant_name,
          COUNT(DISTINCT ii.part_id) as total_parts_supplied,
          COALESCE(SUM(ii.quantity_available * ii.unit_cost), 0) as total_inventory_value,
          COUNT(DISTINCT ii.part_id) FILTER (WHERE ii.quantity_available > 0) as in_stock_parts
        FROM inventory_items ii
        JOIN tenants t ON ii.tenant_id = t.id::text
        ${whereClause}
        GROUP BY ii.tenant_id, t.tenant_name
      ),
      delivery_performance AS (
        SELECT
          ii.tenant_id,
          AVG(EXTRACT(EPOCH FROM (ii.received_date - ii.ordered_date)) / 86400) as avg_lead_time,
          COUNT(CASE
            WHEN ii.received_date <= ii.expected_delivery_date
            THEN 1
          END) * 100.0 / COUNT(*) as on_time_delivery_rate,
          COUNT(CASE WHEN ii.received_date IS NOT NULL THEN 1 END) as delivered_orders,
          COUNT(*) as total_orders
        FROM inventory_items ii
        WHERE ii.ordered_date >= $1 AND ii.ordered_date <= $2
        GROUP BY ii.tenant_id
      ),
      quality_metrics AS (
        SELECT
          ii.tenant_id,
          AVG(quality_score) as quality_score,
          COUNT(CASE WHEN quality_score < 3 THEN 1 END) * 100.0 / COUNT(*) as defect_rate
        FROM inventory_quality iq
        JOIN inventory_items ii ON iq.inventory_item_id = ii.id
        WHERE iq.inspection_date >= $1 AND iq.inspection_date <= $2
        GROUP BY ii.tenant_id
      ),
      fill_rate AS (
        SELECT
          ii.tenant_id,
          CASE
            WHEN SUM(ii.quantity_available) > 0
            THEN SUM(ii.quantity_available - ii.quantity_reserved) * 100.0 / SUM(ii.quantity_available)
            ELSE 0
          END as fill_rate
        FROM inventory_items ii
        GROUP BY ii.tenant_id
      ),
      return_metrics AS (
        SELECT
          oi.tenant_id,
          COUNT(DISTINCT ors.order_id) * 100.0 / COUNT(DISTINCT oi.order_id) as return_rate
        FROM order_items oi
        LEFT JOIN order_returns ors ON oi.order_id = ors.order_id
        WHERE oi.created_at >= $1 AND oi.created_at <= $2
        GROUP BY oi.tenant_id
      )
      SELECT
        si.tenant_id::text,
        si.tenant_name,
        si.total_parts_supplied,
        si.total_inventory_value,
        COALESCE(dp.avg_lead_time, 7) as avg_lead_time,
        COALESCE(dp.on_time_delivery_rate, 95) as on_time_delivery_rate,
        COALESCE(qm.quality_score, 4.5) as quality_score,
        COALESCE(fr.fill_rate, 95) as fill_rate,
        COALESCE(rm.return_rate, 2) as return_rate,
        -- Calculate reliability score (weighted average of multiple factors)
        (COALESCE(dp.on_time_delivery_rate, 95) * 0.3 +
         COALESCE(qm.quality_score, 4.5) * 20 * 0.25 + -- Convert 5-point scale to percentage
         COALESCE(fr.fill_rate, 95) * 0.25 +
         (100 - COALESCE(rm.return_rate, 2)) * 0.2) as reliability_score,
        -- Cost competitiveness based on average pricing vs market average
        CASE
          WHEN si.total_inventory_value > 0 AND si.total_parts_supplied > 0
          THEN (SELECT AVG(unit_cost) FROM inventory_items WHERE tenant_id = si.tenant_id) /
               (SELECT AVG(unit_cost) FROM inventory_items)
          ELSE 1.0
        END as cost_competitiveness,
        -- Preferred supplier based on reliability score threshold
        CASE WHEN (COALESCE(dp.on_time_delivery_rate, 95) * 0.3 +
                  COALESCE(qm.quality_score, 4.5) * 20 * 0.25 +
                  COALESCE(fr.fill_rate, 95) * 0.25 +
                  (100 - COALESCE(rm.return_rate, 2)) * 0.2) >= 90
             THEN true ELSE false END as preferred_supplier
      FROM supplier_inventory si
      LEFT JOIN delivery_performance dp ON si.tenant_id = dp.tenant_id
      LEFT JOIN quality_metrics qm ON si.tenant_id = qm.tenant_id
      LEFT JOIN fill_rate fr ON si.tenant_id = fr.tenant_id
      LEFT JOIN return_metrics rm ON si.tenant_id = rm.tenant_id
      ORDER BY si.total_inventory_value DESC, reliability_score DESC
      LIMIT $${paramIndex}
    `;

    queryParams.push(params.limit || 50);

    const result = await executeQuery<SupplierPerformance>(query, queryParams, {
      operation: 'get_supplier_performance',
    });

    return result.rows;
  }

  // Get inventory movements
  static async getInventoryMovements(params: {
    date_from: Date;
    date_to: Date;
    part_id?: string[];
    movement_type?: InventoryMovement['movement_type'][];
    tenant_id?: string[];
    limit?: number;
  }): Promise<InventoryMovement[]> {
    const { executeQuery } = await import('../config/database');

    const conditions: string[] = [
      'im.created_at >= $1',
      'im.created_at <= $2'
    ];
    const queryParams: any[] = [params.date_from, params.date_to];
    let paramIndex = 3;

    if (params.part_id?.length) {
      conditions.push(`im.part_id = ANY($${paramIndex})`);
      queryParams.push(params.part_id);
      paramIndex++;
    }

    if (params.movement_type?.length) {
      conditions.push(`im.movement_type = ANY($${paramIndex})`);
      queryParams.push(params.movement_type);
      paramIndex++;
    }

    if (params.tenant_id?.length) {
      conditions.push(`im.tenant_id = ANY($${paramIndex})`);
      queryParams.push(params.tenant_id);
      paramIndex++;
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const query = `
      SELECT
        im.id,
        im.part_id::text,
        p.name as part_name,
        p.part_number,
        im.movement_type,
        im.quantity,
        im.unit_cost,
        im.total_cost,
        im.reference_type,
        im.reference_id::text,
        im.created_at,
        im.user_id::text,
        im.notes
      FROM inventory_movements im
      JOIN parts p ON im.part_id = p.id
      ${whereClause}
      ORDER BY im.created_at DESC
      LIMIT $${paramIndex}
    `;

    queryParams.push(params.limit || 1000);

    const result = await executeQuery<InventoryMovement>(query, queryParams, {
      operation: 'get_inventory_movements',
    });

    return result.rows;
  }

  // Generate demand forecasts
  static async generateDemandForecasts(params: {
    part_ids?: string[];
    forecast_days?: number;
    confidence_level?: number;
  }): Promise<DemandForecast[]> {
    const { executeQuery } = await import('../config/database');

    const forecastDays = params.forecast_days || 30;
    const confidenceLevel = params.confidence_level || 0.95;

    const partCondition = params.part_ids?.length
      ? `WHERE oi.part_id = ANY($1)`
      : 'WHERE 1=1';
    const partParams = params.part_ids?.length ? [params.part_ids] : [];

    const query = `
      WITH historical_sales AS (
        SELECT
          oi.part_id,
          p.name as part_name,
          DATE_TRUNC('day', o.created_at) as sale_date,
          SUM(oi.quantity) as daily_quantity,
          AVG(oi.unit_price) as avg_price
        FROM order_items oi
        JOIN orders o ON oi.order_id = o.id
        JOIN parts p ON oi.part_id = p.id
        ${partCondition}
          AND o.created_at >= NOW() - INTERVAL '180 days'
        GROUP BY oi.part_id, p.name, DATE_TRUNC('day', o.created_at)
      ),
      seasonal_patterns AS (
        SELECT
          part_id,
          EXTRACT(MONTH FROM sale_date) as month,
          AVG(daily_quantity) as monthly_avg,
          STDDEV(daily_quantity) as monthly_std
        FROM historical_sales
        GROUP BY part_id, EXTRACT(MONTH FROM sale_date)
      ),
      trend_analysis AS (
        SELECT
          part_id,
          CORR(EXTRACT(EPOCH FROM sale_date), daily_quantity) as trend_correlation,
          REGR_SLOPE(daily_quantity, EXTRACT(EPOCH FROM sale_date)) * 86400 as daily_trend
        FROM historical_sales
        GROUP BY part_id
      ),
      base_forecast AS (
        SELECT
          hs.part_id,
          hs.part_name,
          sp.monthly_avg as seasonal_base,
          sp.monthly_std as seasonal_variation,
          ta.daily_trend,
          AVG(hs.daily_quantity) as overall_avg,
          STDDEV(hs.daily_quantity) as overall_std
        FROM historical_sales hs
        JOIN seasonal_patterns sp ON hs.part_id = sp.part_id
          AND EXTRACT(MONTH FROM hs.sale_date) = sp.month
        JOIN trend_analysis ta ON hs.part_id = ta.part_id
        GROUP BY hs.part_id, hs.part_name, sp.monthly_avg, sp.monthly_std, ta.daily_trend
      ),
      forecast_periods AS (
        SELECT
          part_id,
          generate_series(
            CURRENT_DATE + INTERVAL '1 day',
            CURRENT_DATE + INTERVAL '${forecastDays} days',
            INTERVAL '1 day'
          )::date as forecast_date
        FROM base_forecast
      ),
      final_forecasts AS (
        SELECT
          fp.part_id::text,
          bf.part_name,
          fp.forecast_date,
          GREATEST(0, bf.seasonal_base + (bf.daily_trend * EXTRACT(EPOCH FROM (fp.forecast_date - CURRENT_DATE)) / 86400)) as predicted_demand,
          ${confidenceLevel} as confidence_level,
          COALESCE(bf.seasonal_base / NULLIF(bf.overall_avg, 0), 1) as seasonal_factor,
          CASE
            WHEN ABS(bf.daily_trend) > 0.1 THEN bf.daily_trend * 10
            ELSE 1
          END as trend_factor,
          json_build_object(
            'historical_sales', bf.overall_avg,
            'market_trends', 1.0,
            'seasonality', COALESCE(bf.seasonal_base / NULLIF(bf.overall_avg, 0), 1),
            'external_factors', 1.0
          ) as demand_drivers,
          CASE
            WHEN bf.seasonal_base <= bf.overall_avg * 0.5 THEN 'decrease_stock'
            WHEN bf.seasonal_base >= bf.overall_avg * 1.5 THEN 'increase_stock'
            WHEN bf.daily_trend > 0.1 THEN 'increase_stock'
            WHEN bf.daily_trend < -0.1 THEN 'decrease_stock'
            ELSE 'maintain'
          END as recommended_action
        FROM forecast_periods fp
        JOIN base_forecast bf ON fp.part_id = bf.part_id
        LEFT JOIN seasonal_patterns sp ON bf.part_id = sp.part_id
          AND EXTRACT(MONTH FROM fp.forecast_date) = sp.month
      )
      SELECT *
      FROM final_forecasts
      ORDER BY part_id, forecast_date
      LIMIT 10000
    `;

    const result = await executeQuery<DemandForecast>(query, partParams, {
      operation: 'generate_demand_forecasts',
    });

    return result.rows;
  }

  // Get inventory optimization recommendations
  static async getInventoryOptimization(params: {
    part_ids?: string[];
    service_level?: number; // Desired service level (0-1)
    holding_cost_rate?: number; // Annual holding cost rate
    ordering_cost?: number; // Cost per order
  }): Promise<InventoryOptimization[]> {
    const { executeQuery } = await import('../config/database');

    const serviceLevel = params.service_level || 0.95;
    const holdingCostRate = params.holding_cost_rate || 0.25;
    const orderingCost = params.ordering_cost || 50;

    const partCondition = params.part_ids?.length
      ? `AND ii.part_id = ANY($1)`
      : '';
    const partParams = params.part_ids?.length ? [params.part_ids] : [];

    const query = `
      WITH inventory_data AS (
        SELECT
          ii.part_id,
          p.name as part_name,
          SUM(ii.quantity_available) as current_stock_level,
          AVG(ii.unit_cost) as unit_cost,
          AVG(ii.reorder_level) as current_reorder_point,
          AVG(daily_demand) as avg_daily_demand,
          STDDEV(daily_demand) as demand_std_dev,
          COUNT(DISTINCT ii.tenant_id) as supplier_count
        FROM inventory_items ii
        JOIN parts p ON ii.part_id = p.id
        LEFT JOIN (
          SELECT
            oi.part_id,
            AVG(oi.quantity)::numeric as daily_demand,
            STDDEV(oi.quantity)::numeric as demand_std_dev
          FROM order_items oi
          JOIN orders o ON oi.order_id = o.id
          WHERE o.created_at >= NOW() - INTERVAL '90 days'
          GROUP BY oi.part_id
        ) demand_stats ON ii.part_id = demand_stats.part_id
        WHERE ii.quantity_available > 0
          ${partCondition}
        GROUP BY ii.part_id, p.name
      ),
      eoq_calculations AS (
        SELECT
          part_id,
          part_name,
          current_stock_level,
          unit_cost,
          current_reorder_point,
          avg_daily_demand,
          demand_std_dev,
          -- Economic Order Quantity (EOQ)
          SQRT(2 * ${orderingCost} * avg_daily_demand * 365 / (unit_cost * ${holdingCostRate})) as economic_order_quantity,
          -- Safety Stock based on service level
          demand_std_dev * SQRT(AVG_LEAD_TIME) *
          CASE
            WHEN ${serviceLevel} >= 0.99 THEN 2.33
            WHEN ${serviceLevel} >= 0.95 THEN 1.65
            WHEN ${serviceLevel} >= 0.90 THEN 1.28
            ELSE 1.0
          END as safety_stock,
          -- Average lead time (default to 7 days if not available)
          COALESCE(AVG_LEAD_TIME, 7) as avg_lead_time
        FROM inventory_data,
        (
          SELECT AVG(EXTRACT(EPOCH FROM (ii.received_date - ii.ordered_date)) / 86400) as AVG_LEAD_TIME
          FROM inventory_items ii
          WHERE ii.ordered_date IS NOT NULL AND ii.received_date IS NOT NULL
            AND ii.received_date >= NOW() - INTERVAL '180 days'
        ) lead_time_avg
      ),
      optimization_calculations AS (
        SELECT
          part_id::text,
          part_name,
          current_stock_level,
          economic_order_quantity,
          (avg_daily_demand * COALESCE(avg_lead_time, 7)) + safety_stock as reorder_point,
          safety_stock,
          unit_cost * current_stock_level * ${holdingCostRate} as annual_holding_cost,
          (avg_daily_demand * 365 / economic_order_quantity) * ${orderingCost} as annual_ordering_cost,
          unit_cost * current_stock_level * ${holdingCostRate} +
          (avg_daily_demand * 365 / economic_order_quantity) * ${orderingCost} as total_annual_cost,
          ${serviceLevel} as service_level,
          -- Calculate stockout probability
          CASE
            WHEN demand_std_dev > 0
            THEN 1 - NORMAL_CDF((current_stock_level - avg_daily_demand * COALESCE(avg_lead_time, 7)) / (demand_std_dev * SQRT(COALESCE(avg_lead_time, 7))))
            ELSE 0.01
          END as stockout_probability,
          -- Potential savings from optimization
          CASE
            WHEN current_stock_level > economic_order_quantity * 1.5
            THEN (current_stock_level - economic_order_quantity) * unit_cost * ${holdingCostRate}
            ELSE 0
          END as potential_savings
        FROM eoq_calculations
      )
      SELECT *
      FROM optimization_calculations
      ORDER BY potential_savings DESC, total_annual_cost DESC
      LIMIT 1000
    `;

    const result = await executeQuery<InventoryOptimization>(query, partParams, {
      operation: 'get_inventory_optimization',
    });

    return result.rows;
  }
}