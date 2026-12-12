import { Router } from 'express';
import { openingBalancesSchema } from '@amin/shared';
import type { Db } from '../../lib/prisma';
import { csrfCheck } from '../../middleware/csrf';
import { createRequireAuth } from '../../middleware/requireAuth';
import { requireRole } from '../../middleware/requireRole';
import { validateBody } from '../../middleware/validate';
import { getOpeningBalances, saveOpeningBalances } from './opening.service';

export function createOpeningRouter(prisma: Db): Router {
  const router = Router();
  const requireAuth = createRequireAuth(prisma);

  router.use(requireAuth, requireRole('owner'));

  router.get('/', async (_req, res, next) => {
    try {
      res.json(await getOpeningBalances(prisma));
    } catch (err) {
      next(err);
    }
  });

  router.post('/', csrfCheck, validateBody(openingBalancesSchema), async (req, res, next) => {
    try {
      res.json(await saveOpeningBalances(prisma, req.auth!.user.id, req.body));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
