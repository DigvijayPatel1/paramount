import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import type { AuthPayload } from '../types';

const toPayload = (decoded: unknown): AuthPayload => {
  const d = decoded as Partial<AuthPayload> | undefined;
  if (!d || typeof d.id !== 'string' || (d.role !== 'USER' && d.role !== 'ADMIN')) {
    throw new Error('Malformed token payload');
  }
  return { id: d.id, role: d.role };
};

export const signAccessToken = (payload: AuthPayload): string =>
  jwt.sign({ id: payload.id, role: payload.role }, env.JWT_ACCESS_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.ACCESS_TOKEN_TTL_MINUTES * 60,
  });

export const signRefreshToken = (payload: AuthPayload): string =>
  jwt.sign({ id: payload.id, role: payload.role }, env.JWT_REFRESH_SECRET, {
    algorithm: 'HS256',
    expiresIn: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60,
    jwtid: crypto.randomUUID(), // guarantees a unique token (and unique tokenHash) every time
  });

export const verifyAccessToken = (token: string): AuthPayload =>
  toPayload(jwt.verify(token, env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] }));

export const verifyRefreshToken = (token: string): AuthPayload =>
  toPayload(jwt.verify(token, env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] }));