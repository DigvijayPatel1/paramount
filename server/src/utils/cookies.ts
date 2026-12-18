import type { CookieOptions, Response } from 'express';
import { env, isProd } from '../config/env';
import type { TokenPair } from '../types';

const REFRESH_COOKIE_PATH = '/api/v1/auth'; // refresh token is only sent to auth routes

const base: CookieOptions = {
  httpOnly: true,
  secure: isProd || env.COOKIE_SAME_SITE === 'none',
  sameSite: env.COOKIE_SAME_SITE,
};

export const setAuthCookies = (res: Response, { accessToken, refreshToken }: TokenPair): void => {
  res.cookie('accessToken', accessToken, {
    ...base,
    path: '/',
    maxAge: env.ACCESS_TOKEN_TTL_MINUTES * 60 * 1000,
  });
  res.cookie('refreshToken', refreshToken, {
    ...base,
    path: REFRESH_COOKIE_PATH,
    maxAge: env.REFRESH_TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000,
  });
};

export const clearAuthCookies = (res: Response): void => {
  res.clearCookie('accessToken', { ...base, path: '/' });
  res.clearCookie('refreshToken', { ...base, path: REFRESH_COOKIE_PATH });
};