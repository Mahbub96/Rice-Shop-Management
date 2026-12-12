import { Router } from 'express';
import { updateSettingsSchema } from '@amin/shared';
import type { Db } from '../../lib/prisma';
import { csrfCheck } from '../../middleware/csrf';
import { createRequireAuth } from '../../middleware/requireAuth';
import { requireRole } from '../../middleware/requireRole';
import { validateBody } from '../../middleware/validate';
import { getSettings, updateSettings } from './settings.service';

export function createSettingsRouter(prisma: Db): Router {
  const router = Router();
  const requireAuth = createRequireAuth(prisma);

  router.get('/', requireAuth, async (_req, res, next) => {
    try {
      res.json(await getSettings(prisma));
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/',
    requireAuth,
    requireRole('owner'),
    csrfCheck,
    validateBody(updateSettingsSchema),
    async (req, res, next) => {
      try {
        res.json(await updateSettings(prisma, req.auth!.user.id, req.body));
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
