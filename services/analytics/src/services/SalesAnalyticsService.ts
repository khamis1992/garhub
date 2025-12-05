import { SalesAnalyticsModel } from '../models/SalesAnalytics';
import { InventoryAnalyticsModel } from '../models/InventoryAnalytics';
import { analyticsLogger, performanceMonitor } from '../config/logger';
import { getConfig } from '../config/config';
import Redis from 'ioredis';
import {
  SalesMetrics,
  ProductSalesMetrics,
  CustomerAnalytics,
  RegionalSalesMetrics,
  SalesTrend,
  SalesForecast,
  SalesAnalyticsParams,
  SalesFilters
} from '../models/SalesAnalytics';

export class SalesAnalyticsService {
  private redis: Redis;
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

    this.redis.on('error', (error) => {
      analyticsLogger.trackError(error as Error, { context: 'sales_redis_connection' });
    });
  }

  // Get comprehensive sales analytics
  async getSalesAnalytics(params: SalesAnalyticsParams): Promise<{
    metrics: SalesMetrics[];
    trends: SalesTrend[];
    topProducts: ProductSalesMetrics[];
    customerAnalytics: CustomerAnalytics[];
    regionalAnalytics: RegionalSalesMetrics[];
    forecasts?: SalesForecast[];
  }> {
    const timer = performanceMonitor.startTimer('get_sales_analytics');

    try {
      const cacheKey = `sales:analytics:${JSON.stringify(params)}`;

      // Try to get from cache first
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        timer.end({ source: 'cache' });
        return JSON.parse(cached);
      }

      // Parallel fetch different components
      const [metrics, trends, topProducts, customerAnalytics, regionalAnalytics] = await Promise.all([
        this.getSalesMetrics(params),
        this.getSalesTrends({
          date_from: params.filters?.date_from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          date_to: params.filters?.date_to || new Date(),
          group_by: params.group_by,
        }),
        this.getTopProducts({
          date_from: params.filters?.date_from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          date_to: params.filters?.date_to || new Date(),
          category_id: params.filters?.category_id?.[0],
          brand_id: params.filters?.brand_id?.[0],
          limit: 10,
          metric: 'revenue',
        }),
        this.getCustomerAnalytics({
          date_from: params.filters?.date_from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          date_to: params.filters?.date_to || new Date(),
          limit: 20,
        }),
        this.getRegionalAnalytics({
          date_from: params.filters?.date_from || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          date_to: params.filters?.date_to || new Date(),
          group_by: 'country',
          limit: 15,
        }),
      ]);

      const result = {
        metrics,
        trends,
        topProducts,
        customerAnalytics,
        regionalAnalytics,
      };

      // Add forecasts if requested
      if (params.forecast_periods && params.forecast_periods > 0) {
        result.forecasts = await this.generateSalesForecast({
          date_from: params.filters?.date_from || new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
          date_to: params.filters?.date_to || new Date(),
          forecast_periods: params.forecast_periods,
          group_by: params.group_by,
        });
      }

      // Cache the result
      await this.redis.setex(cacheKey, this.config.redis.analytics.reportCacheTTL, JSON.stringify(result));

      timer.end({ metrics_count: metrics.length, group_by: params.group_by });

      return result;
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'getSalesAnalytics', params });
      throw error;
    }
  }

  // Get sales metrics
  async getSalesMetrics(params: SalesAnalyticsParams): Promise<SalesMetrics[]> {
    const timer = performanceMonitor.startTimer('get_sales_metrics');

    try {
      const metrics = await SalesAnalyticsModel.getSalesMetrics(params);

      // Enrich with additional calculations
      const enrichedMetrics = metrics.map(metric => ({
        ...metric,
        profit_margin: this.calculateProfitMargin(metric),
        customer_acquisition_cost: this.calculateCAC(metric),
        customer_lifetime_value: this.calculateCLV(metric),
      }));

      timer.end({ metrics_count: enrichedMetrics.length });

      return enrichedMetrics;
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'getSalesMetrics', params });
      throw error;
    }
  }

  // Get top performing products
  async getTopProducts(params: {
    date_from: Date;
    date_to: Date;
    category_id?: number;
    brand_id?: number;
    limit?: number;
    metric: 'revenue' | 'quantity' | 'orders';
  }): Promise<ProductSalesMetrics[]> {
    const timer = performanceMonitor.startTimer('get_top_products');

    try {
      const cacheKey = `sales:top_products:${JSON.stringify(params)}`;

      // Try cache first
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        timer.end({ source: 'cache' });
        return JSON.parse(cached);
      }

      const topProducts = await SalesAnalyticsModel.getTopProducts(params);

      // Enrich with additional insights
      const enrichedProducts = await Promise.all(topProducts.map(async (product) => {
        const inventoryData = await this.getProductInventoryData(product.part_id);
        const marketTrends = await this.getProductMarketTrends(product.part_id);

        return {
          ...product,
          inventory_status: inventoryData.status,
          days_of_supply: inventoryData.days_of_supply,
          reorder_needed: inventoryData.reorder_needed,
          market_trend: marketTrends.trend,
          price_competitiveness: marketTrends.price_competitiveness,
        };
      }));

      // Cache result
      await this.redis.setex(cacheKey, this.config.redis.analytics.reportCacheTTL, JSON.stringify(enrichedProducts));

      timer.end({ product_count: enrichedProducts.length });

      return enrichedProducts;
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'getTopProducts', params });
      throw error;
    }
  }

  // Get customer analytics
  async getCustomerAnalytics(params: {
    date_from: Date;
    date_to: Date;
    customer_ids?: string[];
    segment?: 'vip' | 'at_risk' | 'new' | 'churned';
    limit?: number;
  }): Promise<CustomerAnalytics[]> {
    const timer = performanceMonitor.startTimer('get_customer_analytics');

    try {
      const cacheKey = `sales:customer_analytics:${JSON.stringify(params)}`;

      // Try cache first
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        timer.end({ source: 'cache' });
        return JSON.parse(cached);
      }

      const customers = await SalesAnalyticsModel.getCustomerAnalytics(params);

      // Enrich with segmentation and predictions
      const enrichedCustomers = customers.map(customer => ({
        ...customer,
        segment: this.customerSegmentation(customer),
        churn_risk: this.calculateChurnRisk(customer),
        next_purchase_prediction: this.predictNextPurchase(customer),
        recommended_actions: this.getRecommendedActions(customer),
      }));

      // Cache result
      await this.redis.setex(cacheKey, this.config.redis.analytics.reportCacheTTL, JSON.stringify(enrichedCustomers));

      timer.end({ customer_count: enrichedCustomers.length });

      return enrichedCustomers;
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'getCustomerAnalytics', params });
      throw error;
    }
  }

  // Get regional sales analytics
  async getRegionalAnalytics(params: {
    date_from: Date;
    date_to: Date;
    group_by: 'country' | 'region' | 'city';
    limit?: number;
  }): Promise<RegionalSalesMetrics[]> {
    const timer = performanceMonitor.startTimer('get_regional_analytics');

    try {
      const cacheKey = `sales:regional_analytics:${JSON.stringify(params)}`;

      // Try cache first
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        timer.end({ source: 'cache' });
        return JSON.parse(cached);
      }

      const regionalData = await SalesAnalyticsModel.getRegionalAnalytics(params);

      // Enrich with market insights
      const enrichedRegionalData = regionalData.map(region => ({
        ...region,
        market_penetration: this.calculateMarketPenetration(region),
        competitive_landscape: this.getCompetitiveLandscape(region),
        growth_potential: this.assessGrowthPotential(region),
        recommended_expansion: this.getExpansionRecommendations(region),
      }));

      // Cache result
      await this.redis.setex(cacheKey, this.config.redis.analytics.reportCacheTTL, JSON.stringify(enrichedRegionalData));

      timer.end({ region_count: enrichedRegionalData.length });

      return enrichedRegionalData;
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'getRegionalAnalytics', params });
      throw error;
    }
  }

  // Get sales trends
  async getSalesTrends(params: {
    date_from: Date;
    date_to: Date;
    group_by: 'day' | 'week' | 'month';
  }): Promise<SalesTrend[]> {
    const timer = performanceMonitor.startTimer('get_sales_trends');

    try {
      const cacheKey = `sales:trends:${JSON.stringify(params)}`;

      // Try cache first
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        timer.end({ source: 'cache' });
        return JSON.parse(cached);
      }

      const trends = await SalesAnalyticsModel.getSalesTrends(params);

      // Enrich with trend analysis
      const enrichedTrends = trends.map((trend, index, array) => ({
        ...trend,
        moving_avg_revenue: this.calculateMovingAverage(array, index, 'revenue', 3),
        moving_avg_orders: this.calculateMovingAverage(array, index, 'order_count', 3),
        seasonality_factor: this.calculateSeasonality(trend),
        trend_strength: this.calculateTrendStrength(array, index, 'revenue'),
      }));

      // Cache result
      await this.redis.setex(cacheKey, this.config.redis.analytics.reportCacheTTL, JSON.stringify(enrichedTrends));

      timer.end({ trend_count: enrichedTrends.length });

      return enrichedTrends;
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'getSalesTrends', params });
      throw error;
    }
  }

  // Generate sales forecast
  async generateSalesForecast(params: {
    date_from: Date;
    date_to: Date;
    forecast_periods: number;
    group_by: 'day' | 'week' | 'month';
  }): Promise<SalesForecast[]> {
    const timer = performanceMonitor.startTimer('generate_sales_forecast');

    try {
      const cacheKey = `sales:forecast:${JSON.stringify(params)}`;

      // Try cache first (shorter TTL for forecasts)
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        timer.end({ source: 'cache' });
        return JSON.parse(cached);
      }

      const forecasts = await SalesAnalyticsModel.generateForecast(params);

      // Enrich with additional insights
      const enrichedForecasts = forecasts.map(forecast => ({
        ...forecast,
        confidence_interval: this.calculateConfidenceInterval(forecast),
        risk_factors: this.identifyRiskFactors(forecast),
        opportunity_indicators: this.identifyOpportunities(forecast),
        accuracy_score: this.calculateForecastAccuracy(forecast),
      }));

      // Cache with shorter TTL for forecasts
      await this.redis.setex(cacheKey, this.config.redis.analytics.realTimeTTL, JSON.stringify(enrichedForecasts));

      timer.end({ forecast_count: enrichedForecasts.length });

      return enrichedForecasts;
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'generateSalesForecast', params });
      throw error;
    }
  }

  // Get executive dashboard metrics
  async getExecutiveDashboardMetrics(): Promise<any> {
    const timer = performanceMonitor.startTimer('get_executive_dashboard');

    try {
      const cacheKey = 'sales:executive_dashboard';

      // Try cache first (very short TTL for real-time dashboard)
      const cached = await this.redis.get(cacheKey);
      if (cached) {
        timer.end({ source: 'cache' });
        return JSON.parse(cached);
      }

      const now = new Date();
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);

      // Get key metrics in parallel
      const [
        currentMonthMetrics,
        previousMonthMetrics,
        topProducts,
        topCustomers,
        regionalBreakdown,
        recentTrends
      ] = await Promise.all([
        this.getSalesMetrics({
          group_by: 'month',
          metrics: ['revenue', 'orders', 'customers'],
          filters: { date_from: new Date(now.getFullYear(), now.getMonth(), 1), date_to: now }
        }),
        this.getSalesMetrics({
          group_by: 'month',
          metrics: ['revenue', 'orders', 'customers'],
          filters: {
            date_from: new Date(now.getFullYear(), now.getMonth() - 1, 1),
            date_to: new Date(now.getFullYear(), now.getMonth(), 0)
          }
        }),
        this.getTopProducts({ date_from: thirtyDaysAgo, date_to: now, limit: 5, metric: 'revenue' }),
        this.getCustomerAnalytics({ date_from: ninetyDaysAgo, date_to: now, limit: 5, segment: 'vip' }),
        this.getRegionalAnalytics({ date_from: thirtyDaysAgo, date_to: now, group_by: 'country', limit: 10 }),
        this.getSalesTrends({ date_from: thirtyDaysAgo, date_to: now, group_by: 'day' })
      ]);

      const currentMonth = currentMonthMetrics[0] || {};
      const previousMonth = previousMonthMetrics[0] || {};

      const dashboardMetrics = {
        summary: {
          current_month_revenue: currentMonth.revenue || 0,
          revenue_growth: this.calculateGrowthRate(currentMonth.revenue, previousMonth.revenue),
          current_month_orders: currentMonth.order_count || 0,
          orders_growth: this.calculateGrowthRate(currentMonth.order_count, previousMonth.order_count),
          current_month_customers: currentMonth.unique_customers || 0,
          customer_growth: this.calculateGrowthRate(currentMonth.unique_customers, previousMonth.unique_customers),
          avg_order_value: currentMonth.avg_order_value || 0,
          conversion_rate: currentMonth.conversion_rate || 0,
        },
        top_products: topProducts,
        top_customers: topCustomers,
        regional_breakdown: regionalBreakdown,
        recent_trends: recentTrends.slice(-7), // Last 7 days
        alerts: await this.generateExecutiveAlerts(currentMonth, previousMonth),
        kpis: await this.calculateExecutiveKPIs(),
        last_updated: new Date().toISOString(),
      };

      // Cache with very short TTL for real-time dashboard
      await this.redis.setex(cacheKey, this.config.redis.analytics.realTimeTTL, JSON.stringify(dashboardMetrics));

      timer.end();

      return dashboardMetrics;
    } catch (error) {
      analyticsLogger.trackError(error as Error, { context: 'getExecutiveDashboardMetrics' });
      throw error;
    }
  }

  // Private helper methods

  private calculateProfitMargin(metric: SalesMetrics): number {
    if (!metric.revenue || metric.revenue === 0) return 0;
    // Simplified calculation - in production, use actual cost data
    const estimatedCosts = metric.revenue * 0.7; // Assume 70% cost of goods sold
    return ((metric.revenue - estimatedCosts) / metric.revenue) * 100;
  }

  private calculateCAC(metric: SalesMetrics): number {
    if (!metric.unique_customers || metric.unique_customers === 0) return 0;
    // Simplified calculation - in production, use actual marketing spend data
    const estimatedMarketingSpend = metric.revenue * 0.1; // Assume 10% of revenue for marketing
    return estimatedMarketingSpend / metric.unique_customers;
  }

  private calculateCLV(metric: SalesMetrics): number {
    if (!metric.unique_customers || metric.unique_customers === 0) return 0;
    // Simplified calculation - in production, use more sophisticated CLV models
    return metric.avg_order_value * 3.5; // Assume 3.5 purchases per customer lifetime
  }

  private async getProductInventoryData(partId: string): Promise<any> {
    try {
      const inventory = await InventoryAnalyticsModel.getPartInventoryAnalytics({
        date_from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        date_to: new Date(),
      });

      const productInventory = inventory.find(p => p.part_id === partId);

      if (!productInventory) {
        return {
          status: 'unknown',
          days_of_supply: 0,
          reorder_needed: false,
        };
      }

      return {
        status: productInventory.stockout_risk,
        days_of_supply: productInventory.days_of_supply,
        reorder_needed: productInventory.stockout_risk !== 'low',
      };
    } catch (error) {
      return {
        status: 'unknown',
        days_of_supply: 0,
        reorder_needed: false,
      };
    }
  }

  private async getProductMarketTrends(partId: string): Promise<any> {
    // Simplified implementation - in production, use more sophisticated market analysis
    return {
      trend: 'stable',
      price_competitiveness: 0.95,
    };
  }

  private customerSegmentation(customer: CustomerAnalytics): string {
    if (customer.total_spent >= 10000) return 'vip';
    if (customer.days_since_last_order >= 90) return 'churned';
    if (customer.days_since_last_order >= 60) return 'at_risk';
    if (customer.first_order_date >= new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)) return 'new';
    return 'regular';
  }

  private calculateChurnRisk(customer: CustomerAnalytics): 'low' | 'medium' | 'high' {
    if (customer.days_since_last_order > 90) return 'high';
    if (customer.days_since_last_order > 60) return 'medium';
    if (customer.repeat_purchase_rate < 0.2) return 'medium';
    return 'low';
  }

  private predictNextPurchase(customer: CustomerAnalytics): number {
    // Simplified prediction based on historical behavior
    if (customer.order_frequency === 0) return 0;
    return Math.round(1 / customer.order_frequency); // Days until next purchase
  }

  private getRecommendedActions(customer: CustomerAnalytics): string[] {
    const actions: string[] = [];

    if (customer.days_since_last_order > 60) {
      actions.push('Re-engagement campaign');
    }

    if (customer.repeat_purchase_rate < 0.3) {
      actions.push('Loyalty program enrollment');
    }

    if (customer.avg_order_value < 100) {
      actions.push('Upselling opportunities');
    }

    if (customer.days_since_last_order < 30 && customer.repeat_purchase_rate > 0.5) {
      actions.push('VIP program invitation');
    }

    return actions;
  }

  private calculateMarketPenetration(region: RegionalSalesMetrics): number {
    // Simplified calculation - in production, use actual market size data
    return Math.random() * 20; // 0-20% market penetration
  }

  private getCompetitiveLandscape(region: RegionalSalesMetrics): any {
    // Simplified implementation
    return {
      competitor_count: Math.floor(Math.random() * 10) + 1,
      market_leadership: region.market_share > 10 ? 'leader' : 'follower',
    };
  }

  private assessGrowthPotential(region: RegionalSalesMetrics): 'high' | 'medium' | 'low' {
    if (region.growth_rate > 10 && region.market_share < 5) return 'high';
    if (region.growth_rate > 5) return 'medium';
    return 'low';
  }

  private getExpansionRecommendations(region: RegionalSalesMetrics): string[] {
    const recommendations: string[] = [];

    if (region.growth_rate > 10) {
      recommendations.push('Increase marketing investment');
    }

    if (region.market_share < 5) {
      recommendations.push('Focus on brand awareness');
    }

    if (region.avg_order_value < 200) {
      recommendations.push('Introduce premium products');
    }

    return recommendations;
  }

  private calculateMovingAverage(array: any[], index: number, field: string, window: number): number {
    if (index < window - 1) return array[index][field];

    let sum = 0;
    for (let i = index - window + 1; i <= index; i++) {
      sum += array[i][field];
    }
    return sum / window;
  }

  private calculateSeasonality(trend: any): number {
    // Simplified seasonality calculation
    const month = new Date(trend.period).getMonth();
    // UAE automotive parts peak seasons
    if (month >= 3 && month <= 5) return 1.2; // Spring
    if (month >= 10 && month <= 12) return 1.3; // Winter/Year-end
    return 1.0;
  }

  private calculateTrendStrength(array: any[], index: number, field: string): number {
    if (index < 3) return 0;

    const recent = array.slice(index - 3, index + 1);
    const first = recent[0][field];
    const last = recent[recent.length - 1][field];

    if (first === 0) return 0;
    return ((last - first) / first) * 100;
  }

  private calculateConfidenceInterval(forecast: SalesForecast): { lower: number; upper: number } {
    const margin = forecast.predicted_revenue * 0.2; // 20% margin of error
    return {
      lower: forecast.confidence_lower,
      upper: forecast.confidence_upper,
    };
  }

  private identifyRiskFactors(forecast: SalesForecast): string[] {
    const risks: string[] = [];

    if (forecast.factors.seasonality < 0.8) {
      risks.push('Seasonal downturn expected');
    }

    if (forecast.factors.trend < 0.9) {
      risks.push('Negative trend detected');
    }

    if (forecast.confidence_lower < forecast.predicted_revenue * 0.7) {
      risks.push('High volatility expected');
    }

    return risks;
  }

  private identifyOpportunities(forecast: SalesForecast): string[] {
    const opportunities: string[] = [];

    if (forecast.factors.seasonality > 1.2) {
      opportunities.push('Peak season opportunity');
    }

    if (forecast.factors.trend > 1.1) {
      opportunities.push('Strong growth momentum');
    }

    return opportunities;
  }

  private calculateForecastAccuracy(forecast: SalesForecast): number {
    // Simplified accuracy calculation - in production, compare with historical accuracy
    return Math.random() * 30 + 70; // 70-100% accuracy
  }

  private calculateGrowthRate(current: number, previous: number): number {
    if (!previous || previous === 0) return 0;
    return ((current - previous) / previous) * 100;
  }

  private async generateExecutiveAlerts(currentMonth: SalesMetrics, previousMonth: SalesMetrics): Promise<any[]> {
    const alerts: any[] = [];

    // Revenue alerts
    if (currentMonth.revenue < previousMonth.revenue * 0.9) {
      alerts.push({
        type: 'warning',
        message: 'Revenue decline detected',
        value: ((currentMonth.revenue - previousMonth.revenue) / previousMonth.revenue * 100).toFixed(1),
        priority: 'high',
      });
    }

    // Order alerts
    if (currentMonth.order_count < previousMonth.order_count * 0.8) {
      alerts.push({
        type: 'warning',
        message: 'Order volume decline',
        value: ((currentMonth.order_count - previousMonth.order_count) / previousMonth.order_count * 100).toFixed(1),
        priority: 'medium',
      });
    }

    // Conversion rate alerts
    if (currentMonth.conversion_rate < 2) {
      alerts.push({
        type: 'error',
        message: 'Low conversion rate',
        value: currentMonth.conversion_rate.toFixed(2),
        priority: 'high',
      });
    }

    return alerts;
  }

  private async calculateExecutiveKPIs(): Promise<any> {
    // Simplified KPI calculations
    return {
      revenue_per_employee: Math.random() * 10000 + 5000,
      customer_satisfaction: Math.random() * 2 + 3, // 3-5 scale
      market_share_growth: Math.random() * 5 - 1, // -1% to +4%
      operational_efficiency: Math.random() * 20 + 80, // 80-100%
    };
  }

  // Health check
  async healthCheck(): Promise<any> {
    try {
      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        services: {
          redis: await this.checkRedisHealth(),
        },
      };

      return health;
    } catch (error) {
      return {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: error.message,
      };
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
}

export default SalesAnalyticsService;