import { Request, Response, NextFunction } from 'express';
import { AnalyticsService } from '../services/AnalyticsService';
import { SalesAnalyticsService } from '../services/SalesAnalyticsService';
import { analyticsLogger } from '../config/logger';
import { validateRequest } from '../middleware/validation';
import { CreateAnalyticsEventDto } from '../models/AnalyticsEvent';

export class AnalyticsController {
  private analyticsService: AnalyticsService;
  private salesAnalyticsService: SalesAnalyticsService;

  constructor() {
    this.analyticsService = new AnalyticsService();
    this.salesAnalyticsService = new SalesAnalyticsService();
  }

  // Track analytics event
  trackEvent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const eventData: CreateAnalyticsEventDto = {
        event_type: req.body.event_type,
        event_category: req.body.event_category,
        user_id: req.user?.id,
        tenant_id: req.user?.tenant_id,
        session_id: req.body.session_id,
        ip_address: req.ip,
        user_agent: req.get('User-Agent'),
        event_data: req.body.event_data || {},
      };

      const event = await this.analyticsService.trackEvent(eventData);

      analyticsLogger.trackAPIUsage('/api/v1/analytics/events', 'POST', 200, 0, req.user?.id);

      res.status(201).json({
        success: true,
        data: event,
        meta: {
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, {
        context: 'trackEvent',
        user_id: req.user?.id,
        event_type: req.body.event_type,
      });
      next(error);
    }
  };

  // Track multiple events
  trackEventsBatch = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const events: CreateAnalyticsEventDto[] = req.body.events.map((event: any) => ({
        ...event,
        user_id: req.user?.id,
        tenant_id: req.user?.tenant_id,
        ip_address: req.ip,
        user_agent: req.get('User-Agent'),
      }));

      const createdEvents = await this.analyticsService.trackEventsBatch(events);

      analyticsLogger.trackAPIUsage('/api/v1/analytics/events/batch', 'POST', 200, 0, req.user?.id);

      res.status(201).json({
        success: true,
        data: createdEvents,
        meta: {
          count: createdEvents.length,
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, {
        context: 'trackEventsBatch',
        user_id: req.user?.id,
        event_count: req.body.events?.length,
      });
      next(error);
    }
  };

  // Get analytics events
  getEvents = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const filters = {
        event_type: req.query.event_type ? (req.query.event_type as string).split(',') : undefined,
        event_category: req.query.event_category ? (req.query.event_category as string).split(',') : undefined,
        user_id: req.query.user_id ? (req.query.user_id as string).split(',') : undefined,
        tenant_id: req.query.tenant_id ? (req.query.tenant_id as string).split(',') : undefined,
        session_id: req.query.session_id ? (req.query.session_id as string).split(',') : undefined,
        date_from: req.query.date_from ? new Date(req.query.date_from as string) : undefined,
        date_to: req.query.date_to ? new Date(req.query.date_to as string) : undefined,
        ip_address: req.query.ip_address ? (req.query.ip_address as string).split(',') : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string) : 100,
        offset: req.query.offset ? parseInt(req.query.offset as string) : 0,
        order_by: req.query.order_by as string || 'timestamp',
        order_direction: req.query.order_direction as 'ASC' | 'DESC' || 'DESC',
      };

      const events = await this.analyticsService.getEvents(filters);

      analyticsLogger.trackAPIUsage('/api/v1/analytics/events', 'GET', 200, 0, req.user?.id);

      res.json({
        success: true,
        data: events,
        meta: {
          count: events.length,
          filters,
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, {
        context: 'getEvents',
        user_id: req.user?.id,
        query: req.query,
      });
      next(error);
    }
  };

  // Get event aggregations
  getEventAggregations = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const params = {
        group_by: req.query.group_by as 'hour' | 'day' | 'week' | 'month' | 'quarter' | 'year' || 'day',
        metric: req.query.metric as 'count' | 'unique_users' | 'unique_tenants' | 'avg_duration' || 'count',
        filters: {
          event_type: req.query.event_type ? (req.query.event_type as string).split(',') : undefined,
          event_category: req.query.event_category ? (req.query.event_category as string).split(',') : undefined,
          user_id: req.query.user_id ? (req.query.user_id as string).split(',') : undefined,
          tenant_id: req.query.tenant_id ? (req.query.tenant_id as string).split(',') : undefined,
          date_from: req.query.date_from ? new Date(req.query.date_from as string) : undefined,
          date_to: req.query.date_to ? new Date(req.query.date_to as string) : undefined,
        },
        limit: req.query.limit ? parseInt(req.query.limit as string) : 100,
      };

      const aggregations = await this.analyticsService.getEventAggregations(params);

      analyticsLogger.trackAPIUsage('/api/v1/analytics/aggregations', 'GET', 200, 0, req.user?.id);

      res.json({
        success: true,
        data: aggregations,
        meta: {
          params,
          count: aggregations.length,
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, {
        context: 'getEventAggregations',
        user_id: req.user?.id,
        query: req.query,
      });
      next(error);
    }
  };

  // Get real-time metrics
  getRealTimeMetrics = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const metrics = await this.analyticsService.getRealTimeMetrics();

      analyticsLogger.trackAPIUsage('/api/v1/analytics/realtime', 'GET', 200, 0, req.user?.id);

      res.json({
        success: true,
        data: metrics,
        meta: {
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, {
        context: 'getRealTimeMetrics',
        user_id: req.user?.id,
      });
      next(error);
    }
  };

  // Get user journey
  getUserJourney = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const params = {
        user_id: req.params.user_id,
        session_id: req.query.session_id as string,
        date_from: req.query.date_from ? new Date(req.query.date_from as string) : undefined,
        date_to: req.query.date_to ? new Date(req.query.date_to as string) : undefined,
      };

      const journeys = await this.analyticsService.getUserJourney(params);

      analyticsLogger.trackAPIUsage('/api/v1/analytics/user-journey', 'GET', 200, 0, req.user?.id);

      res.json({
        success: true,
        data: journeys,
        meta: {
          user_id: params.user_id,
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, {
        context: 'getUserJourney',
        user_id: req.user?.id,
        target_user_id: req.params.user_id,
      });
      next(error);
    }
  };

  // Get funnel analysis
  getFunnelAnalysis = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const params = {
        funnel_name: req.params.funnel_name,
        date_from: new Date(req.query.date_from as string),
        date_to: new Date(req.query.date_to as string),
        user_filters: req.query.user_filters ? JSON.parse(req.query.user_filters as string) : undefined,
      };

      const funnelData = await this.analyticsService.getFunnelAnalysis(params);

      analyticsLogger.trackAPIUsage('/api/v1/analytics/funnel', 'GET', 200, 0, req.user?.id);

      res.json({
        success: true,
        data: funnelData,
        meta: {
          funnel_name: params.funnel_name,
          date_range: {
            from: params.date_from.toISOString(),
            to: params.date_to.toISOString(),
          },
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, {
        context: 'getFunnelAnalysis',
        user_id: req.user?.id,
        funnel_name: req.params.funnel_name,
      });
      next(error);
    }
  };

  // Get performance metrics
  getPerformanceMetrics = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const params = {
        date_from: new Date(req.query.date_from as string),
        date_to: new Date(req.query.date_to as string),
        interval: req.query.interval as 'hour' | 'day' | 'week' | 'month' || 'day',
      };

      const metrics = await this.analyticsService.getPerformanceMetrics(params);

      analyticsLogger.trackAPIUsage('/api/v1/analytics/performance', 'GET', 200, 0, req.user?.id);

      res.json({
        success: true,
        data: metrics,
        meta: {
          date_range: {
            from: params.date_from.toISOString(),
            to: params.date_to.toISOString(),
          },
          interval: params.interval,
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, {
        context: 'getPerformanceMetrics',
        user_id: req.user?.id,
      });
      next(error);
    }
  };

  // Search events
  searchEvents = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const searchParams = {
        q: req.query.q as string,
        filters: req.query.filters ? JSON.parse(req.query.filters as string) : undefined,
        sort: req.query.sort ? JSON.parse(req.query.sort as string) : undefined,
        size: req.query.size ? parseInt(req.query.size as string) : 100,
        from: req.query.from ? parseInt(req.query.from as string) : 0,
      };

      const searchResults = await this.analyticsService.searchEvents(searchParams);

      analyticsLogger.trackAPIUsage('/api/v1/analytics/search', 'GET', 200, 0, req.user?.id);

      res.json({
        success: true,
        data: searchResults,
        meta: {
          search_params: searchParams,
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, {
        context: 'searchEvents',
        user_id: req.user?.id,
        query: req.query,
      });
      next(error);
    }
  };

  // Get comprehensive sales analytics
  getSalesAnalytics = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const params = {
        group_by: req.query.group_by as 'day' | 'week' | 'month' | 'quarter' | 'year' || 'day',
        metrics: req.query.metrics ? (req.query.metrics as string).split(',') : ['revenue', 'orders', 'customers'],
        filters: {
          date_from: req.query.date_from ? new Date(req.query.date_from as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          date_to: req.query.date_to ? new Date(req.query.date_to as string) : new Date(),
          tenant_id: req.query.tenant_id ? (req.query.tenant_id as string).split(',') : undefined,
          customer_id: req.query.customer_id ? (req.query.customer_id as string).split(',') : undefined,
          category_id: req.query.category_id ? (req.query.category_id as string).split(',').map(Number) : undefined,
          brand_id: req.query.brand_id ? (req.query.brand_id as string).split(',').map(Number) : undefined,
          region: req.query.region ? (req.query.region as string).split(',') : undefined,
          status: req.query.status ? (req.query.status as string).split(',') : undefined,
          min_order_value: req.query.min_order_value ? parseFloat(req.query.min_order_value as string) : undefined,
          max_order_value: req.query.max_order_value ? parseFloat(req.query.max_order_value as string) : undefined,
        },
        comparison_period: req.query.comparison_period as 'previous_period' | 'previous_year' | 'custom',
        forecast_periods: req.query.forecast_periods ? parseInt(req.query.forecast_periods as string) : undefined,
      };

      const analytics = await this.salesAnalyticsService.getSalesAnalytics(params);

      analyticsLogger.trackAPIUsage('/api/v1/analytics/sales', 'GET', 200, 0, req.user?.id);

      res.json({
        success: true,
        data: analytics,
        meta: {
          params,
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, {
        context: 'getSalesAnalytics',
        user_id: req.user?.id,
        query: req.query,
      });
      next(error);
    }
  };

  // Get executive dashboard metrics
  getExecutiveDashboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const dashboardMetrics = await this.salesAnalyticsService.getExecutiveDashboardMetrics();

      analyticsLogger.trackAPIUsage('/api/v1/analytics/dashboard/executive', 'GET', 200, 0, req.user?.id);

      res.json({
        success: true,
        data: dashboardMetrics,
        meta: {
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, {
        context: 'getExecutiveDashboard',
        user_id: req.user?.id,
      });
      next(error);
    }
  };

  // Get top products
  getTopProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const params = {
        date_from: new Date(req.query.date_from as string),
        date_to: new Date(req.query.date_to as string),
        category_id: req.query.category_id ? parseInt(req.query.category_id as string) : undefined,
        brand_id: req.query.brand_id ? parseInt(req.query.brand_id as string) : undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string) : 10,
        metric: req.query.metric as 'revenue' | 'quantity' | 'orders' || 'revenue',
      };

      const topProducts = await this.salesAnalyticsService.getTopProducts(params);

      analyticsLogger.trackAPIUsage('/api/v1/analytics/products/top', 'GET', 200, 0, req.user?.id);

      res.json({
        success: true,
        data: topProducts,
        meta: {
          params,
          count: topProducts.length,
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, {
        context: 'getTopProducts',
        user_id: req.user?.id,
      });
      next(error);
    }
  };

  // Get customer analytics
  getCustomerAnalytics = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const params = {
        date_from: new Date(req.query.date_from as string),
        date_to: new Date(req.query.date_to as string),
        customer_ids: req.query.customer_ids ? (req.query.customer_ids as string).split(',') : undefined,
        segment: req.query.segment as 'vip' | 'at_risk' | 'new' | 'churned' | undefined,
        limit: req.query.limit ? parseInt(req.query.limit as string) : 20,
      };

      const customers = await this.salesAnalyticsService.getCustomerAnalytics(params);

      analyticsLogger.trackAPIUsage('/api/v1/analytics/customers', 'GET', 200, 0, req.user?.id);

      res.json({
        success: true,
        data: customers,
        meta: {
          params,
          count: customers.length,
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, {
        context: 'getCustomerAnalytics',
        user_id: req.user?.id,
      });
      next(error);
    }
  };

  // Get regional analytics
  getRegionalAnalytics = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const params = {
        date_from: new Date(req.query.date_from as string),
        date_to: new Date(req.query.date_to as string),
        group_by: req.query.group_by as 'country' | 'region' | 'city' || 'country',
        limit: req.query.limit ? parseInt(req.query.limit as string) : 15,
      };

      const regionalData = await this.salesAnalyticsService.getRegionalAnalytics(params);

      analyticsLogger.trackAPIUsage('/api/v1/analytics/regional', 'GET', 200, 0, req.user?.id);

      res.json({
        success: true,
        data: regionalData,
        meta: {
          params,
          count: regionalData.length,
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, {
        context: 'getRegionalAnalytics',
        user_id: req.user?.id,
      });
      next(error);
    }
  };

  // Get sales trends
  getSalesTrends = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const params = {
        date_from: new Date(req.query.date_from as string),
        date_to: new Date(req.query.date_to as string),
        group_by: req.query.group_by as 'day' | 'week' | 'month' || 'day',
      };

      const trends = await this.salesAnalyticsService.getSalesTrends(params);

      analyticsLogger.trackAPIUsage('/api/v1/analytics/trends', 'GET', 200, 0, req.user?.id);

      res.json({
        success: true,
        data: trends,
        meta: {
          params,
          count: trends.length,
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, {
        context: 'getSalesTrends',
        user_id: req.user?.id,
      });
      next(error);
    }
  };

  // Generate sales forecast
  generateSalesForecast = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const params = {
        date_from: new Date(req.query.date_from as string),
        date_to: new Date(req.query.date_to as string),
        forecast_periods: req.query.forecast_periods ? parseInt(req.query.forecast_periods as string) : 12,
        group_by: req.query.group_by as 'day' | 'week' | 'month' || 'month',
      };

      const forecast = await this.salesAnalyticsService.generateSalesForecast(params);

      analyticsLogger.trackAPIUsage('/api/v1/analytics/forecast', 'GET', 200, 0, req.user?.id);

      res.json({
        success: true,
        data: forecast,
        meta: {
          params,
          count: forecast.length,
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, {
        context: 'generateSalesForecast',
        user_id: req.user?.id,
      });
      next(error);
    }
  };

  // Health check endpoint
  healthCheck = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const health = await this.analyticsService.healthCheck();

      res.status(health.status === 'healthy' ? 200 : 503).json({
        success: health.status === 'healthy',
        data: health,
        meta: {
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'healthCheck' });
      next(error);
    }
  };

  // Cleanup old data
  cleanupOldData = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await this.analyticsService.cleanupOldData();

      analyticsLogger.trackAPIUsage('/api/v1/analytics/cleanup', 'POST', 200, 0, req.user?.id);

      res.json({
        success: true,
        message: 'Old data cleanup completed successfully',
        meta: {
          timestamp: new Date().toISOString(),
          request_id: req.headers['x-request-id'],
        },
      });
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'cleanupOldData', user_id: req.user?.id });
      next(error);
    }
  };
}

export default AnalyticsController;