import Redis from 'ioredis';
import { config } from '../config';
import { logger } from '../utils/logger';

let client: Redis | null = null;

function getClient(): Redis | null {
  if (client) return client;

  try {
    client = new Redis({
      host: config.redis.host,
      port: config.redis.port,
      password: config.redis.password,
      lazyConnect: true,
      enableOfflineQueue: false,
      retryStrategy: (times) => {
        if (times > 3) return null;
        return Math.min(times * 200, 1000);
      },
    });

    client.on('error', (err) => {
      logger.warn(`Redis error (non-fatal): ${err.message}`);
    });

    return client;
  } catch {
    logger.warn('Redis unavailable, running without cache');
    return null;
  }
}

export const cache = {
  async get<T>(key: string): Promise<T | null> {
    const c = getClient();
    if (!c) return null;
    try {
      const val = await c.get(key);
      return val ? (JSON.parse(val) as T) : null;
    } catch {
      return null;
    }
  },

  async set(key: string, value: unknown, ttlSeconds = 300): Promise<void> {
    const c = getClient();
    if (!c) return;
    try {
      await c.setex(key, ttlSeconds, JSON.stringify(value));
    } catch {
      // cache write failures are non-fatal
    }
  },

  async del(key: string): Promise<void> {
    const c = getClient();
    if (!c) return;
    try {
      await c.del(key);
    } catch {
      // non-fatal
    }
  },
};
