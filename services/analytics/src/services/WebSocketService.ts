import { Server } from 'socket.io';
import { createServer } from 'http';
import jwt from 'jsonwebtoken';
import { analyticsLogger } from '../config/logger';
import { getConfig } from '../config/config';
import { AnalyticsService } from './AnalyticsService';
import Redis from 'ioredis';

export class WebSocketService {
  private io: Server;
  private redis: Redis;
  private analyticsService: AnalyticsService;
  private config: any;
  private realtimeMetricsInterval: NodeJS.Timeout | null = null;

  constructor(config: any) {
    this.config = config;
    this.analyticsService = new AnalyticsService();
    this.initializeRedis();
    this.setupWebSocketServer();
    this.startRealtimeMetricsBroadcast();
  }

  private initializeRedis(): void {
    this.redis = new Redis(this.config.redis.url, {
      keyPrefix: this.config.redis.keyPrefix,
      ssl: this.config.redis.sslEnabled,
      password: this.config.redis.password,
    });

    this.redis.on('error', (error) => {
      analyticsLogger.trackError(error as Error, { context: 'websocket_redis_connection' });
    });
  }

  private setupWebSocketServer(): void {
    const server = createServer();

    this.io = new Server(server, {
      cors: {
        origin: this.config.websocket.cors.origin,
        credentials: this.config.websocket.cors.credentials,
      },
      transports: ['websocket', 'polling'],
    });

    // Authentication middleware
    this.io.use(async (socket, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.query.token;

        if (!token) {
          return next(new Error('Authentication token required'));
        }

        const decoded = jwt.verify(token, this.config.jwt.secret) as any;
        socket.userId = decoded.sub;
        socket.tenantId = decoded.tenantId;
        socket.roles = decoded.roles || [];

        next();
      } catch (error) {
        analyticsLogger.trackError(error as Error, { context: 'websocket_authentication' });
        next(new Error('Invalid authentication token'));
      }
    });

    // Connection handler
    this.io.on('connection', (socket) => {
      analyticsLogger.trackEvent('websocket_connection', {
        category: 'system_event',
        userId: socket.userId,
        tenantId: socket.tenantId,
        socketId: socket.id,
      });

      socket.on('disconnect', (reason) => {
        analyticsLogger.trackEvent('websocket_disconnection', {
          category: 'system_event',
          userId: socket.userId,
          tenantId: socket.tenantId,
          socketId: socket.id,
          reason,
        });
      });

      // Join user-specific room
      if (socket.userId) {
        socket.join(`user:${socket.userId}`);
      }

      // Join tenant-specific room
      if (socket.tenantId) {
        socket.join(`tenant:${socket.tenantId}`);
      }

      // Join role-based rooms
      if (socket.roles) {
        socket.roles.forEach((role: string) => {
          socket.join(`role:${role}`);
        });
      }

      // Handle room subscriptions
      socket.on('subscribe', (data) => {
        this.handleSubscription(socket, data);
      });

      socket.on('unsubscribe', (data) => {
        this.handleUnsubscription(socket, data);
      });

      // Handle real-time analytics requests
      socket.on('get_realtime_metrics', async (callback) => {
        try {
          const metrics = await this.analyticsService.getRealTimeMetrics();
          callback({ success: true, data: metrics });
        } catch (error) {
          callback({ success: false, error: error.message });
        }
      });

      // Handle dashboard subscription
      socket.on('subscribe_dashboard', async (dashboardId) => {
        if (!dashboardId) {
          socket.emit('error', { message: 'Dashboard ID is required' });
          return;
        }

        socket.join(`dashboard:${dashboardId}`);
        socket.emit('subscribed', { type: 'dashboard', id: dashboardId });

        analyticsLogger.trackEvent('dashboard_subscription', {
          category: 'user_action',
          userId: socket.userId,
          tenantId: socket.tenantId,
          dashboardId,
        });

        // Send initial dashboard data
        try {
          const dashboardData = await this.getDashboardData(dashboardId, socket);
          socket.emit('dashboard_data', { dashboardId, data: dashboardData });
        } catch (error) {
          socket.emit('error', { message: 'Failed to load dashboard data' });
        }
      });

      // Handle alert subscriptions
      socket.on('subscribe_alerts', () => {
        socket.join('alerts');
        socket.emit('subscribed', { type: 'alerts' });

        analyticsLogger.trackEvent('alert_subscription', {
          category: 'user_action',
          userId: socket.userId,
          tenantId: socket.tenantId,
        });
      });

      // Handle custom channel subscription
      socket.on('subscribe_channel', (channel) => {
        if (!channel || typeof channel !== 'string') {
          socket.emit('error', { message: 'Valid channel name is required' });
          return;
        }

        // Validate channel name
        if (!/^[a-zA-Z0-9_-]+$/.test(channel)) {
          socket.emit('error', { message: 'Invalid channel name format' });
          return;
        }

        socket.join(channel);
        socket.emit('subscribed', { type: 'channel', channel });

        analyticsLogger.trackEvent('channel_subscription', {
          category: 'user_action',
          userId: socket.userId,
          tenantId: socket.tenantId,
          channel,
        });
      });

      // Handle ping/pong for connection health
      socket.on('ping', () => {
        socket.emit('pong', { timestamp: Date.now() });
      });
    });

    // Start server
    server.listen(this.config.websocket.port, () => {
      analyticsLogger.trackEvent('websocket_server_started', {
        category: 'system_event',
        port: this.config.websocket.port,
      });
    });

    // Handle server errors
    server.on('error', (error) => {
      analyticsLogger.trackError(error as Error, { context: 'websocket_server' });
    });
  }

  private handleSubscription(socket: any, data: any): void {
    const { type, id } = data;

    switch (type) {
      case 'dashboard':
        if (id) {
          socket.join(`dashboard:${id}`);
          socket.emit('subscribed', { type: 'dashboard', id });
        }
        break;

      case 'alerts':
        socket.join('alerts');
        socket.emit('subscribed', { type: 'alerts' });
        break;

      case 'tenant':
        if (socket.tenantId) {
          socket.join(`tenant:${socket.tenantId}`);
          socket.emit('subscribed', { type: 'tenant' });
        }
        break;

      default:
        socket.emit('error', { message: 'Unknown subscription type' });
    }
  }

  private handleUnsubscription(socket: any, data: any): void {
    const { type, id } = data;

    switch (type) {
      case 'dashboard':
        if (id) {
          socket.leave(`dashboard:${id}`);
          socket.emit('unsubscribed', { type: 'dashboard', id });
        }
        break;

      case 'alerts':
        socket.leave('alerts');
        socket.emit('unsubscribed', { type: 'alerts' });
        break;

      case 'tenant':
        if (socket.tenantId) {
          socket.leave(`tenant:${socket.tenantId}`);
          socket.emit('unsubscribed', { type: 'tenant' });
        }
        break;

      default:
        socket.emit('error', { message: 'Unknown unsubscription type' });
    }
  }

  private async getDashboardData(dashboardId: string, socket: any): Promise<any> {
    // This would fetch dashboard-specific data based on the dashboard ID
    // For now, return mock data
    switch (dashboardId) {
      case 'executive':
        return {
          revenue: Math.floor(Math.random() * 1000000),
          orders: Math.floor(Math.random() * 1000),
          customers: Math.floor(Math.random() * 500),
          avgOrderValue: Math.floor(Math.random() * 500) + 100,
        };

      case 'sales':
        return {
          todaySales: Math.floor(Math.random() * 50000),
          weeklySales: Math.floor(Math.random() * 300000),
          monthlySales: Math.floor(Math.random() * 1000000),
          topProducts: [],
        };

      case 'realtime':
        return await this.analyticsService.getRealTimeMetrics();

      default:
        return {};
    }
  }

  private startRealtimeMetricsBroadcast(): void {
    // Broadcast real-time metrics every 30 seconds
    this.realtimeMetricsInterval = setInterval(async () => {
      try {
        const metrics = await this.analyticsService.getRealTimeMetrics();

        // Broadcast to all connected clients in realtime room
        this.io.to('realtime').emit('realtime_metrics', {
          type: 'realtime_metrics',
          data: metrics,
          timestamp: new Date().toISOString(),
        });

        // Check for alerts
        const alerts = await this.checkForAlerts(metrics);
        if (alerts.length > 0) {
          // Broadcast alerts to clients subscribed to alerts
          this.io.to('alerts').emit('alert_notification', {
            type: 'alert',
            data: alerts,
            timestamp: new Date().toISOString(),
          });
        }

        // Update dashboard subscribers
        const dashboardRooms = Array.from(this.io.sockets.adapter.rooms.keys())
          .filter(room => room.startsWith('dashboard:'));

        for (const room of dashboardRooms) {
          const dashboardId = room.replace('dashboard:', '');
          const dashboardData = await this.getDashboardData(dashboardId, null);

          this.io.to(room).emit('dashboard_update', {
            type: 'dashboard_update',
            dashboardId,
            data: dashboardData,
            timestamp: new Date().toISOString(),
          });
        }

      } catch (error) {
        analyticsLogger.trackError(error as Error, { context: 'realtime_metrics_broadcast' });
      }
    }, 30000); // 30 seconds
  }

  private async checkForAlerts(metrics: any): Promise<any[]> {
    const alerts: any[] = [];

    // Check for high error rates
    if (metrics.error_requests > 100) {
      alerts.push({
        type: 'warning',
        title: 'High Error Rate',
        message: `Error requests: ${metrics.error_requests}`,
        severity: 'high',
        timestamp: new Date().toISOString(),
      });
    }

    // Check for slow response times
    if (metrics.avg_response_time > 2000) {
      alerts.push({
        type: 'warning',
        title: 'Slow Response Time',
        message: `Average response time: ${metrics.avg_response_time}ms`,
        severity: 'medium',
        timestamp: new Date().toISOString(),
      });
    }

    // Check for low active users
    if (metrics.active_users < 10) {
      alerts.push({
        type: 'info',
        title: 'Low User Activity',
        message: `Active users: ${metrics.active_users}`,
        severity: 'low',
        timestamp: new Date().toISOString(),
      });
    }

    return alerts;
  }

  // Public methods for broadcasting events
  broadcastToRoom(room: string, event: string, data: any): void {
    this.io.to(room).emit(event, {
      type: event,
      data,
      timestamp: new Date().toISOString(),
    });
  }

  broadcastToUser(userId: string, event: string, data: any): void {
    this.io.to(`user:${userId}`).emit(event, {
      type: event,
      data,
      timestamp: new Date().toISOString(),
    });
  }

  broadcastToTenant(tenantId: string, event: string, data: any): void {
    this.io.to(`tenant:${tenantId}`).emit(event, {
      type: event,
      data,
      timestamp: new Date().toISOString(),
    });
  }

  broadcastToRole(role: string, event: string, data: any): void {
    this.io.to(`role:${role}`).emit(event, {
      type: event,
      data,
      timestamp: new Date().toISOString(),
    });
  }

  broadcastGlobal(event: string, data: any): void {
    this.io.emit(event, {
      type: event,
      data,
      timestamp: new Date().toISOString(),
    });
  }

  // Get WebSocket server instance
  getServer(): Server {
    return this.io;
  }

  // Get connected clients count
  getConnectedClientsCount(): number {
    return this.io.engine.clientsCount;
  }

  // Get room participants
  getRoomParticipants(room: string): number {
    return this.io.sockets.adapter.rooms.get(room)?.size || 0;
  }

  // Graceful shutdown
  shutdown(): void {
    if (this.realtimeMetricsInterval) {
      clearInterval(this.realtimeMetricsInterval);
      this.realtimeMetricsInterval = null;
    }

    if (this.redis) {
      this.redis.quit();
    }

    if (this.io) {
      this.io.close();
    }

    analyticsLogger.trackEvent('websocket_server_shutdown', {
      category: 'system_event',
    });
  }
}

let webSocketService: WebSocketService;

export async function initializeWebSocket(config: any): Promise<Server> {
  if (webSocketService) {
    return webSocketService.getServer();
  }

  webSocketService = new WebSocketService(config);
  return webSocketService.getServer();
}

export function getWebSocketService(): WebSocketService {
  if (!webSocketService) {
    throw new Error('WebSocket service not initialized');
  }
  return webSocketService;
}

export default WebSocketService;