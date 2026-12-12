import { Router } from 'express';
import type { Db } from '../../lib/prisma';
import { createRequireAuth } from '../../middleware/requireAuth';
import { getStockSummary } from './stock.service';

export function createStockRouter(prisma: Db): Router {
  const router = Router();
  const requireAuth = createRequireAuth(prisma);

  router.get('/', requireAuth, async (_req, res, next) => {
    try {
      res.json(await getStockSummary(prisma));
    } catch (err) {
      next(err);
    }
  });

  return router;
}
