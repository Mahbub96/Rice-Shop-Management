import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { changePasswordSchema, ERROR_CODES, loginSchema } from '@amin/shared';
import type { Env } from '../../config/env';
import { clearSessionCookies, setSessionCookies } from '../../lib/cookies';
import type { Db } from '../../lib/prisma';
import { csrfCheck } from '../../middleware/csrf';
import { createRequireAuth } from '../../middleware/requireAuth';
import { validateBody } from '../../middleware/validate';
import { changeOwnPassword, login, logout } from './auth.service';

export function createAuthRouter(prisma: Db, env: Env): Router {
  const router = Router();
  const requireAuth = createRequireAuth(prisma);

  const loginLimiter = rateLimit({
    windowMs: 60 * 1000,
    limit: env.NODE_ENV === 'test' ? 100 : 10,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMITED',
        message: ERROR_CODES.RATE_LIMITED.message,
      },
    },
  });

  router.post('/login', loginLimiter, validateBody(loginSchema), async (req, res, next) => {
    try {
      const { me, sessionToken } = await login(prisma, env, req.body, req.get('user-agent'));
      setSessionCookies(res, env, sessionToken, me.csrfToken);
      res.json(me);
    } catch (err) {
      next(err);
    }
  });

  router.post('/logout', requireAuth, csrfCheck, async (req, res, next) => {
    try {
      await logout(prisma, req.auth!.sessionId);
      clearSessionCookies(res, env);
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  });

  router.get('/me', requireAuth, (req, res) => {
    res.json({
      user: req.auth!.user,
      csrfToken: req.auth!.csrfToken,
    });
  });

  router.post(
    '/password',
    requireAuth,
    csrfCheck,
    validateBody(changePasswordSchema),
    async (req, res, next) => {
      try {
        await changeOwnPassword(prisma, req.auth!.user.id, req.auth!.sessionId, req.body);
        res.status(204).end();
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
