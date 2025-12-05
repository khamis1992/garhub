import { Pool, PoolConfig } from 'pg';
import { logger } from './logger';
import config from './config';

let pool: Pool;

export function getDatabasePool(): Pool {
  if (!pool) {
    const poolConfig: PoolConfig = {
      connectionString: config.database.url,
      max: config.database.maxConnections,
      connectionTimeoutMillis: config.database.connectionTimeout,
      ssl: config.database.sslEnabled ? { rejectUnauthorized: false } : false,
      idleTimeoutMillis: 30000,
      statement_timeout: 10000,
      query_timeout: 10000,
    };

    pool = new Pool(poolConfig);

    pool.on('error', (err) => {
      logger.error('Database pool error', {
        error: err.message,
        stack: err.stack,
      });
    });

    pool.on('connect', (client) => {
      logger.debug('New database client connected', {
        totalCount: pool.totalCount,
        idleCount: pool.idleCount,
        waitingCount: pool.waitingCount,
      });
    });

    pool.on('remove', (client) => {
      logger.debug('Database client removed', {
        totalCount: pool.totalCount,
        idleCount: pool.idleCount,
        waitingCount: pool.waitingCount,
      });
    });
  }

  return pool;
}

export async function testDatabaseConnection(): Promise<boolean> {
  try {
    const pool = getDatabasePool();
    const client = await pool.connect();

    const result = await client.query('SELECT NOW() as current_time, version() as version');
    client.release();

    logger.info('Database connection successful', {
      currentTime: result.rows[0].current_time,
      version: result.rows[0].version,
    });

    return true;
  } catch (error) {
    logger.error('Database connection failed', {
      error: error.message,
      stack: error.stack,
    });
    return false;
  }
}

export async function closeDatabasePool(): Promise<void> {
  if (pool) {
    await pool.end();
    logger.info('Database pool closed');
  }
}