import { Router } from 'express';
import type { NextFunction, Request, Response } from 'express';
import type { Db } from '../../lib/prisma';
import { createRequireAuth } from '../../middleware/requireAuth';
import { getStockSummary } from './stock.service';
import { stockAdjustmentSchema } from '@amin/shared';
import { csrfCheck } from '../../middleware/csrf';
import { validateBody } from '../../middleware/validate';
import { createAdjustment } from './adjustment.service';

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
  const saveAdjustment = async (req: Request, res: Response, next: NextFunction) => { try { res.status(201).json(await createAdjustment(prisma, req.auth!.user.id, req.body)); } catch (e) { next(e); } };
  router.post('/adjustments', requireAuth, csrfCheck, validateBody(stockAdjustmentSchema), saveAdjustment);
  router.post('/', requireAuth, csrfCheck, validateBody(stockAdjustmentSchema), saveAdjustment);

  return router;
}
