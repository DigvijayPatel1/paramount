import { redis } from '../config/redis';

/**
 * Every method swallows Redis errors: cache is an optimisation, never a dependency.
 * Invalidation uses a per-namespace version counter instead of KEYS/SCAN.
 */
export class CacheService {
  static async getJson<T>(key: string): Promise<T | null> {
    if (!redis) return null;
    try {
      const raw = await redis.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch (err) {
      console.error('Cache get failed:', (err as Error).message);
      return null;
    }
  }

  static async setJson(key: string, value: unknown, ttlSeconds: number): Promise<void> {
    if (!redis) return;
    try {
      // small jitter avoids many keys expiring in the same instant
      const ttl = ttlSeconds + Math.floor(Math.random() * 10);
      await redis.set(key, JSON.stringify(value), 'EX', ttl);
    } catch (err) {
      console.error('Cache set failed:', (err as Error).message);
    }
  }

  static async getVersion(namespace: string): Promise<string> {
    if (!redis) return '0';
    try {
      return (await redis.get(`cache:ver:${namespace}`)) ?? '0';
    } catch {
      return '0';
    }
  }

  static async bumpVersion(namespace: string): Promise<void> {
    if (!redis) return;
    try {
      await redis.incr(`cache:ver:${namespace}`);
    } catch (err) {
      console.error('Cache invalidate failed:', (err as Error).message);
    }
  }
}