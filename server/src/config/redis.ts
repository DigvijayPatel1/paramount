import Redis from 'ioredis';
import { env } from './env';

export const redis = env.REDIS_URL
  ? new Redis(env.REDIS_URL, {
      maxRetriesPerRequest: 3,
      enableReadyCheck: false,
      connectTimeout: 5000,
      commandTimeout: 2000, // a slow Redis must never hang a request
      tls: env.REDIS_URL.startsWith('rediss://') ? {} : undefined,
    })
  : null;

if (redis) {
  redis.on('error', (err) => console.error('Redis error:', err.message));
}