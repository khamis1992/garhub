import { createClient, RedisClientType } from 'redis';
import { logger } from './logger';
import config from './config';

let client: RedisClientType;

export async function getRedisClient(): Promise<RedisClientType> {
  if (!client) {
    client = createClient({
      url: config.redis.url,
      password: config.redis.password,
      socket: {
        tls: config.redis.sslEnabled,
        reconnectStrategy: (retries) => {
          if (retries > 10) {
            logger.error('Redis reconnection failed after 10 attempts');
            return new Error('Redis reconnection failed');
          }
          return Math.min(retries * 50, 1000);
        },
      },
    });

    client.on('error', (err) => {
      logger.error('Redis client error', {
        error: err.message,
        stack: err.stack,
      });
    });

    client.on('connect', () => {
      logger.info('Redis client connected');
    });

    client.on('reconnecting', () => {
      logger.info('Redis client reconnecting');
    });

    client.on('ready', () => {
      logger.info('Redis client ready');
    });

    await client.connect();
  }

  return client;
}

export async function testRedisConnection(): Promise<boolean> {
  try {
    const client = await getRedisClient();
    const result = await client.ping();

    logger.info('Redis connection successful', { ping: result });
    return true;
  } catch (error) {
    logger.error('Redis connection failed', {
      error: error.message,
      stack: error.stack,
    });
    return false;
  }
}

export async function closeRedisClient(): Promise<void> {
  if (client) {
    await client.quit();
    logger.info('Redis client closed');
  }
}

// Cache utilities
export class CacheService {
  private client: RedisClientType;

  constructor(client: RedisClientType) {
    this.client = client;
  }

  async set(key: string, value: any, ttl?: number): Promise<void> {
    try {
      const serializedValue = JSON.stringify(value);
      if (ttl) {
        await this.client.setEx(key, ttl, serializedValue);
      } else {
        await this.client.set(key, serializedValue);
      }
    } catch (error) {
      logger.error('Cache set error', { key, error: error.message });
    }
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.client.get(key);
      if (value) {
        return JSON.parse(value) as T;
      }
      return null;
    } catch (error) {
      logger.error('Cache get error', { key, error: error.message });
      return null;
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch (error) {
      logger.error('Cache delete error', { key, error: error.message });
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      const result = await this.client.exists(key);
      return result === 1;
    } catch (error) {
      logger.error('Cache exists error', { key, error: error.message });
      return false;
    }
  }

  async increment(key: string, amount: number = 1): Promise<number> {
    try {
      return await this.client.incrBy(key, amount);
    } catch (error) {
      logger.error('Cache increment error', { key, error: error.message });
      throw error;
    }
  }

  async expire(key: string, ttl: number): Promise<void> {
    try {
      await this.client.expire(key, ttl);
    } catch (error) {
      logger.error('Cache expire error', { key, error: error.message });
    }
  }

  // Inventory-specific cache keys
  getInventoryKey(tenantId: string, partId: string): string {
    return `${config.redis.keyPrefix}inventory:${tenantId}:${partId}`;
  }

  getListingKey(tenantId: string, listingId: string): string {
    return `${config.redis.keyPrefix}listing:${tenantId}:${listingId}`;
  }

  getLowStockKey(tenantId: string): string {
    return `${config.redis.keyPrefix}lowstock:${tenantId}`;
  }

  getBulkOperationKey(operationId: string): string {
    return `${config.redis.keyPrefix}bulk:${operationId}`;
  }

  getSearchCacheKey(query: string, filters: any): string {
    const filterHash = Buffer.from(JSON.stringify(filters)).toString('base64');
    return `${config.redis.keyPrefix}search:${query}:${filterHash}`;
  }
}

export async function getCacheService(): Promise<CacheService> {
  const client = await getRedisClient();
  return new CacheService(client);
}