export interface SalesMetrics {
  period: string;
  revenue: number;
  order_count: number;
  avg_order_value: number;
  unique_customers: number;
  repeat_customers: number;
  conversion_rate: number;
  completed_orders: number;
  cancelled_orders: number;
  refunded_amount: number;
}

export interface ProductSalesMetrics {
  part_id: string;
  part_name: string;
  part_number: string;
  category_name: string;
  brand_name: string;
  order_count: number;
  total_quantity_sold: number;
  total_revenue: number;
  avg_selling_price: number;
  min_selling_price: number;
  max_selling_price: number;
  unique_buyers: number;
  return_rate: number;
  avg_rating: number;
  profit_margin?: number;
}

export interface CustomerAnalytics {
  customer_id: string;
  customer_name?: string;
  email?: string;
  total_orders: number;
  total_spent: number;
  avg_order_value: number;
  first_order_date: Date;
  last_order_date: Date;
  days_since_last_order: number;
  order_frequency: number;
  lifetime_value: number;
  repeat_purchase_rate: number;
  preferred_categories: string[];
  acquisition_channel?: string;
}

export interface RegionalSalesMetrics {
  region: string;
  country: string;
  city?: string;
  revenue: number;
  order_count: number;
  avg_order_value: number;
  unique_customers: number;
  market_share: number;
  growth_rate: number;
  top_products: Array<{
    part_name: string;
    revenue: number;
  }>;
}

export interface SalesTrend {
  period: string;
  revenue: number;
  revenue_growth: number;
  order_count: number;
  order_growth: number;
  avg_order_value: number;
  aov_growth: number;
  customer_count: number;
  customer_growth: number;
  forecast_revenue?: number;
  forecast_orders?: number;
}

export interface SalesForecast {
  period: string;
  predicted_revenue: number;
  predicted_orders: number;
  confidence_lower: number;
  confidence_upper: number;
  factors: {
    seasonality: number;
    trend: number;
    market_conditions: number;
  };
}

export interface SalesFilters {
  date_from?: Date;
  date_to?: Date;
  tenant_id?: string[];
  customer_id?: string[];
  category_id?: number[];
  brand_id?: number[];
  region?: string[];
  status?: string[];
  min_order_value?: number;
  max_order_value?: number;
}

export interface SalesAnalyticsParams {
  group_by: 'day' | 'week' | 'month' | 'quarter' | 'year';
  metrics: string[];
  filters?: SalesFilters;
  comparison_period?: 'previous_period' | 'previous_year' | 'custom';
  forecast_periods?: number;
}

export class SalesAnalyticsModel {
  // Get sales metrics over time
  static async getSalesMetrics(params: SalesAnalyticsParams): Promise<SalesMetrics[]> {
    const { executeQuery } = await import('../config/database');

    const filters = params.filters || {};
    const conditions: string[] = ['1=1'];
    const queryParams: any[] = [];
    let paramIndex = 1;

    // Build WHERE clause
    if (filters.date_from) {
      conditions.push(`o.created_at >= $${paramIndex}`);
      queryParams.push(filters.date_from);
      paramIndex++;
    }

    if (filters.date_to) {
      conditions.push(`o.created_at <= $${paramIndex}`);
      queryParams.push(filters.date_to);
      paramIndex++;
    }

    if (filters.tenant_id?.length) {
      conditions.push(`o.tenant_id = ANY($${paramIndex})`);
      queryParams.push(filters.tenant_id);
      paramIndex++;
    }

    if (filters.customer_id?.length) {
      conditions.push(`o.user_id = ANY($${paramIndex})`);
      queryParams.push(filters.customer_id);
      paramIndex++;
    }

    if (filters.status?.length) {
      conditions.push(`o.status = ANY($${paramIndex})`);
      queryParams.push(filters.status);
      paramIndex++;
    }

    if (filters.min_order_value) {
      conditions.push(`o.total_amount >= $${paramIndex}`);
      queryParams.push(filters.min_order_value);
      paramIndex++;
    }

    if (filters.max_order_value) {
      conditions.push(`o.total_amount <= $${paramIndex}`);
      queryParams.push(filters.max_order_value);
      paramIndex++;
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const query = `
      WITH sales_data AS (
        SELECT
          date_trunc($1, o.created_at) as period,
          COUNT(*) as order_count,
          COALESCE(SUM(o.total_amount), 0) as revenue,
          COALESCE(AVG(o.total_amount), 0) as avg_order_value,
          COUNT(DISTINCT o.user_id) as unique_customers,
          COUNT(DISTINCT CASE WHEN o.first_order = false THEN o.user_id END) as repeat_customers,
          COUNT(CASE WHEN o.status = 'delivered' THEN 1 END) as completed_orders,
          COUNT(CASE WHEN o.status = 'cancelled' THEN 1 END) as cancelled_orders,
          COALESCE(SUM(CASE WHEN o.status = 'refunded' THEN o.total_amount END), 0) as refunded_amount,
          COUNT(CASE WHEN o.status = 'delivered' THEN 1 END) * 100.0 / COUNT(*) as conversion_rate
        FROM orders o
        ${whereClause}
        GROUP BY period
      )
      SELECT
        to_char(period, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as period,
        revenue,
        order_count,
        avg_order_value,
        unique_customers,
        repeat_customers,
        conversion_rate,
        completed_orders,
        cancelled_orders,
        refunded_amount
      FROM sales_data
      ORDER BY period DESC
      LIMIT 1000
    `;

    const result = await executeQuery<SalesMetrics>(query, [
      params.group_by,
      ...queryParams,
    ], {
      operation: 'get_sales_metrics',
    });

    return result.rows;
  }

  // Get top performing products
  static async getTopProducts(params: {
    date_from: Date;
    date_to: Date;
    category_id?: number;
    brand_id?: number;
    limit?: number;
    metric: 'revenue' | 'quantity' | 'orders';
  }): Promise<ProductSalesMetrics[]> {
    const { executeQuery } = await import('../config/database');

    const conditions: string[] = [
      'o.created_at >= $1',
      'o.created_at <= $2',
    ];
    const queryParams: any[] = [params.date_from, params.date_to];
    let paramIndex = 3;

    if (params.category_id) {
      conditions.push(`p.category_id = $${paramIndex}`);
      queryParams.push(params.category_id);
      paramIndex++;
    }

    if (params.brand_id) {
      conditions.push(`p.brand_id = $${paramIndex}`);
      queryParams.push(params.brand_id);
      paramIndex++;
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const orderBy = params.metric === 'revenue' ? 'total_revenue DESC' :
                   params.metric === 'quantity' ? 'total_quantity_sold DESC' :
                   'order_count DESC';

    const query = `
      SELECT
        p.id as part_id,
        p.name as part_name,
        p.part_number,
        c.name as category_name,
        b.name as brand_name,
        COUNT(DISTINCT oi.order_id) as order_count,
        SUM(oi.quantity) as total_quantity_sold,
        SUM(oi.line_total) as total_revenue,
        AVG(oi.unit_price) as avg_selling_price,
        MIN(oi.unit_price) as min_selling_price,
        MAX(oi.unit_price) as max_selling_price,
        COUNT(DISTINCT o.user_id) as unique_buyers,
        COUNT(DISTINCT CASE WHEN ors.id IS NOT NULL THEN oi.order_id END) * 100.0 / COUNT(DISTINCT oi.order_id) as return_rate,
        AVG(CASE WHEN o.rating IS NOT NULL THEN o.rating END) as avg_rating,
        CASE WHEN p.cost_price IS NOT NULL THEN
          (SUM(oi.line_total) - SUM(oi.quantity * p.cost_price)) * 100.0 / SUM(oi.line_total)
        ELSE NULL END as profit_margin
      FROM parts p
      JOIN parts_categories c ON p.category_id = c.id
      JOIN parts_brands b ON p.brand_id = b.id
      JOIN order_items oi ON p.id = oi.part_id
      JOIN orders o ON oi.order_id = o.id
      LEFT JOIN order_returns ors ON o.id = ors.order_id AND oi.part_id = ors.part_id
      ${whereClause}
      GROUP BY p.id, p.name, p.part_number, c.name, b.name, p.cost_price
      ORDER BY ${orderBy}
      LIMIT $${paramIndex}
    `;

    queryParams.push(params.limit || 100);

    const result = await executeQuery<ProductSalesMetrics>(query, queryParams, {
      operation: 'get_top_products',
    });

    return result.rows;
  }

  // Get customer analytics
  static async getCustomerAnalytics(params: {
    date_from: Date;
    date_to: Date;
    customer_ids?: string[];
    segment?: 'vip' | 'at_risk' | 'new' | 'churned';
    limit?: number;
  }): Promise<CustomerAnalytics[]> {
    const { executeQuery } = await import('../config/database');

    const conditions: string[] = ['o.created_at >= $1', 'o.created_at <= $2'];
    const queryParams: any[] = [params.date_from, params.date_to];
    let paramIndex = 3;

    if (params.customer_ids?.length) {
      conditions.push(`o.user_id = ANY($${paramIndex})`);
      queryParams.push(params.customer_ids);
      paramIndex++;
    }

    if (params.segment) {
      switch (params.segment) {
        case 'vip':
          conditions.push(`customer_analytics.total_spent >= 10000`);
          break;
        case 'at_risk':
          conditions.push(`customer_analytics.days_since_last_order >= 60 AND customer_analytics.days_since_last_order <= 90`);
          break;
        case 'new':
          conditions.push(`customer_analytics.first_order_date >= $${paramIndex}`);
          queryParams.push(new Date(Date.now() - 30 * 24 * 60 * 60 * 1000));
          paramIndex++;
          break;
        case 'churned':
          conditions.push(`customer_analytics.days_since_last_order > 90`);
          break;
      }
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;

    const query = `
      WITH customer_orders AS (
        SELECT
          o.user_id as customer_id,
          u.first_name || ' ' || u.last_name as customer_name,
          u.email,
          COUNT(*) as total_orders,
          SUM(o.total_amount) as total_spent,
          AVG(o.total_amount) as avg_order_value,
          MIN(o.created_at) as first_order_date,
          MAX(o.created_at) as last_order_date,
          EXTRACT(EPOCH FROM (MAX(o.created_at) - MIN(o.created_at))) / 86400.0 as customer_lifetime_days,
          COUNT(DISTINCT DATE(o.created_at)) as active_days,
          COUNT(CASE WHEN o.first_order = false THEN 1 END) as repeat_orders,
          STRING_AGG(DISTINCT c.name, ', ') as preferred_categories,
          u.created_at as registration_date
        FROM orders o
        JOIN users u ON o.user_id = u.id
        JOIN order_items oi ON o.id = oi.order_id
        JOIN parts p ON oi.part_id = p.id
        JOIN parts_categories c ON p.category_id = c.id
        ${whereClause}
        GROUP BY o.user_id, u.first_name, u.last_name, u.email, u.created_at
      ),
      customer_analytics AS (
        SELECT
          *,
          CASE WHEN customer_lifetime_days > 0 THEN total_orders::float / customer_lifetime_days ELSE 0 END as order_frequency,
          CASE WHEN customer_lifetime_days > 0 THEN total_spent / customer_lifetime_days ELSE 0 END as lifetime_value,
          CASE WHEN total_orders > 1 THEN repeat_orders::float / total_orders ELSE 0 END as repeat_purchase_rate,
          EXTRACT(EPOCH FROM (NOW() - last_order_date)) / 86400.0 as days_since_last_order
        FROM customer_orders
      )
      SELECT
        customer_id::text,
        customer_name,
        email,
        total_orders,
        total_spent,
        avg_order_value,
        first_order_date,
        last_order_date,
        days_since_last_order,
        order_frequency,
        lifetime_value,
        repeat_purchase_rate,
        string_to_array(preferred_categories, ', ') as preferred_categories,
        acquisition_channel
      FROM customer_analytics ca
      LEFT JOIN user_acquisition ua ON ca.customer_id = ua.user_id
      ORDER BY total_spent DESC
      LIMIT $${paramIndex}
    `;

    queryParams.push(params.limit || 100);

    const result = await executeQuery<CustomerAnalytics>(query, queryParams, {
      operation: 'get_customer_analytics',
    });

    return result.rows;
  }

  // Get regional sales analytics
  static async getRegionalAnalytics(params: {
    date_from: Date;
    date_to: Date;
    group_by: 'country' | 'region' | 'city';
    limit?: number;
  }): Promise<RegionalSalesMetrics[]> {
    const { executeQuery } = await import('../config/database');

    const query = `
      WITH regional_sales AS (
        SELECT
          CASE
            WHEN $1 = 'country' THEN a.country
            WHEN $1 = 'region' THEN a.state_province
            WHEN $1 = 'city' THEN a.city
          END as region,
          a.country,
          CASE WHEN $1 = 'city' THEN a.city END as city,
          COUNT(DISTINCT o.id) as order_count,
          COALESCE(SUM(o.total_amount), 0) as revenue,
          COUNT(DISTINCT o.user_id) as unique_customers,
          AVG(o.total_amount) as avg_order_value
        FROM orders o
        JOIN addresses a ON o.billing_address_id = a.id
        WHERE o.created_at >= $2 AND o.created_at <= $3
        GROUP BY region, a.country, city
      ),
      total_market AS (
        SELECT COALESCE(SUM(revenue), 0) as total_revenue
        FROM regional_sales
      ),
      regional_growth AS (
        SELECT
          rs.region,
          rs.country,
          rs.city,
          rs.order_count,
          rs.revenue,
          rs.avg_order_value,
          rs.unique_customers,
          CASE WHEN tm.total_revenue > 0 THEN rs.revenue * 100.0 / tm.total_revenue ELSE 0 END as market_share,
          COALESCE(
            (rs.revenue - LAG(rs.revenue) OVER (PARTITION BY rs.region ORDER BY rs.region)) * 100.0 /
            NULLIF(LAG(rs.revenue) OVER (PARTITION BY rs.region ORDER BY rs.region), 0),
            0
          ) as growth_rate
        FROM regional_sales rs, total_market tm
      ),
      top_products_by_region AS (
        SELECT
          rs.region,
          p.name as product_name,
          SUM(oi.line_total) as product_revenue
        FROM regional_sales rs
        JOIN orders o ON rs.region = (
          CASE
            WHEN $1 = 'country' THEN (SELECT country FROM addresses WHERE id = o.billing_address_id)
            WHEN $1 = 'region' THEN (SELECT state_province FROM addresses WHERE id = o.billing_address_id)
            WHEN $1 = 'city' THEN (SELECT city FROM addresses WHERE id = o.billing_address_id)
          END
        )
        JOIN order_items oi ON o.id = oi.order_id
        JOIN parts p ON oi.part_id = p.id
        WHERE o.created_at >= $2 AND o.created_at <= $3
        GROUP BY rs.region, p.name
        ORDER BY rs.region, product_revenue DESC
      )
      SELECT
        rg.region,
        rg.country,
        rg.city,
        rg.revenue,
        rg.order_count,
        rg.avg_order_value,
        rg.unique_customers,
        rg.market_share,
        rg.growth_rate,
        (
          SELECT json_agg(
            json_build_object(
              'part_name', tp.product_name,
              'revenue', tp.product_revenue
            )
          )
          FROM top_products_by_region tp
          WHERE tp.region = rg.region
          LIMIT 5
        ) as top_products
      FROM regional_growth rg
      ORDER BY rg.revenue DESC
      LIMIT $4
    `;

    const result = await executeQuery<RegionalSalesMetrics>(query, [
      params.group_by,
      params.date_from,
      params.date_to,
      params.limit || 50,
    ], {
      operation: 'get_regional_analytics',
    });

    return result.rows;
  }

  // Get sales trends with forecasting
  static async getSalesTrends(params: {
    date_from: Date;
    date_to: Date;
    group_by: 'day' | 'week' | 'month';
    forecast_periods?: number;
  }): Promise<SalesTrend[]> {
    const { executeQuery } = await import('../config/database');

    const query = `
      WITH sales_data AS (
        SELECT
          date_trunc($1, o.created_at) as period,
          COALESCE(SUM(o.total_amount), 0) as revenue,
          COUNT(*) as order_count,
          COALESCE(AVG(o.total_amount), 0) as avg_order_value,
          COUNT(DISTINCT o.user_id) as customer_count
        FROM orders o
        WHERE o.created_at >= $2 AND o.created_at <= $3
        GROUP BY period
      ),
      lagged_data AS (
        SELECT
          *,
          LAG(revenue) OVER (ORDER BY period) as prev_revenue,
          LAG(order_count) OVER (ORDER BY period) as prev_order_count,
          LAG(avg_order_value) OVER (ORDER BY period) as prev_aov,
          LAG(customer_count) OVER (ORDER BY period) as prev_customers
        FROM sales_data
      ),
      trend_data AS (
        SELECT
          period,
          revenue,
          order_count,
          avg_order_value,
          customer_count,
          CASE WHEN prev_revenue > 0 THEN (revenue - prev_revenue) * 100.0 / prev_revenue ELSE 0 END as revenue_growth,
          CASE WHEN prev_order_count > 0 THEN (order_count - prev_order_count) * 100.0 / prev_order_count ELSE 0 END as order_growth,
          CASE WHEN prev_aov > 0 THEN (avg_order_value - prev_aov) * 100.0 / prev_aov ELSE 0 END as aov_growth,
          CASE WHEN prev_customers > 0 THEN (customer_count - prev_customers) * 100.0 / prev_customers ELSE 0 END as customer_growth
        FROM lagged_data
      )
      SELECT
        to_char(period, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as period,
        revenue,
        revenue_growth,
        order_count,
        order_growth,
        avg_order_value,
        aov_growth,
        customer_count,
        customer_growth
      FROM trend_data
      ORDER BY period DESC
    `;

    const result = await executeQuery<SalesTrend>(query, [
      params.group_by,
      params.date_from,
      params.date_to,
    ], {
      operation: 'get_sales_trends',
    });

    return result.rows;
  }

  // Generate sales forecast
  static async generateForecast(params: {
    date_from: Date;
    date_to: Date;
    forecast_periods: number;
    group_by: 'day' | 'week' | 'month';
  }): Promise<SalesForecast[]> {
    const { executeQuery } = await import('../config/database');

    // Simple linear regression forecast - in production, use more sophisticated models
    const query = `
      WITH historical_data AS (
        SELECT
          date_trunc($1, o.created_at) as period,
          EXTRACT(EPOCH FROM date_trunc($1, o.created_at)) as period_epoch,
          COALESCE(SUM(o.total_amount), 0) as revenue,
          COUNT(*) as order_count
        FROM orders o
        WHERE o.created_at >= $2 AND o.created_at <= $3
        GROUP BY period
        ORDER BY period
      ),
      regression_stats AS (
        SELECT
          AVG(period_epoch) as avg_x,
          AVG(revenue) as avg_y,
          AVG(order_count) as avg_orders,
          COUNT(*) as n,
          SUM((period_epoch - (SELECT AVG(period_epoch) FROM historical_data)) * (revenue - (SELECT AVG(revenue) FROM historical_data))) as xy_sum,
          SUM((period_epoch - (SELECT AVG(period_epoch) FROM historical_data)) * (order_count - (SELECT AVG(order_count) FROM historical_data))) as xo_sum,
          SUM((period_epoch - (SELECT AVG(period_epoch) FROM historical_data))^2) as x2_sum
        FROM historical_data
      ),
      forecast_periods AS (
        SELECT
          generate_series(
            (SELECT MAX(period) FROM historical_data) + INTERVAL '1 ${CASE WHEN $1 = 'day' THEN 'day' WHEN $1 = 'week' THEN 'week' ELSE 'month' END}',
            (SELECT MAX(period) FROM historical_data) + INTERVAL '$4 ${CASE WHEN $1 = 'day' THEN 'day' WHEN $1 = 'week' THEN 'week' ELSE 'month' END}',
            INTERVAL '1 ${CASE WHEN $1 = 'day' THEN 'day' WHEN $1 = 'week' THEN 'week' ELSE 'month' END}'
          ) as period,
          EXTRACT(EPOCH FROM generate_series(
            (SELECT MAX(period) FROM historical_data) + INTERVAL '1 ${CASE WHEN $1 = 'day' THEN 'day' WHEN $1 = 'week' THEN 'week' ELSE 'month' END}',
            (SELECT MAX(period) FROM historical_data) + INTERVAL '$4 ${CASE WHEN $1 = 'day' THEN 'day' WHEN $1 = 'week' THEN 'week' ELSE 'month' END}',
            INTERVAL '1 ${CASE WHEN $1 = 'day' THEN 'day' WHEN $1 = 'week' THEN 'week' ELSE 'month' END}'
          )) as period_epoch
      )
      SELECT
        to_char(fp.period, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as period,
        rs.avg_y + (fp.period_epoch - rs.avg_x) * (rs.xy_sum / rs.x2_sum) as predicted_revenue,
        rs.avg_orders + (fp.period_epoch - rs.avg_x) * (rs.xo_sum / rs.x2_sum) as predicted_orders,
        rs.avg_y + (fp.period_epoch - rs.avg_x) * (rs.xy_sum / rs.x2_sum) * 0.8 as confidence_lower,
        rs.avg_y + (fp.period_epoch - rs.avg_x) * (rs.xy_sum / rs.x2_sum) * 1.2 as confidence_upper,
        json_build_object(
          'seasonality', 1.0,
          'trend', rs.xy_sum / rs.x2_sum,
          'market_conditions', 1.0
        ) as factors
      FROM forecast_periods fp, regression_stats rs
      ORDER BY fp.period
    `;

    const result = await executeQuery<SalesForecast>(query, [
      params.group_by,
      params.date_from,
      params.date_to,
      params.forecast_periods,
    ], {
      operation: 'generate_sales_forecast',
    });

    return result.rows;
  }
}