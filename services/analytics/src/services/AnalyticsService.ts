import { AnalyticsEvent, CreateAnalyticsEventDto, EventFilters, EventAggregationParams, UserJourney, PerformanceMetrics } from '../models/AnalyticsEvent';
import { analyticsLogger, performanceMonitor } from '../config/logger';
import { getConfig } from '../config/config';
import { executeQuery } from '../config/database';
import { AnalyticsEventModel } from '../models/AnalyticsEvent';
import Redis from 'ioredis';
import { Client } from 'elasticsearch';

export class AnalyticsService {
  private redis: Redis;
  private elasticsearch: Client;
  private config: any;

  constructor() {
    this.initializeServices();
  }

  private async initializeServices() {
    this.config = await getConfig();

    // Initialize Redis for caching
    this.redis = new Redis(this.config.redis.url, {
      keyPrefix: this.config.redis.keyPrefix,
      ssl: this.config.redis.sslEnabled,
      password: this.config.redis.password,
    });

    // Initialize Elasticsearch for search analytics
    this.elasticsearch = new Client({
      node: this.config.elasticsearch.node,
      auth: this.config.elasticsearch.auth,
    });

    // Handle Redis connection errors
    this.redis.on('error', (error) => {
      analyticsLogger.trackError(error as Error, { context: 'redis_connection' });
    });

    // Handle Elasticsearch connection errors
    this.elasticsearch.on('error', (error) => {
      analyticsLogger.trackError(error as Error, { context: 'elasticsearch_connection' });
    });
  }

  // Track analytics event
  async trackEvent(eventData: CreateAnalyticsEventDto): Promise<AnalyticsEvent> {
    const timer = performanceMonitor.startTimer('track_analytics_event');

    try {
      // Create event in database
      const event = await AnalyticsEventModel.create(eventData);

      // Index in Elasticsearch for real-time analytics
      await this.indexEventInElasticsearch(event);

      // Update real-time metrics in Redis
      await this.updateRealTimeMetrics(event);

      // Track analytics event
      analyticsLogger.trackEvent(event.event_type, event.event_data, event.user_id, event.tenant_id);

      timer.end({ event_type: event.event_type, user_id: event.user_id });

      return event;
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'trackEvent', eventData });
      throw error;
    }
  }

  // Batch track events
  async trackEventsBatch(events: CreateAnalyticsEventDto[]): Promise<AnalyticsEvent[]> {
    const timer = performanceMonitor.startTimer('track_analytics_events_batch');

    try {
      // Create events in database
      const createdEvents = await AnalyticsEventModel.createBatch(events);

      // Batch index in Elasticsearch
      await this.batchIndexEventsInElasticsearch(createdEvents);

      // Update real-time metrics in Redis
      await this.batchUpdateRealTimeMetrics(createdEvents);

      timer.end({ event_count: events.length });

      return createdEvents;
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'trackEventsBatch', eventCount: events.length });
      throw error;
    }
  }

  // Get analytics events with filters
  async getEvents(filters: EventFilters & {
    limit?: number;
    offset?: number;
    order_by?: string;
    order_direction?: 'ASC' | 'DESC';
  }): Promise<AnalyticsEvent[]> {
    const cacheKey = `analytics:events:${JSON.stringify(filters)}`;

    try {
      // Try to get from cache first
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      // Get from database
      const events = await AnalyticsEventModel.findMany(filters);

      // Cache the result
      await this.redis.setex(cacheKey, this.config.redis.analytics.cacheTTL, JSON.stringify(events));

      return events;
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'getEvents', filters });
      throw error;
    }
  }

  // Get event aggregations
  async getEventAggregations(params: EventAggregationParams): Promise<any[]> {
    const cacheKey = `analytics:aggregations:${JSON.stringify(params)}`;

    try {
      // Try to get from cache first
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      // Get from database
      const aggregations = await AnalyticsEventModel.getAggregations(params);

      // Cache the result
      await this.redis.setex(cacheKey, this.config.redis.analytics.reportCacheTTL, JSON.stringify(aggregations));

      return aggregations;
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'getEventAggregations', params });
      throw error;
    }
  }

  // Get real-time metrics
  async getRealTimeMetrics(): Promise<any> {
    const cacheKey = 'analytics:realtime:metrics';

    try {
      // Try to get from cache first (very short TTL for real-time data)
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      // Get metrics from Redis counters
      const metrics = await this.getRealTimeMetricsFromRedis();

      // Cache with very short TTL
      await this.redis.setex(cacheKey, this.config.redis.analytics.realTimeTTL, JSON.stringify(metrics));

      return metrics;
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'getRealTimeMetrics' });
      throw error;
    }
  }

  // Get user journey analytics
  async getUserJourney(params: {
    user_id: string;
    session_id?: string;
    date_from?: Date;
    date_to?: Date;
  }): Promise<UserJourney[]> {
    try {
      const journeys = await AnalyticsEventModel.getUserJourney(params);

      // Enrich with additional analytics
      for (const journey of journeys) {
        journey.conversion_rate = this.calculateConversionRate(journey.events);
        journey.drop_off_points = this.identifyDropOffPoints(journey.events);
      }

      return journeys;
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'getUserJourney', params });
      throw error;
    }
  }

  // Get funnel analysis
  async getFunnelAnalysis(params: {
    funnel_name: string;
    date_from: Date;
    date_to: Date;
    user_filters?: EventFilters;
  }): Promise<any> {
    const cacheKey = `analytics:funnel:${params.funnel_name}:${params.date_from.toISOString()}:${params.date_to.toISOString()}`;

    try {
      // Try to get from cache first
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      // Get funnel analysis
      const funnelData = await AnalyticsEventModel.getFunnelAnalysis(params);

      // Calculate additional funnel metrics
      const enrichedFunnel = this.enrichFunnelData(funnelData);

      // Cache the result
      await this.redis.setex(cacheKey, this.config.redis.analytics.reportCacheTTL, JSON.stringify(enrichedFunnel));

      return enrichedFunnel;
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'getFunnelAnalysis', params });
      throw error;
    }
  }

  // Get performance metrics
  async getPerformanceMetrics(params: {
    date_from: Date;
    date_to: Date;
    interval?: 'hour' | 'day' | 'week' | 'month';
  }): Promise<PerformanceMetrics[]> {
    const cacheKey = `analytics:performance:${JSON.stringify(params)}`;

    try {
      // Try to get from cache first
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      // Get performance metrics
      const metrics = await AnalyticsEventModel.getPerformanceMetrics(params);

      // Cache the result
      await this.redis.setex(cacheKey, this.config.redis.analytics.reportCacheTTL, JSON.stringify(metrics));

      return metrics;
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'getPerformanceMetrics', params });
      throw error;
    }
  }

  // Search analytics events using Elasticsearch
  async searchEvents(query: {
    q?: string;
    filters?: any;
    sort?: any;
    size?: number;
    from?: number;
  }): Promise<any> {
    try {
      const searchParams: any = {
        index: `${this.config.elasticsearch.index.prefix}_${this.config.elasticsearch.index.events}`,
        body: {
          query: this.buildElasticsearchQuery(query),
          sort: query.sort || [{ timestamp: { order: 'desc' } }],
          size: query.size || 100,
          from: query.from || 0,
        },
      };

      const result = await this.elasticsearch.search(searchParams);

      return {
        total: result.body.hits.total.value,
        hits: result.body.hits.hits.map((hit: any) => ({
          id: hit._id,
          ...hit._source,
        })),
      };
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'searchEvents', query });
      throw error;
    }
  }

  // Private helper methods

  private async indexEventInElasticsearch(event: AnalyticsEvent): Promise<void> {
    try {
      await this.elasticsearch.index({
        index: `${this.config.elasticsearch.index.prefix}_${this.config.elasticsearch.index.events}`,
        id: event.id,
        body: event,
      });
    } catch (error) {
      // Don't throw here - Elasticsearch indexing failures shouldn't break event tracking
      analyticsLogger.trackError(error as Error, { context: 'indexEventInElasticsearch', eventId: event.id });
    }
  }

  private async batchIndexEventsInElasticsearch(events: AnalyticsEvent[]): Promise<void> {
    try {
      const body = events.flatMap(event => [
        { index: { _index: `${this.config.elasticsearch.index.prefix}_${this.config.elasticsearch.index.events}`, _id: event.id } },
        event,
      ]);

      await this.elasticsearch.bulk({ body });
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'batchIndexEventsInElasticsearch', eventCount: events.length });
    }
  }

  private async updateRealTimeMetrics(event: AnalyticsEvent): Promise<void> {
    try {
      const keys = [
        `events:total`,
        `events:${event.event_type}`,
        `events:${event.event_category}`,
        `users:active:${event.user_id}`,
        `tenants:active:${event.tenant_id}`,
      ];

      const pipeline = this.redis.pipeline();
      keys.forEach(key => pipeline.incr(key));
      pipeline.expire(`users:active:${event.user_id}`, 86400); // 24 hours
      pipeline.expire(`tenants:active:${event.tenant_id}`, 86400); // 24 hours

      await pipeline.exec();
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'updateRealTimeMetrics', eventId: event.id });
    }
  }

  private async batchUpdateRealTimeMetrics(events: AnalyticsEvent[]): Promise<void> {
    try {
      const pipeline = this.redis.pipeline();
      const userKeys = new Set<string>();
      const tenantKeys = new Set<string>();

      events.forEach(event => {
        pipeline.incr('events:total');
        pipeline.incr(`events:${event.event_type}`);
        pipeline.incr(`events:${event.event_category}`);

        if (event.user_id) {
          userKeys.add(`users:active:${event.user_id}`);
        }
        if (event.tenant_id) {
          tenantKeys.add(`tenants:active:${event.tenant_id}`);
        }
      });

      // Set expiration for user and tenant keys
      userKeys.forEach(key => {
        pipeline.incr(key);
        pipeline.expire(key, 86400);
      });

      tenantKeys.forEach(key => {
        pipeline.incr(key);
        pipeline.expire(key, 86400);
      });

      await pipeline.exec();
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'batchUpdateRealTimeMetrics', eventCount: events.length });
    }
  }

  private async getRealTimeMetricsFromRedis(): Promise<any> {
    try {
      const pipeline = this.redis.pipeline();

      // Get various counters
      pipeline.get('events:total');
      pipeline.keys('events:*');
      pipeline.keys('users:active:*');
      pipeline.keys('tenants:active:*');

      const results = await pipeline.exec();

      const [totalEvents, eventKeys, userKeys, tenantKeys] = results.map(result => result[1]);

      return {
        total_events: parseInt(totalEvents as string || '0'),
        event_types: eventKeys ? (eventKeys as string[]).length - 1 : 0, // -1 for 'events:total'
        active_users: userKeys ? (userKeys as string[]).length : 0,
        active_tenants: tenantKeys ? (tenantKeys as string[]).length : 0,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'getRealTimeMetricsFromRedis' });
      return {
        total_events: 0,
        event_types: 0,
        active_users: 0,
        active_tenants: 0,
        timestamp: new Date().toISOString(),
      };
    }
  }

  private calculateConversionRate(events: AnalyticsEvent[]): number {
    if (events.length === 0) return 0;

    const conversionEvents = events.filter(e => e.event_type === 'conversion' || e.event_type === 'purchase');
    return (conversionEvents.length / events.length) * 100;
  }

  private identifyDropOffPoints(events: AnalyticsEvent[]): string[] {
    // Simple implementation - in production, use more sophisticated funnel analysis
    const dropOffPoints: string[] = [];

    for (let i = 0; i < events.length - 1; i++) {
      const currentEvent = events[i];
      const nextEvent = events[i + 1];

      // If there's a large time gap, consider it a drop-off
      const timeDiff = new Date(nextEvent.timestamp).getTime() - new Date(currentEvent.timestamp).getTime();
      if (timeDiff > 30 * 60 * 1000) { // 30 minutes
        dropOffPoints.push(currentEvent.event_type);
      }
    }

    return dropOffPoints;
  }

  private enrichFunnelData(funnelData: any[]): any[] {
    return funnelData.map((step, index) => ({
      ...step,
      conversion_rate: index === 0 ? 100 : (step.count / funnelData[0].count) * 100,
      step_conversion_rate: index === 0 ? 100 : (step.count / funnelData[index - 1].count) * 100,
      drop_off_rate: index === 0 ? 0 : ((funnelData[index - 1].count - step.count) / funnelData[index - 1].count) * 100,
    }));
  }

  private buildElasticsearchQuery(query: any): any {
    const must: any[] = [{ match_all: {} }];
    const filter: any[] = [];

    // Add text search
    if (query.q) {
      must.push({
        multi_match: {
          query: query.q,
          fields: ['event_type', 'event_category', 'event_data.*'],
          type: 'best_fields',
        },
      });
    }

    // Add filters
    if (query.filters) {
      Object.entries(query.filters).forEach(([key, value]) => {
        if (Array.isArray(value)) {
          filter.push({ terms: { [key]: value } });
        } else if (typeof value === 'object') {
          // Handle range filters
          if (value.gte !== undefined || value.lte !== undefined) {
            filter.push({ range: { [key]: value } });
          }
        } else {
          filter.push({ term: { [key]: value } });
        }
      });
    }

    return {
      bool: {
        must,
        filter,
      },
    };
  }

  // Cleanup old data
  async cleanupOldData(): Promise<void> {
    try {
      const config = await getConfig();
      const olderThanDays = config.analytics.retention.events;

      // Delete old events from database
      const deletedCount = await AnalyticsEventModel.deleteOldEvents(olderThanDays);

      analyticsLogger.trackBusinessMetric('cleanup_old_events', deletedCount, {
        older_than_days: olderThanDays,
      });

      // Clean up old Elasticsearch documents
      await this.cleanupElasticsearchData(olderThanDays);

      // Clean up Redis keys
      await this.cleanupRedisData(olderThanDays);

    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'cleanupOldData' });
      throw error;
    }
  }

  private async cleanupElasticsearchData(olderThanDays: number): Promise<void> {
    try {
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - olderThanDays);

      await this.elasticsearch.deleteByQuery({
        index: `${this.config.elasticsearch.index.prefix}_${this.config.elasticsearch.index.events}`,
        body: {
          query: {
            range: {
              timestamp: {
                lt: cutoffDate.toISOString(),
              },
            },
          },
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'cleanupElasticsearchData' });
    }
  }

  private async cleanupRedisData(olderThanDays: number): Promise<void> {
    try {
      // Clean up old real-time metrics keys
      const pattern = `${this.config.redis.keyPrefix}*`;
      const keys = await this.redis.keys(pattern);

      if (keys.length > 0) {
        // Only delete keys that are older than the retention period
        // This is a simplified approach - in production, use key expiration or more sophisticated cleanup
        const keysToDelete = keys.filter(key =>
          key.includes('active:') || key.includes('realtime:')
        );

        if (keysToDelete.length > 0) {
          await this.redis.del(...keysToDelete);
        }
      }
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'cleanupRedisData' });
    }
  }

  // Health check
  async healthCheck(): Promise<any> {
    try {
      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: {
          database: await this.checkDatabaseHealth(),
          redis: await this.checkRedisHealth(),
          elasticsearch: await this.checkElasticsearchHealth(),
        },
      };

      // Overall health status
      const allHealthy = Object.values(health.services).every(service => service.status === 'healthy');
      health.status = allHealthy ? 'healthy' : 'degraded';

      return health;
    } catch (error) {
      return {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: error.message,
      };
    }
  }

  private async checkDatabaseHealth(): Promise<any> {
    try {
      const { healthCheck } = await import('../config/database');
      return await healthCheck();
    } catch (error) {
      return { status: 'unhealthy', error: error.message };
    }
  }

  private async checkRedisHealth(): Promise<any> {
    try {
      await this.redis.ping();
      return {
        status: 'healthy',
        connected: true,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message,
        connected: false,
      };
    }
  }

  private async checkElasticsearchHealth(): Promise<any> {
    try {
      const health = await this.elasticsearch.cluster.health();
      return {
        status: health.body.status === 'green' ? 'healthy' : 'degraded',
        cluster_status: health.body.status,
        nodes: health.body.number_of_nodes,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message,
        connected: false,
      };
    }
  }
}

export default AnalyticsService;