import { Router } from 'express';
import { z } from 'zod';
import { createUserSchema, resetPasswordSchema, updateUserSchema, uuidSchema } from '@amin/shared';
import type { Db } from '../../lib/prisma';
import { csrfCheck } from '../../middleware/csrf';
import { createRequireAuth } from '../../middleware/requireAuth';
import { requireRole } from '../../middleware/requireRole';
import { validateBody, validateParams } from '../../middleware/validate';
import { createUser, listUsers, resetUserPassword, updateUser } from './users.service';

const idParamsSchema = z.object({ id: uuidSchema });

export function createUsersRouter(prisma: Db): Router {
  const router = Router();
  const requireAuth = createRequireAuth(prisma);

  router.use(requireAuth, requireRole('owner'));

  router.get('/', async (_req, res, next) => {
    try {
      res.json(await listUsers(prisma));
    } catch (err) {
      next(err);
    }
  });

  router.post('/', csrfCheck, validateBody(createUserSchema), async (req, res, next) => {
    try {
      const created = await createUser(prisma, req.auth!.user.id, req.body);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/:id',
    csrfCheck,
    validateParams(idParamsSchema),
    validateBody(updateUserSchema),
    async (req, res, next) => {
      try {
        const { id } = res.locals.params as { id: string };
        const updated = await updateUser(prisma, req.auth!.user.id, id, req.body);
        res.json(updated);
      } catch (err) {
        next(err);
      }
    },
  );

  router.post(
    '/:id/reset-password',
    csrfCheck,
    validateParams(idParamsSchema),
    validateBody(resetPasswordSchema),
    async (req, res, next) => {
      try {
        const { id } = res.locals.params as { id: string };
        await resetUserPassword(prisma, req.auth!.user.id, id, req.body);
        res.status(204).end();
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
