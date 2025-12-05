import { Pool, PoolClient, QueryResult } from 'pg';
import { getConfig } from './config';
import { logger, analyticsLogger } from './logger';

let pool: Pool;
let isInitialized = false;

// Initialize database connection pool
async function initializeDatabase(): Promise<Pool> {
  if (isInitialized) {
    return pool;
  }

  try {
    const config = await getConfig();

    pool = new Pool({
      connectionString: config.database.url,
      ssl: config.database.sslEnabled ? {
        rejectUnauthorized: false,
      } : false,
      max: config.database.maxConnections,
      min: config.database.pool.min,
      idleTimeoutMillis: config.database.pool.idleTimeoutMillis,
      connectionTimeoutMillis: config.database.connectionTimeout,
    });

    // Test connection
    const client = await pool.connect();
    await client.query('SELECT NOW()');
    client.release();

    isInitialized = true;
    logger.info('Analytics database connection initialized successfully', {
      maxConnections: config.database.maxConnections,
      sslEnabled: config.database.sslEnabled,
    });

    return pool;
  } catch (error) {
    logger.error('Failed to initialize analytics database connection', {
      error: error.message,
      stack: error.stack,
    });
    throw error;
  }
}

// Get database pool
export async function getDatabase(): Promise<Pool> {
  if (!isInitialized) {
    return await initializeDatabase();
  }
  return pool;
}

// Execute query with performance monitoring
export async function executeQuery<T = any>(
  query: string,
  params?: any[],
  options?: {
    operation?: string;
    userId?: string;
    tenantId?: string;
  }
): Promise<QueryResult<T>> {
  const timer = analyticsLogger.trackPerformance(options?.operation || 'database_query');

  try {
    const db = await getDatabase();
    const result = await db.query<T>(query, params);

    timer.end({
      rowCount: result.rowCount,
      queryType: query.trim().split(' ')[0]?.toUpperCase(),
      userId: options?.userId,
      tenantId: options?.tenantId,
    });

    return result;
  } catch (error) {
    logger.error('Database query failed', {
      error: error.message,
      query: query.substring(0, 200) + (query.length > 200 ? '...' : ''),
      params: params?.slice(0, 5), // Limit logged parameters
      operation: options?.operation,
      userId: options?.userId,
      tenantId: options?.tenantId,
    });
    throw error;
  }
}

// Execute transaction
export async function executeTransaction<T>(
  queries: Array<{ query: string; params?: any[] }>,
  options?: {
    operation?: string;
    userId?: string;
    tenantId?: string;
  }
): Promise<T[]> {
  const timer = analyticsLogger.trackPerformance(options?.operation || 'database_transaction');
  const db = await getDatabase();
  const client = await db.connect();

  try {
    await client.query('BEGIN');

    const results: T[] = [];
    for (const { query, params } of queries) {
      const result = await client.query<T>(query, params);
      results.push(result.rows[0]);
    }

    await client.query('COMMIT');

    timer.end({
      queryCount: queries.length,
      operation: options?.operation,
      userId: options?.userId,
      tenantId: options?.tenantId,
    });

    return results;
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('Database transaction failed', {
      error: error.message,
      queryCount: queries.length,
      operation: options?.operation,
      userId: options?.userId,
      tenantId: options?.tenantId,
    });
    throw error;
  } finally {
    client.release();
  }
}

// Analytics-specific query builders
export const analyticsQueries = {
  // Time-based aggregation query
  timeSeriesAggregation: (params: {
    table: string;
    dateColumn: string;
    valueColumn?: string;
    groupBy?: string[];
    filters?: string;
    startDate: Date;
    endDate: Date;
    interval: 'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year';
  }) => {
    const { table, dateColumn, valueColumn, groupBy = [], filters, startDate, endDate, interval } = params;

    const groupColumns = groupBy.length > 0 ? `, ${groupBy.join(', ')}` : '';
    const valueSelect = valueColumn ? `, ${valueColumn}` : '';
    const valueAggregate = valueColumn ? `, SUM(${valueColumn}) as total, AVG(${valueColumn}) as average` : ', COUNT(*) as count';
    const whereClause = filters ? `AND ${filters}` : '';

    return `
      SELECT
        date_trunc('${interval}', ${dateColumn}) as period${groupColumns}${valueSelect}
        ${valueAggregate}
      FROM ${table}
      WHERE ${dateColumn} >= $1
        AND ${dateColumn} <= $2
        ${whereClause}
      GROUP BY period${groupColumns}
      ORDER BY period DESC
      LIMIT 1000
    `;
  },

  // Performance metrics query
  performanceMetrics: (params: {
    timeframe: string;
    granularity: string;
    filters?: string;
  }) => {
    const { timeframe, granularity, filters } = params;
    const whereClause = filters ? `WHERE ${filters}` : '';

    return `
      SELECT
        date_trunc('${granularity}', created_at) as period,
        COUNT(DISTINCT user_id) as unique_users,
        COUNT(DISTINCT tenant_id) as active_tenants,
        COUNT(*) as total_events,
        AVG(CASE WHEN event_type = 'api_call' THEN duration_ms END) as avg_response_time,
        MAX(CASE WHEN event_type = 'api_call' THEN duration_ms END) as max_response_time,
        COUNT(CASE WHEN event_type = 'error' THEN 1 END) as error_count
      FROM analytics_events
      ${whereClause}
      GROUP BY period
      ORDER BY period DESC
      LIMIT 100
    `;
  },

  // Sales analytics query
  salesAnalytics: (params: {
    startDate: Date;
    endDate: Date;
    groupBy?: string;
    tenantId?: string;
  }) => {
    const { startDate, endDate, groupBy = 'day', tenantId } = params;
    const tenantFilter = tenantId ? 'AND o.tenant_id = $3' : '';

    return `
      SELECT
        date_trunc('${groupBy}', o.created_at) as period,
        COUNT(*) as order_count,
        SUM(o.total_amount) as revenue,
        AVG(o.total_amount) as avg_order_value,
        COUNT(DISTINCT o.user_id) as unique_customers,
        SUM(CASE WHEN o.status = 'delivered' THEN 1 ELSE 0 END) as completed_orders
      FROM orders o
      WHERE o.created_at >= $1
        AND o.created_at <= $2
        ${tenantFilter}
      GROUP BY period
      ORDER BY period DESC
      LIMIT 100
    `;
  },

  // Dealer performance query
  dealerPerformance: (params: {
    startDate: Date;
    endDate: Date;
    limit?: number;
  }) => {
    const { startDate, endDate, limit = 50 } = params;

    return `
      SELECT
        t.id as tenant_id,
        t.tenant_name,
        COUNT(DISTINCT o.id) as order_count,
        SUM(o.total_amount) as total_revenue,
        AVG(o.total_amount) as avg_order_value,
        COUNT(DISTINCT CASE WHEN o.status = 'delivered' THEN o.id END) as completed_orders,
        AVG(CASE WHEN o.rating IS NOT NULL THEN o.rating END) as avg_rating,
        COUNT(DISTINCT ml.id) as active_listings
      FROM tenants t
      LEFT JOIN orders o ON t.id = o.tenant_id
        AND o.created_at >= $1
        AND o.created_at <= $2
      LEFT JOIN marketplace_listings ml ON t.id = ml.tenant_id AND ml.status = 'active'
      GROUP BY t.id, t.tenant_name
      ORDER BY total_revenue DESC
      LIMIT $3
    `;
  },

  // Product performance query
  productPerformance: (params: {
    startDate: Date;
    endDate: Date;
    categoryId?: number;
    brandId?: number;
    limit?: number;
  }) => {
    const { startDate, endDate, categoryId, brandId, limit = 100 } = params;
    let whereClause = 'o.created_at >= $1 AND o.created_at <= $2';

    if (categoryId) whereClause += ` AND p.category_id = $${categoryId ? '3' : '1'}`;
    if (brandId) whereClause += ` AND p.brand_id = $${brandId && !categoryId ? '3' : '4'}`;

    return `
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
        COUNT(DISTINCT o.user_id) as unique_buyers
      FROM parts p
      JOIN parts_categories c ON p.category_id = c.id
      JOIN parts_brands b ON p.brand_id = b.id
      JOIN order_items oi ON p.id = oi.part_id
      JOIN orders o ON oi.order_id = o.id
      WHERE ${whereClause}
      GROUP BY p.id, p.name, p.part_number, c.name, b.name
      ORDER BY total_revenue DESC
      LIMIT $${categoryId && brandId ? '5' : (categoryId || brandId) ? '4' : '3'}
    `;
  },

  // Inventory analytics query
  inventoryAnalytics: (params: {
    tenantId?: number;
    categoryId?: number;
    lowStockThreshold?: number;
  }) => {
    const { tenantId, categoryId, lowStockThreshold = 10 } = params;
    let whereClause = 'p.status = \'active\'';

    if (tenantId) whereClause += ` AND ml.tenant_id = $1`;
    if (categoryId) whereClause += ` AND p.category_id = $${tenantId ? '2' : '1'}`;

    return `
      SELECT
        p.id as part_id,
        p.name as part_name,
        p.part_number,
        c.name as category_name,
        b.name as brand_name,
        COALESCE(SUM(ii.quantity_available), 0) as total_available,
        COALESCE(SUM(ii.quantity_reserved), 0) as total_reserved,
        COALESCE(SUM(ii.quantity_available - ii.quantity_reserved), 0) as total_available_for_sale,
        COUNT(DISTINCT ii.tenant_id) as supplier_count,
        AVG(CASE WHEN ii.quantity_available > 0 THEN ii.unit_price END) as avg_price
      FROM parts p
      JOIN parts_categories c ON p.category_id = c.id
      JOIN parts_brands b ON p.brand_id = b.id
      LEFT JOIN inventory_items ii ON p.id = ii.part_id
      LEFT JOIN marketplace_listings ml ON p.id = ml.part_id AND ml.status = 'active'
      WHERE ${whereClause}
      GROUP BY p.id, p.name, p.part_number, c.name, b.name
      HAVING COALESCE(SUM(ii.quantity_available), 0) < ${lowStockThreshold}
      ORDER BY total_available ASC
      LIMIT 100
    `;
  },
};

// Database health check
export async function healthCheck(): Promise<any> {
  try {
    const db = await getDatabase();
    const result = await db.query({
      text: 'SELECT version() as version, NOW() as timestamp',
      name: 'health-check',
    });

    // Check connection pool stats
    const totalCount = db.totalCount;
    const idleCount = db.idleCount;
    const waitingCount = db.waitingCount;

    return {
      status: 'healthy',
      timestamp: result.rows[0].timestamp,
      version: result.rows[0].version,
      pool: {
        totalCount,
        idleCount,
        waitingCount,
      },
    };
  } catch (error) {
    logger.error('Database health check failed', { error: error.message });
    return {
      status: 'unhealthy',
      error: error.message,
      timestamp: new Date().toISOString(),
    };
  }
}

// Close database connections
export async function closeDatabase(): Promise<void> {
  if (pool) {
    await pool.end();
    isInitialized = false;
    logger.info('Analytics database connections closed');
  }
}

export default {
  getDatabase,
  executeQuery,
  executeTransaction,
  analyticsQueries,
  healthCheck,
  closeDatabase,
};