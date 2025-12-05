import { createDatabasePool, DatabaseManager } from '@garhub/shared/config/database';
import { config } from './config';

// Create database pool for parts service
export const partsDbPool = createDatabasePool(config.database);

// Create database manager instance
export const partsDb = new DatabaseManager(partsDbPool);

// Connection test function
export const testDatabaseConnection = async (): Promise<boolean> => {
  try {
    const isConnected = await partsDb.testConnection();
    if (!isConnected) {
      console.error('Parts service database connection failed');
      return false;
    }

    const connectionInfo = await partsDb.getConnectionInfo();
    console.log('Parts service database connected:', {
      database: connectionInfo.database,
      user: connectionInfo.user,
      version: connectionInfo.version?.split(' ')[0],
    });

    return true;
  } catch (error) {
    console.error('Database connection test failed:', error);
    return false;
  }
};

// Health check for parts service
export const partsDbHealthCheck = async () => {
  try {
    const health = await partsDb.healthCheck();

    // Test parts-specific tables
    const tablesResult = await partsDb.query(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      AND table_name LIKE '%part%'
      ORDER BY table_name
    `);

    return {
      ...health,
      tables: tablesResult.rows.map(row => row.table_name),
    };
  } catch (error) {
    console.error('Parts database health check failed:', error);
    return {
      status: 'unhealthy' as const,
      connectionCount: 0,
      idleCount: 0,
      totalCount: 0,
      tables: [],
      error: error.message,
    };
  }
};

export default partsDb;