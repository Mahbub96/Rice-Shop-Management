import type { NextFunction, Request, Response } from 'express';
import type { Role } from '@amin/shared';
import { AppError } from '../lib/errors';

export function requireRole(...roles: Role[]) {
  return function roleGuard(req: Request, _res: Response, next: NextFunction): void {
    if (!req.auth) {
      next(new AppError('UNAUTHENTICATED'));
      return;
    }
    if (!roles.includes(req.auth.user.role)) {
      next(new AppError('FORBIDDEN'));
      return;
    }
    next();
  };
}
