import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { AppError } from '../lib/errors';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function csrfCheck(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  if (!req.auth) {
    next(new AppError('UNAUTHENTICATED'));
    return;
  }

  const headerToken = req.get('x-csrf-token');
  if (!headerToken) {
    next(new AppError('CSRF'));
    return;
  }

  const expected = Buffer.from(req.auth.csrfToken, 'utf8');
  const received = Buffer.from(headerToken, 'utf8');
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
    next(new AppError('CSRF'));
    return;
  }

  next();
}
