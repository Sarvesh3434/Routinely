import type { NextFunction, Request, Response } from 'express';
import type { ZodType } from 'zod';
import { HttpError } from '../services/authService';
import { verifyAccessToken } from '../utils/crypto';

export interface AuthenticatedRequest extends Request {
  auth?: {
    userId: string;
    email: string;
  };
}

export function requireAuth(jwtAccessSecret: string) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      next(new HttpError(401, 'Missing or invalid Authorization header'));
      return;
    }

    const token = header.slice('Bearer '.length).trim();
    try {
      const payload = verifyAccessToken(token, jwtAccessSecret);
      // Never trust client-supplied user IDs; derive identity strictly from verified token.
      req.auth = {
        userId: payload.sub,
        email: payload.email,
      };
      next();
    } catch {
      next(new HttpError(401, 'Invalid or expired access token'));
    }
  };
}

export function validateBody<T>(schema: ZodType<T>) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      next(
        new HttpError(
          400,
          parsed.error.issues[0]?.message ?? 'Invalid request payload'
        )
      );
      return;
    }
    req.body = parsed.data;
    next();
  };
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
) {
  if (err instanceof HttpError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }

  const message =
    err instanceof Error ? err.message : 'Internal server error';
  res.status(500).json({ error: message });
}
