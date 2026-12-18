import rateLimit from 'express-rate-limit';
import { RedisStore, type RedisReply } from 'rate-limit-redis';
import { redis } from '../config/redis';

const createStore = (prefix: string) => {
  if (!redis) return undefined; // dev fallback: in-memory
  const client = redis;
  return new RedisStore({
    prefix: `rl:${prefix}:`,
    sendCommand: (command: string, ...args: string[]) =>
      client.call(command, ...args) as Promise<RedisReply>,
  });
};

const common = {
  standardHeaders: true,
  legacyHeaders: false,
  passOnStoreError: true, // if Redis is down, let requests through instead of 500
} as const;

export const globalLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 300,
  store: createStore('global'),
  message: { success: false, message: 'Too many requests. Please try again shortly.' },
});

// Counts only failed attempts: many students share one campus IP.
export const authLimiter = rateLimit({
  ...common,
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skipSuccessfulRequests: true,
  store: createStore('auth'),
  message: { success: false, message: 'Too many login/signup attempts. Try again in 15 minutes.' },
});

// Keyed by USER ID (not IP) so students on the same campus network don't block each other.
// Must run after `authenticate`.
export const applyLimiter = rateLimit({
  ...common,
  windowMs: 60 * 60 * 1000,
  limit: 25,
  keyGenerator: (req) => req.user?.id ?? 'anonymous',
  store: createStore('apply'),
  message: { success: false, message: 'Hourly job application limit reached.' },
});