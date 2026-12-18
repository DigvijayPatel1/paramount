import type { RequestHandler } from 'express';
import type { Role } from '../generated/prisma';
import { AppError } from '../utils/AppError';
import { verifyAccessToken } from '../utils/jwt';

/** Stateless: verifies the JWT only, no DB hit per request. */
export const authenticate: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization;
  const token =
    (req.cookies?.accessToken as string | undefined) ??
    (header?.startsWith('Bearer ') ? header.slice(7) : undefined);

  if (!token) return next(new AppError('Authentication required', 401));

  try {
    req.user = verifyAccessToken(token);
    next();
  } catch {
    next(new AppError('Invalid or expired token', 401));
  }
};

export const authorize =
  (...roles: Role[]): RequestHandler =>
  (req, _res, next) => {
    if (!req.user) return next(new AppError('Authentication required', 401));
    if (!roles.includes(req.user.role)) return next(new AppError('Forbidden', 403));
    next();
  };