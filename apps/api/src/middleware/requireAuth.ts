import type { NextFunction, Request, Response } from 'express';
import type { UserDto } from '@amin/shared';
import type { Db } from '../lib/prisma';
import { hashSessionToken, SESSION_COOKIE_NAME } from '../lib/cookies';
import { AppError } from '../lib/errors';

export interface AuthContext {
  user: UserDto;
  sessionId: string;
  csrfToken: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

const LAST_SEEN_THROTTLE_MS = 5 * 60 * 1000;

export function createRequireAuth(prisma: Db) {
  return async function requireAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
    try {
      const token = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
      if (!token) {
        next(new AppError('UNAUTHENTICATED'));
        return;
      }

      const tokenHash = hashSessionToken(token);
      const session = await prisma.session.findUnique({
        where: { tokenHash },
        include: { user: true },
      });

      if (!session || session.expiresAt.getTime() <= Date.now()) {
        if (session) {
          await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
        }
        next(new AppError('UNAUTHENTICATED'));
        return;
      }

      if (!session.user.active) {
        next(new AppError('ACCOUNT_INACTIVE'));
        return;
      }

      if (Date.now() - session.lastSeenAt.getTime() > LAST_SEEN_THROTTLE_MS) {
        await prisma.session
          .update({
            where: { id: session.id },
            data: { lastSeenAt: new Date() },
          })
          .catch(() => undefined);
      }

      req.auth = {
        sessionId: session.id,
        csrfToken: session.csrfToken,
        user: {
          id: session.user.id,
          name: session.user.name,
          phone: session.user.phone,
          email: session.user.email,
          role: session.user.role,
          active: session.user.active,
        },
      };

      next();
    } catch (err) {
      next(err);
    }
  };
}
