const pidusage = require('pidusage');
const si = require('systeminformation');
const winston = require('winston');
const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const redis = require('redis');
const axios = require('axios');

// Logger setup
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'reports/real-time-monitor.log' }),
    new winston.transports.Console()
  ]
});

class RealTimeMonitor {
  constructor() {
    this.isRunning = false;
    this.metrics = {
      system: [],
      database: [],
      redis: [],
      services: [],
      custom: []
    };

    this.config = {
      interval: 5000, // 5 seconds
      outputDirectory: './reports',
      services: {
        auth: { url: 'http://localhost:3001/health', name: 'Auth Service' },
        vehicle: { url: 'http://localhost:3002/health', name: 'Vehicle Service' },
        parts: { url: 'http://localhost:3003/health', name: 'Parts Service' },
        search: { url: 'http://localhost:3004/health', name: 'Search Service' }
      },
      database: {
        host: 'localhost',
        port: 5432,
        database: 'garhub_performance_test',
        user: 'postgres',
        password: 'postgres'
      },
      redis: {
        host: 'localhost',
        port: 6379
      },
      alerts: {
        cpuThreshold: 80,
        memoryThreshold: 85,
        diskThreshold: 90,
        responseTimeThreshold: 2000,
        errorRateThreshold: 5
      }
    };

    this.dbPool = null;
    this.redisClient = null;
  }

  async start() {
    if (this.isRunning) {
      logger.warn('Monitor is already running');
      return;
    }

    logger.info('Starting real-time performance monitor...');

    try {
      // Initialize connections
      await this.initializeConnections();

      // Create output directory
      if (!fs.existsSync(this.config.outputDirectory)) {
        fs.mkdirSync(this.config.outputDirectory, { recursive: true });
      }

      this.isRunning = true;
      this.startMonitoring();

      logger.info('Real-time monitor started successfully');
    } catch (error) {
      logger.error('Failed to start monitor', { error: error.message });
      throw error;
    }
  }

  async stop() {
    if (!this.isRunning) {
      logger.warn('Monitor is not running');
      return;
    }

    logger.info('Stopping real-time performance monitor...');

    this.isRunning = false;

    // Close connections
    if (this.dbPool) {
      await this.dbPool.end();
    }

    if (this.redisClient) {
      await this.redisClient.quit();
    }

    // Generate final report
    await this.generateReport();

    logger.info('Real-time monitor stopped');
  }

  async initializeConnections() {
    // Initialize database connection
    this.dbPool = new Pool({
      host: this.config.database.host,
      port: this.config.database.port,
      database: this.config.database.database,
      user: this.config.database.user,
      password: this.config.database.password,
      max: 10
    });

    // Test database connection
    const dbTest = await this.dbPool.query('SELECT 1');
    logger.info('Database connection established');

    // Initialize Redis connection
    this.redisClient = redis.createClient({
      host: this.config.redis.host,
      port: this.config.redis.port
    });

    await this.redisClient.connect();
    logger.info('Redis connection established');
  }

  startMonitoring() {
    const monitor = async () => {
      if (!this.isRunning) return;

      try {
        await Promise.all([
          this.collectSystemMetrics(),
          this.collectDatabaseMetrics(),
          this.collectRedisMetrics(),
          this.collectServiceMetrics()
        ]);

        // Check for alerts
        await this.checkAlerts();

        // Cleanup old metrics (keep last 1000 entries per category)
        this.cleanupMetrics();
      } catch (error) {
        logger.error('Error collecting metrics', { error: error.message });
      }

      // Schedule next collection
      if (this.isRunning) {
        setTimeout(monitor, this.config.interval);
      }
    };

    // Start monitoring
    monitor();
  }

  async collectSystemMetrics() {
    try {
      const [cpu, memory, disk, load] = await Promise.all([
        si.cpu(),
        si.mem(),
        si.fsSize(),
        si.currentLoad()
      ]);

      const systemMetrics = {
        timestamp: new Date().toISOString(),
        cpu: {
          usage: load.currentLoad,
          cores: load.cpus.map(cpu => cpu.load),
          temperature: cpu.temperature || 0
        },
        memory: {
          total: memory.total,
          used: memory.used,
          free: memory.free,
          usage: (memory.used / memory.total) * 100
        },
        disk: disk.map(d => ({
          filesystem: d.fs,
          size: d.size,
          used: d.used,
          available: d.available,
          usage: d.use
        })),
        load: {
          average: load.avgLoad,
          current: load.currentLoad
        },
        uptime: si.time().uptime
      };

      this.metrics.system.push(systemMetrics);
    } catch (error) {
      logger.error('Error collecting system metrics', { error: error.message });
    }
  }

  async collectDatabaseMetrics() {
    try {
      const queries = [
        // Active connections
        'SELECT count(*) as active_connections FROM pg_stat_activity WHERE state = \'active\'',

        // Database size
        'SELECT pg_database_size(current_database()) as database_size',

        // Cache hit ratio
        'SELECT sum(heap_blks_hit) / (sum(heap_blks_hit) + sum(heap_blks_read)) as cache_hit_ratio FROM pg_stat_database WHERE datname = current_database()',

        // Transaction statistics
        'SELECT xact_commit, xact_rollback, blks_read, blks_hit, tup_returned, tup_fetched, tup_inserted, tup_updated, tup_deleted FROM pg_stat_database WHERE datname = current_database()',

        // Lock information
        'SELECT count(*) as locks_waiting FROM pg_locks WHERE granted = false',

        // Slow queries (last 5 minutes)
        'SELECT count(*) as slow_queries FROM pg_stat_statements WHERE mean_exec_time > 1000 AND calls > 0'
      ];

      const results = await Promise.all(queries.map(query => this.dbPool.query(query)));

      const dbMetrics = {
        timestamp: new Date().toISOString(),
        activeConnections: parseInt(results[0].rows[0].active_connections),
        databaseSize: parseInt(results[1].rows[0].database_size),
        cacheHitRatio: parseFloat(results[2].rows[0].cache_hit_ratio) || 0,
        transactions: results[3].rows[0],
        locksWaiting: parseInt(results[4].rows[0].locks_waiting),
        slowQueries: parseInt(results[5].rows[0].slow_queries)
      };

      this.metrics.database.push(dbMetrics);
    } catch (error) {
      logger.error('Error collecting database metrics', { error: error.message });
    }
  }

  async collectRedisMetrics() {
    try {
      const info = await this.redisClient.info();

      // Parse Redis INFO output
      const redisInfo = this.parseRedisInfo(info);

      const redisMetrics = {
        timestamp: new Date().toISOString(),
        connectedClients: parseInt(redisInfo.connected_clients),
        usedMemory: parseInt(redisInfo.used_memory),
        usedMemoryHuman: redisInfo.used_memory_human,
        memoryFragmentationRatio: parseFloat(redisInfo.mem_fragmentation_ratio),
        totalCommandsProcessed: parseInt(redisInfo.total_commands_processed),
        instantaneousOpsPerSec: parseInt(redisInfo.instantaneous_ops_per_sec),
        keyspaceHits: parseInt(redisInfo.keyspace_hits),
        keyspaceMisses: parseInt(redisInfo.keyspace_misses),
        hitRate: redisInfo.keyspace_hits && redisInfo.keyspace_misses
          ? parseInt(redisInfo.keyspace_hits) / (parseInt(redisInfo.keyspace_hits) + parseInt(redisInfo.keyspace_misses))
          : 0
      };

      this.metrics.redis.push(redisMetrics);
    } catch (error) {
      logger.error('Error collecting Redis metrics', { error: error.message });
    }
  }

  async collectServiceMetrics() {
    const servicePromises = Object.entries(this.config.services).map(async ([key, service]) => {
      try {
        const start = Date.now();
        const response = await axios.get(service.url, { timeout: 5000 });
        const responseTime = Date.now() - start;

        return {
          name: service.name,
          key: key,
          status: response.status,
          responseTime: responseTime,
          healthy: response.status === 200 && (response.data.status === 'healthy' || response.data.status === 'running')
        };
      } catch (error) {
        return {
          name: service.name,
          key: key,
          status: error.response?.status || 0,
          responseTime: 5000, // timeout
          healthy: false,
          error: error.message
        };
      }
    });

    const serviceResults = await Promise.all(servicePromises);

    const serviceMetrics = {
      timestamp: new Date().toISOString(),
      services: serviceResults,
      healthyCount: serviceResults.filter(s => s.healthy).length,
      totalCount: serviceResults.length
    };

    this.metrics.services.push(serviceMetrics);
  }

  parseRedisInfo(info) {
    const lines = info.split('\r\n');
    const result = {};

    lines.forEach(line => {
      if (line && !line.startsWith('#')) {
        const [key, value] = line.split(':');
        if (key && value) {
          result[key] = value;
        }
      }
    });

    return result;
  }

  async checkAlerts() {
    const alerts = [];

    // Check system alerts
    const latestSystem = this.metrics.system[this.metrics.system.length - 1];
    if (latestSystem) {
      if (latestSystem.cpu.usage > this.config.alerts.cpuThreshold) {
        alerts.push({
          type: 'CPU_HIGH',
          severity: 'WARNING',
          message: `CPU usage is ${latestSystem.cpu.usage.toFixed(1)}% (threshold: ${this.config.alerts.cpuThreshold}%)`,
          timestamp: new Date().toISOString()
        });
      }

      if (latestSystem.memory.usage > this.config.alerts.memoryThreshold) {
        alerts.push({
          type: 'MEMORY_HIGH',
          severity: 'WARNING',
          message: `Memory usage is ${latestSystem.memory.usage.toFixed(1)}% (threshold: ${this.config.alerts.memoryThreshold}%)`,
          timestamp: new Date().toISOString()
        });
      }

      const highDiskUsage = latestSystem.disk.find(d => d.usage > this.config.alerts.diskThreshold);
      if (highDiskUsage) {
        alerts.push({
          type: 'DISK_HIGH',
          severity: 'CRITICAL',
          message: `Disk ${highDiskUsage.filesystem} usage is ${highDiskUsage.usage.toFixed(1)}% (threshold: ${this.config.alerts.diskThreshold}%)`,
          timestamp: new Date().toISOString()
        });
      }
    }

    // Check database alerts
    const latestDB = this.metrics.database[this.metrics.database.length - 1];
    if (latestDB) {
      if (latestDB.cacheHitRatio < 0.9) {
        alerts.push({
          type: 'DB_CACHE_LOW',
          severity: 'WARNING',
          message: `Database cache hit ratio is ${(latestDB.cacheHitRatio * 100).toFixed(1)}%`,
          timestamp: new Date().toISOString()
        });
      }

      if (latestDB.locksWaiting > 0) {
        alerts.push({
          type: 'DB_LOCKS_WAITING',
          severity: 'WARNING',
          message: `${latestDB.locksWaiting} database locks are waiting`,
          timestamp: new Date().toISOString()
        });
      }
    }

    // Check service alerts
    const latestServices = this.metrics.services[this.metrics.services.length - 1];
    if (latestServices) {
      const unhealthyServices = latestServices.services.filter(s => !s.healthy);
      if (unhealthyServices.length > 0) {
        alerts.push({
          type: 'SERVICE_UNHEALTHY',
          severity: 'CRITICAL',
          message: `${unhealthyServices.length} services are unhealthy: ${unhealthyServices.map(s => s.name).join(', ')}`,
          timestamp: new Date().toISOString()
        });
      }

      const slowServices = latestServices.services.filter(s => s.responseTime > this.config.alerts.responseTimeThreshold);
      if (slowServices.length > 0) {
        alerts.push({
          type: 'SERVICE_SLOW',
          severity: 'WARNING',
          message: `Slow services: ${slowServices.map(s => `${s.name} (${s.responseTime}ms)`).join(', ')}`,
          timestamp: new Date().toISOString()
        });
      }
    }

    // Log alerts
    alerts.forEach(alert => {
      logger.warn('Performance alert', alert);
    });

    // Store alerts
    this.metrics.custom.push({
      timestamp: new Date().toISOString(),
      type: 'alerts',
      alerts: alerts
    });
  }

  cleanupMetrics() {
    const maxEntries = 1000;

    Object.keys(this.metrics).forEach(key => {
      if (this.metrics[key].length > maxEntries) {
        this.metrics[key] = this.metrics[key].slice(-maxEntries);
      }
    });
  }

  async generateReport() {
    const report = {
      monitoringPeriod: {
        start: this.metrics.system[0]?.timestamp,
        end: this.metrics.system[this.metrics.system.length - 1]?.timestamp,
        duration: this.metrics.system.length * this.config.interval
      },
      summary: {
        totalDataPoints: this.metrics.system.length,
        system: {
          avgCpuUsage: this.calculateAverage(this.metrics.system, m => m.cpu.usage),
          avgMemoryUsage: this.calculateAverage(this.metrics.system, m => m.memory.usage),
          maxLoad: Math.max(...this.metrics.system.map(m => m.load.average))
        },
        database: {
          avgConnections: this.calculateAverage(this.metrics.database, m => m.activeConnections),
          avgCacheHitRatio: this.calculateAverage(this.metrics.database, m => m.cacheHitRatio) * 100,
          totalSlowQueries: this.metrics.database.reduce((sum, m) => sum + (m.slowQueries || 0), 0)
        },
        redis: {
          avgOpsPerSec: this.calculateAverage(this.metrics.redis, m => m.instantaneousOpsPerSec),
          avgHitRate: this.calculateAverage(this.metrics.redis, m => m.hitRate) * 100
        },
        services: {
          uptime: this.calculateServiceUptime(),
          avgResponseTime: this.calculateAverageServiceResponseTime()
        }
      },
      metrics: this.metrics
    };

    const reportPath = path.join(this.config.outputDirectory, `real-time-monitor-report-${Date.now()}.json`);
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));

    logger.info(`Real-time monitoring report generated: ${reportPath}`);
    return reportPath;
  }

  calculateAverage(metrics, accessor) {
    if (metrics.length === 0) return 0;
    const sum = metrics.reduce((total, metric) => total + accessor(metric), 0);
    return sum / metrics.length;
  }

  calculateServiceUptime() {
    if (this.metrics.services.length === 0) return 0;

    const totalChecks = this.metrics.services.reduce((sum, metric) => sum + metric.totalCount, 0);
    const healthyChecks = this.metrics.services.reduce((sum, metric) => sum + metric.healthyCount, 0);

    return (healthyChecks / totalChecks) * 100;
  }

  calculateAverageServiceResponseTime() {
    if (this.metrics.services.length === 0) return 0;

    const allServices = this.metrics.services.flatMap(metric => metric.services);
    const healthyServices = allServices.filter(s => s.healthy);

    if (healthyServices.length === 0) return 0;

    const totalResponseTime = healthyServices.reduce((sum, service) => sum + service.responseTime, 0);
    return totalResponseTime / healthyServices.length;
  }
}

// CLI interface
if (require.main === module) {
  const monitor = new RealTimeMonitor();

  // Handle graceful shutdown
  process.on('SIGINT', async () => {
    console.log('\nStopping monitor...');
    await monitor.stop();
    process.exit(0);
  });

  process.on('SIGTERM', async () => {
    console.log('\nStopping monitor...');
    await monitor.stop();
    process.exit(0);
  });

  // Start monitoring
  monitor.start().catch(error => {
    console.error('Failed to start monitor:', error);
    process.exit(1);
  });
}

module.exports = RealTimeMonitor;