export interface AnalyticsEvent {
  id: string;
  event_type: string;
  event_category: 'user_action' | 'api_call' | 'business_metric' | 'system_event' | 'error';
  user_id?: string;
  tenant_id?: string;
  session_id?: string;
  ip_address?: string;
  user_agent?: string;
  event_data: Record<string, any>;
  timestamp: Date;
  created_at: Date;
}

export interface CreateAnalyticsEventDto {
  event_type: string;
  event_category: AnalyticsEvent['event_category'];
  user_id?: string;
  tenant_id?: string;
  session_id?: string;
  ip_address?: string;
  user_agent?: string;
  event_data: Record<string, any>;
}

export interface EventAggregation {
  period: Date;
  event_type: string;
  event_category: string;
  count: number;
  unique_users?: number;
  unique_tenants?: number;
  avg_duration?: number;
  metadata?: Record<string, any>;
}

export interface TimeSeriesData {
  period: string;
  value: number;
  label?: string;
  metadata?: Record<string, any>;
}

export interface FunnelStep {
  step_name: string;
  step_order: number;
  count: number;
  conversion_rate?: number;
  avg_time_to_complete?: number;
}

export interface UserJourney {
  user_id: string;
  session_id: string;
  events: AnalyticsEvent[];
  duration: number;
  converted: boolean;
  conversion_step?: string;
}

export interface PerformanceMetrics {
  period: string;
  total_requests: number;
  successful_requests: number;
  error_requests: number;
  avg_response_time: number;
  p95_response_time: number;
  p99_response_time: number;
  unique_users: number;
  throughput: number;
}

export interface EventFilters {
  event_type?: string[];
  event_category?: AnalyticsEvent['event_category'][];
  user_id?: string[];
  tenant_id?: string[];
  session_id?: string[];
  date_from?: Date;
  date_to?: Date;
  ip_address?: string[];
}

export interface EventAggregationParams {
  group_by: ('hour' | 'day' | 'week' | 'month' | 'quarter' | 'year');
  metric: 'count' | 'unique_users' | 'unique_tenants' | 'avg_duration';
  filters?: EventFilters;
  limit?: number;
}

export class AnalyticsEventModel {
  // Create analytics event
  static async create(data: CreateAnalyticsEventDto): Promise<AnalyticsEvent> {
    const { executeQuery } = await import('../config/database');

    const query = `
      INSERT INTO analytics_events (
        id, event_type, event_category, user_id, tenant_id, session_id,
        ip_address, user_agent, event_data, timestamp
      ) VALUES (
        gen_random_uuid(),
        $1, $2, $3, $4, $5, $6, $7, $8, NOW()
      )
      RETURNING *
    `;

    const result = await executeQuery<AnalyticsEvent>(query, [
      data.event_type,
      data.event_category,
      data.user_id,
      data.tenant_id,
      data.session_id,
      data.ip_address,
      data.user_agent,
      JSON.stringify(data.event_data)
    ], {
      operation: 'create_analytics_event',
      userId: data.user_id,
      tenantId: data.tenant_id,
    });

    return result.rows[0];
  }

  // Batch create events
  static async createBatch(events: CreateAnalyticsEventDto[]): Promise<AnalyticsEvent[]> {
    const { executeTransaction } = await import('../config/database');

    const queries = events.map(event => ({
      query: `
        INSERT INTO analytics_events (
          id, event_type, event_category, user_id, tenant_id, session_id,
          ip_address, user_agent, event_data, timestamp
        ) VALUES (
          gen_random_uuid(),
          $1, $2, $3, $4, $5, $6, $7, $8, NOW()
        )
        RETURNING *
      `,
      params: [
        event.event_type,
        event.event_category,
        event.user_id,
        event.tenant_id,
        event.session_id,
        event.ip_address,
        event.user_agent,
        JSON.stringify(event.event_data)
      ],
    }));

    return await executeTransaction<AnalyticsEvent>(queries, {
      operation: 'create_analytics_events_batch',
    });
  }

  // Get events with filters
  static async findMany(filters: EventFilters & {
    limit?: number;
    offset?: number;
    order_by?: string;
    order_direction?: 'ASC' | 'DESC';
  }): Promise<AnalyticsEvent[]> {
    const { executeQuery } = await import('../config/database');

    const conditions: string[] = [];
    const params: any[] = [];
    let paramIndex = 1;

    // Build WHERE clause
    if (filters.event_type?.length) {
      conditions.push(`event_type = ANY($${paramIndex})`);
      params.push(filters.event_type);
      paramIndex++;
    }

    if (filters.event_category?.length) {
      conditions.push(`event_category = ANY($${paramIndex})`);
      params.push(filters.event_category);
      paramIndex++;
    }

    if (filters.user_id?.length) {
      conditions.push(`user_id = ANY($${paramIndex})`);
      params.push(filters.user_id);
      paramIndex++;
    }

    if (filters.tenant_id?.length) {
      conditions.push(`tenant_id = ANY($${paramIndex})`);
      params.push(filters.tenant_id);
      paramIndex++;
    }

    if (filters.session_id?.length) {
      conditions.push(`session_id = ANY($${paramIndex})`);
      params.push(filters.session_id);
      paramIndex++;
    }

    if (filters.date_from) {
      conditions.push(`timestamp >= $${paramIndex}`);
      params.push(filters.date_from);
      paramIndex++;
    }

    if (filters.date_to) {
      conditions.push(`timestamp <= $${paramIndex}`);
      params.push(filters.date_to);
      paramIndex++;
    }

    if (filters.ip_address?.length) {
      conditions.push(`ip_address = ANY($${paramIndex})`);
      params.push(filters.ip_address);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const orderBy = filters.order_by || 'timestamp';
    const orderDir = filters.order_direction || 'DESC';
    const limit = filters.limit || 100;
    const offset = filters.offset || 0;

    const query = `
      SELECT * FROM analytics_events
      ${whereClause}
      ORDER BY ${orderBy} ${orderDir}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    params.push(limit, offset);

    const result = await executeQuery<AnalyticsEvent>(query, params, {
      operation: 'find_analytics_events',
    });

    return result.rows;
  }

  // Get event aggregations
  static async getAggregations(params: EventAggregationParams): Promise<EventAggregation[]> {
    const { executeQuery, analyticsQueries } = await import('../config/database');

    const filters = params.filters || {};
    const conditions: string[] = [];
    const queryParams = [params.group_by];
    let paramIndex = 2;

    // Build WHERE clause
    if (filters.event_type?.length) {
      conditions.push(`event_type = ANY($${paramIndex})`);
      queryParams.push(filters.event_type);
      paramIndex++;
    }

    if (filters.event_category?.length) {
      conditions.push(`event_category = ANY($${paramIndex})`);
      queryParams.push(filters.event_category);
      paramIndex++;
    }

    if (filters.user_id?.length) {
      conditions.push(`user_id = ANY($${paramIndex})`);
      queryParams.push(filters.user_id);
      paramIndex++;
    }

    if (filters.tenant_id?.length) {
      conditions.push(`tenant_id = ANY($${paramIndex})`);
      queryParams.push(filters.tenant_id);
      paramIndex++;
    }

    if (filters.date_from) {
      conditions.push(`timestamp >= $${paramIndex}`);
      queryParams.push(filters.date_from);
      paramIndex++;
    }

    if (filters.date_to) {
      conditions.push(`timestamp <= $${paramIndex}`);
      queryParams.push(filters.date_to);
      paramIndex++;
    }

    const whereClause = conditions.length > 0 ? `AND ${conditions.join(' AND ')}` : '';

    // Build SELECT clause based on metric
    let selectClause = '';
    switch (params.metric) {
      case 'count':
        selectClause = 'COUNT(*) as count';
        break;
      case 'unique_users':
        selectClause = 'COUNT(DISTINCT user_id) as unique_users';
        break;
      case 'unique_tenants':
        selectClause = 'COUNT(DISTINCT tenant_id) as unique_tenants';
        break;
      case 'avg_duration':
        selectClause = 'AVG((event_data->>\'duration_ms\')::numeric) as avg_duration';
        break;
    }

    const query = `
      SELECT
        date_trunc($1, timestamp) as period,
        event_type,
        event_category,
        ${selectClause}
      FROM analytics_events
      WHERE timestamp >= COALESCE($${paramIndex}, NOW() - INTERVAL '30 days')
        AND timestamp <= COALESCE($${paramIndex + 1}, NOW())
        ${whereClause}
      GROUP BY period, event_type, event_category
      ORDER BY period DESC
      LIMIT $${paramIndex + 2}
    `;

    queryParams.push(
      filters.date_from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      filters.date_to || new Date(),
      params.limit || 100
    );

    const result = await executeQuery<EventAggregation>(query, queryParams, {
      operation: 'get_analytics_aggregations',
    });

    return result.rows;
  }

  // Get funnel analysis
  static async getFunnelAnalysis(params: {
    funnel_name: string;
    date_from: Date;
    date_to: Date;
    user_filters?: EventFilters;
  }): Promise<FunnelStep[]> {
    const { executeQuery } = await import('../config/database');

    const query = `
      WITH funnel_events AS (
        SELECT
          e.*,
          ROW_NUMBER() OVER (PARTITION BY e.user_id, e.session_id ORDER BY e.timestamp) as step_order
        FROM analytics_events e
        JOIN funnel_definitions fd ON e.event_type = fd.event_name
        WHERE fd.funnel_name = $1
          AND e.timestamp >= $2
          AND e.timestamp <= $3
          AND ($4::text[] IS NULL OR e.user_id = ANY($4))
      ),
      funnel_steps AS (
        SELECT
          fd.step_name,
          fd.step_order,
          COUNT(DISTINCT fe.user_id) as count,
          COUNT(DISTINCT fe.user_id) * 100.0 / LAG(COUNT(DISTINCT fe.user_id)) OVER (ORDER BY fd.step_order) as conversion_rate
        FROM funnel_definitions fd
        LEFT JOIN funnel_events fe ON fd.event_name = fe.event_type AND fd.step_order = fe.step_order
        WHERE fd.funnel_name = $1
        GROUP BY fd.step_name, fd.step_order
        ORDER BY fd.step_order
      )
      SELECT * FROM funnel_steps
    `;

    const result = await executeQuery<FunnelStep>(query, [
      params.funnel_name,
      params.date_from,
      params.date_to,
      params.user_filters?.user_id || null,
    ], {
      operation: 'get_funnel_analysis',
    });

    return result.rows;
  }

  // Get user journey
  static async getUserJourney(params: {
    user_id: string;
    session_id?: string;
    date_from?: Date;
    date_to?: Date;
  }): Promise<UserJourney[]> {
    const { executeQuery } = await import('../config/database');

    const conditions: string[] = ['user_id = $1'];
    const queryParams = [params.user_id];
    let paramIndex = 2;

    if (params.session_id) {
      conditions.push(`session_id = $${paramIndex}`);
      queryParams.push(params.session_id);
      paramIndex++;
    }

    if (params.date_from) {
      conditions.push(`timestamp >= $${paramIndex}`);
      queryParams.push(params.date_from);
      paramIndex++;
    }

    if (params.date_to) {
      conditions.push(`timestamp <= $${paramIndex}`);
      queryParams.push(params.date_to);
      paramIndex++;
    }

    const whereClause = conditions.join(' AND ');

    const query = `
      WITH session_events AS (
        SELECT
          session_id,
          MIN(timestamp) as session_start,
          MAX(timestamp) as session_end,
          COUNT(*) as event_count,
          array_agg(
            json_build_object(
              'id', id,
              'event_type', event_type,
              'event_category', event_category,
              'timestamp', timestamp,
              'event_data', event_data
            ) ORDER BY timestamp
          ) as events,
          EXTRACT(EPOCH FROM (MAX(timestamp) - MIN(timestamp)))::bigint as duration,
          EXISTS(
            SELECT 1 FROM analytics_events e2
            WHERE e2.session_id = analytics_events.session_id
              AND e2.event_type = 'conversion'
          ) as converted
        FROM analytics_events
        WHERE ${whereClause}
        GROUP BY session_id
      )
      SELECT
        $1 as user_id,
        session_id,
        events,
        duration,
        converted,
        (SELECT event_type FROM unnest(events) WHERE event_data->>'conversion_step' IS NOT NULL LIMIT 1) as conversion_step
      FROM session_events
      ORDER BY session_start DESC
    `;

    const result = await executeQuery<UserJourney>(query, queryParams, {
      operation: 'get_user_journey',
      userId: params.user_id,
    });

    return result.rows;
  }

  // Get performance metrics
  static async getPerformanceMetrics(params: {
    date_from: Date;
    date_to: Date;
    interval?: 'hour' | 'day' | 'week' | 'month';
  }): Promise<PerformanceMetrics[]> {
    const { executeQuery, analyticsQueries } = await import('../config/database');

    const query = analyticsQueries.performanceMetrics({
      timeframe: 'custom',
      granularity: params.interval || 'day',
      filters: `created_at >= $1 AND created_at <= $2`,
    });

    const result = await executeQuery<PerformanceMetrics>(query, [
      params.date_from,
      params.date_to,
    ], {
      operation: 'get_performance_metrics',
    });

    return result.rows;
  }

  // Delete old events (cleanup)
  static async deleteOldEvents(olderThanDays: number): Promise<number> {
    const { executeQuery } = await import('../config/database');

    const query = `
      DELETE FROM analytics_events
      WHERE timestamp < NOW() - INTERVAL '${olderThanDays} days'
      RETURNING id
    `;

    const result = await executeQuery<{ id: string }>(query, [], {
      operation: 'cleanup_analytics_events',
    });

    return result.rowCount || 0;
  }
}