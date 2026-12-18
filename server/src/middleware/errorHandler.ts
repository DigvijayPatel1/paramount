import type { ErrorRequestHandler, RequestHandler, Response } from 'express';
import { MulterError } from 'multer';
import { ZodError } from 'zod';
import { Prisma } from '../generated/prisma';
import type { ApiErrorBody } from '../types';
import { AppError } from '../utils/AppError';
import { MAX_RESUME_BYTES } from '../utils/resumeFile';

const send = (res: Response, status: number, body: ApiErrorBody) => res.status(status).json(body);

export const notFound: RequestHandler = (_req, _res, next) => {
  next(new AppError('Route not found', 404));
};

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) {
    return send(res, 400, {
      success: false,
      message: 'Validation failed',
      errors: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }

  if (err instanceof MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return send(res, 413, {
        success: false,
        message: `Resume must be ${MAX_RESUME_BYTES / (1024 * 1024)} MB or smaller`,
      });
    }
    return send(res, 400, { success: false, message: 'Invalid file upload' });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') return send(res, 409, { success: false, message: 'Resource already exists' });
    if (err.code === 'P2025') return send(res, 404, { success: false, message: 'Resource not found' });
  }

  if (err instanceof AppError) {
    return send(res, err.statusCode, { success: false, message: err.message });
  }

  console.error('Unhandled error:', err);
  return send(res, 500, { success: false, message: 'Internal server error' });
};