import { createClient, RedisClientType } from 'redis';
import { RedisConfig } from '@types/index';

// Default Redis configuration
const defaultRedisConfig: RedisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
  password: process.env.REDIS_PASSWORD,
  db: parseInt(process.env.REDIS_DB || '0'),
  maxRetries: parseInt(process.env.REDIS_MAX_RETRIES || '3'),
  retryDelay: parseInt(process.env.REDIS_RETRY_DELAY || '1000'),
  keyPrefix: process.env.REDIS_KEY_PREFIX || 'garhub:',
};

// Create Redis client
export const createRedisClient = (config?: Partial<RedisConfig>): RedisClientType => {
  const finalConfig = { ...defaultRedisConfig, ...config };

  const client = createClient({
    socket: {
      host: finalConfig.host,
      port: finalConfig.port,
      reconnectStrategy: (retries) => {
        if (retries > finalConfig.maxRetries) {
          console.error('Redis reconnection failed after maximum retries');
          return false;
        }
        return Math.min(retries * finalConfig.retryDelay, 5000);
      },
    },
    password: finalConfig.password,
    database: finalConfig.db,
  });

  // Event listeners
  client.on('error', (error) => {
    console.error('Redis Client Error:', error);
  });

  client.on('connect', () => {
    console.log('Redis Client Connected');
  });

  client.on('ready', () => {
    console.log('Redis Client Ready');
  });

  client.on('end', () => {
    console.log('Redis Client Disconnected');
  });

  return client;
};

// Create default client instance
export const redisClient = createRedisClient();

// Cache helper class
export class CacheManager {
  private client: RedisClientType;
  private keyPrefix: string;

  constructor(client?: RedisClientType, keyPrefix?: string) {
    this.client = client || redisClient;
    this.keyPrefix = keyPrefix || 'garhub:';
  }

  // Connect to Redis
  async connect(): Promise<void> {
    if (!this.client.isOpen) {
      await this.client.connect();
    }
  }

  // Disconnect from Redis
  async disconnect(): Promise<void> {
    if (this.client.isOpen) {
      await this.client.disconnect();
    }
  }

  // Build cache key
  private buildKey(key: string): string {
    return `${this.keyPrefix}${key}`;
  }

  // Set value with expiration
  async set(key: string, value: any, ttl?: number): Promise<void> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    const serializedValue = JSON.stringify(value);

    if (ttl) {
      await this.client.setEx(cacheKey, ttl, serializedValue);
    } else {
      await this.client.set(cacheKey, serializedValue);
    }
  }

  // Get value
  async get<T = any>(key: string): Promise<T | null> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    const value = await this.client.get(cacheKey);

    if (!value) return null;

    try {
      return JSON.parse(value);
    } catch (error) {
      console.error('Failed to parse cached value:', error);
      return null;
    }
  }

  // Delete key
  async del(key: string): Promise<void> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    await this.client.del(cacheKey);
  }

  // Check if key exists
  async exists(key: string): Promise<boolean> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    const result = await this.client.exists(cacheKey);
    return result === 1;
  }

  // Set expiration
  async expire(key: string, ttl: number): Promise<void> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    await this.client.expire(cacheKey, ttl);
  }

  // Get TTL
  async ttl(key: string): Promise<number> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    return await this.client.ttl(cacheKey);
  }

  // Increment counter
  async incr(key: string): Promise<number> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    return await this.client.incr(cacheKey);
  }

  // Increment counter by amount
  async incrBy(key: string, amount: number): Promise<number> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    return await this.client.incrBy(cacheKey, amount);
  }

  // Add to set
  async sadd(key: string, ...members: string[]): Promise<number> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    return await this.client.sAdd(cacheKey, members);
  }

  // Remove from set
  async srem(key: string, ...members: string[]): Promise<number> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    return await this.client.sRem(cacheKey, members);
  }

  // Get set members
  async smembers(key: string): Promise<string[]> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    return await this.client.sMembers(cacheKey);
  }

  // Check if member in set
  async sismember(key: string, member: string): Promise<boolean> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    return await this.client.sIsMember(cacheKey, member);
  }

  // Add to sorted set
  async zadd(key: string, score: number, member: string): Promise<number> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    return await this.client.zAdd(cacheKey, { score, value: member });
  }

  // Get range from sorted set
  async zrange(key: string, start: number, stop: number, reverse?: boolean): Promise<string[]> {
    await this.connect();
    const cacheKey = this.buildKey(key);

    if (reverse) {
      return await this.client.zRevRange(cacheKey, start, stop);
    } else {
      return await this.client.zRange(cacheKey, start, stop);
    }
  }

  // Remove from sorted set
  async zrem(key: string, ...members: string[]): Promise<number> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    return await this.client.zRem(cacheKey, members);
  }

  // Hash set
  async hset(key: string, field: string, value: any): Promise<number> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    return await this.client.hSet(cacheKey, field, JSON.stringify(value));
  }

  // Hash get
  async hget<T = any>(key: string, field: string): Promise<T | null> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    const value = await this.client.hGet(cacheKey, field);

    if (!value) return null;

    try {
      return JSON.parse(value);
    } catch (error) {
      console.error('Failed to parse hash field value:', error);
      return null;
    }
  }

  // Hash get all
  async hgetall<T = any>(key: string): Promise<Record<string, T>> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    const hash = await this.client.hGetAll(cacheKey);

    const result: Record<string, T> = {};
    for (const [field, value] of Object.entries(hash)) {
      try {
        result[field] = JSON.parse(value);
      } catch (error) {
        console.error('Failed to parse hash field value:', error);
        result[field] = value as T;
      }
    }

    return result;
  }

  // Hash delete
  async hdel(key: string, ...fields: string[]): Promise<number> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    return await this.client.hDel(cacheKey, fields);
  }

  // List push
  async lpush(key: string, ...elements: string[]): Promise<number> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    return await this.client.lPush(cacheKey, elements);
  }

  // List pop
  async rpop(key: string): Promise<string | null> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    return await this.client.rPop(cacheKey);
  }

  // List range
  async lrange(key: string, start: number, stop: number): Promise<string[]> {
    await this.connect();
    const cacheKey = this.buildKey(key);
    return await this.client.lRange(cacheKey, start, stop);
  }

  // Clear cache by pattern
  async clearPattern(pattern: string): Promise<number> {
    await this.connect();
    const cachePattern = this.buildKey(pattern);
    const keys = await this.client.keys(cachePattern);

    if (keys.length === 0) return 0;

    return await this.client.del(keys);
  }

  // Health check
  async healthCheck(): Promise<{
    status: 'healthy' | 'unhealthy';
    info?: any;
  }> {
    try {
      await this.connect();
      const info = await this.client.info();
      return {
        status: 'healthy',
        info: this.parseRedisInfo(info),
      };
    } catch (error) {
      return {
        status: 'unhealthy',
      };
    }
  }

  // Parse Redis INFO command output
  private parseRedisInfo(info: string): Record<string, any> {
    const lines = info.split('\r\n');
    const parsed: Record<string, any> = {};

    for (const line of lines) {
      if (line.startsWith('#') || line === '') continue;

      const [key, value] = line.split(':');
      if (key && value) {
        // Try to parse as number
        const numValue = parseFloat(value);
        parsed[key] = isNaN(numValue) ? value : numValue;
      }
    }

    return parsed;
  }
}

// Export default cache manager instance
export const cache = new CacheManager();

// Specific cache managers for different use cases
export const sessionCache = new CacheManager(redisClient, 'garhub:session:');
export const searchCache = new CacheManager(redisClient, 'garhub:search:');
export const vinCache = new CacheManager(redisClient, 'garhub:vin:');
export const partsCache = new CacheManager(redisClient, 'garhub:parts:');

export default cache;