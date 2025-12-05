import { Pool, PoolConfig } from 'pg';
import { ServiceConfig, DatabaseConfig } from '@types/index';

// Default database configuration
const defaultDatabaseConfig: DatabaseConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'garhub_dev',
  username: process.env.DB_USER || 'dev',
  password: process.env.DB_PASSWORD || 'dev123',
  ssl: process.env.DB_SSL === 'true',
  maxConnections: parseInt(process.env.DB_MAX_CONNECTIONS || '20'),
  connectionTimeout: parseInt(process.env.DB_CONNECTION_TIMEOUT || '10000'),
  idleTimeout: parseInt(process.env.DB_IDLE_TIMEOUT || '30000'),
};

// Create pool configuration
const createPoolConfig = (config: DatabaseConfig): PoolConfig => ({
  host: config.host,
  port: config.port,
  database: config.database,
  user: config.username,
  password: config.password,
  ssl: config.ssl ? { rejectUnauthorized: false } : false,
  max: config.maxConnections,
  connectionTimeoutMillis: config.connectionTimeout,
  idleTimeoutMillis: config.idleTimeout,
  // Performance optimizations
  statement_timeout: 30000,
  query_timeout: 30000,
  application_name: process.env.SERVICE_NAME || 'garhub-service',
  // Connection retry settings
  connect_timeout_no_ssl: 10000,
});

// Create database pool
export const createDatabasePool = (config?: Partial<DatabaseConfig>): Pool => {
  const finalConfig = { ...defaultDatabaseConfig, ...config };
  return new Pool(createPoolConfig(finalConfig));
};

// Default pool instance
export const dbPool = createDatabasePool();

// Database utility functions
export class DatabaseManager {
  private pool: Pool;

  constructor(pool?: Pool) {
    this.pool = pool || dbPool;
  }

  // Test database connection
  async testConnection(): Promise<boolean> {
    try {
      const result = await this.pool.query('SELECT 1 as test');
      return result.rows[0].test === 1;
    } catch (error) {
      console.error('Database connection test failed:', error);
      return false;
    }
  }

  // Get connection info
  async getConnectionInfo(): Promise<any> {
    try {
      const result = await this.pool.query(`
        SELECT
          current_database() as database,
          current_user as user,
          version() as version,
          inet_server_addr() as server_ip,
          inet_server_port() as server_port
      `);
      return result.rows[0];
    } catch (error) {
      console.error('Failed to get connection info:', error);
      return null;
    }
  }

  // Execute query with error handling
  async query<T = any>(text: string, params?: any[]): Promise<{ rows: T[]; rowCount: number }> {
    const start = Date.now();
    try {
      const result = await this.pool.query(text, params);
      const duration = Date.now() - start;

      // Log slow queries
      if (duration > 1000) {
        console.warn(`Slow query (${duration}ms):`, text.substring(0, 200));
      }

      return {
        rows: result.rows,
        rowCount: result.rowCount || 0,
      };
    } catch (error) {
      const duration = Date.now() - start;
      console.error(`Query failed (${duration}ms):`, {
        query: text.substring(0, 200),
        error: error.message,
      });
      throw error;
    }
  }

  // Execute transaction
  async transaction<T>(callback: (client: any) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  // Health check
  async healthCheck(): Promise<{
    status: 'healthy' | 'unhealthy';
    connectionCount: number;
    idleCount: number;
    totalCount: number;
  }> {
    try {
      // Test basic connectivity
      await this.pool.query('SELECT 1');

      // Get pool stats
      const totalCount = this.pool.totalCount;
      const idleCount = this.pool.idleCount;
      const waitingCount = this.pool.waitingCount;

      return {
        status: 'healthy',
        connectionCount: totalCount - idleCount,
        idleCount,
        totalCount,
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        connectionCount: 0,
        idleCount: 0,
        totalCount: 0,
      };
    }
  }

  // Close pool
  async close(): Promise<void> {
    await this.pool.end();
  }
}

// Export default instance
export const db = new DatabaseManager();

// Connection helper for specific tenant databases
export const getTenantDbConnection = (tenantId: string): DatabaseManager => {
  // In a multi-tenant setup, you might have separate databases per tenant
  // For now, return the default connection with tenant context
  return db;
};

// Migration helper
export const runMigrations = async (migrationsPath: string): Promise<void> => {
  // This would integrate with your migration framework
  console.log('Running migrations from:', migrationsPath);
};

export default db;