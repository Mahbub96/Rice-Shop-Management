import { Router } from 'express';
import { z } from 'zod';
import {
  counterpartyCreateSchema,
  counterpartyUpdateSchema,
  listSearchQuerySchema,
  uuidSchema,
  type ListSearchQuery,
} from '@amin/shared';
import type { Db } from '../../lib/prisma';
import { csrfCheck } from '../../middleware/csrf';
import { createRequireAuth } from '../../middleware/requireAuth';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate';
import { createBuyer, listBuyers, updateBuyer } from './buyers.service';

const idParams = z.object({ id: uuidSchema });

export function createBuyersRouter(prisma: Db): Router {
  const router = Router();
  const requireAuth = createRequireAuth(prisma);

  router.use(requireAuth);

  router.get('/', validateQuery(listSearchQuerySchema), async (_req, res, next) => {
    try {
      res.json(await listBuyers(prisma, res.locals.query as ListSearchQuery));
    } catch (err) {
      next(err);
    }
  });

  router.get('/:id/sales', validateParams(idParams), async (_req, res, next) => {
    try {
      const { id } = res.locals.params as { id: string };
      res.json(await prisma.sale.findMany({ where: { buyerId: id, deletedAt: null }, select: { id: true, receiptNo: true, date: true }, orderBy: { date: 'desc' } }));
    } catch (err) { next(err); }
  });

  router.post('/', csrfCheck, validateBody(counterpartyCreateSchema), async (req, res, next) => {
    try {
      const created = await createBuyer(prisma, req.auth!.user.id, req.body);
      res.status(201).json(created);
    } catch (err) {
      next(err);
    }
  });

  router.patch(
    '/:id',
    csrfCheck,
    validateParams(idParams),
    validateBody(counterpartyUpdateSchema),
    async (req, res, next) => {
      try {
        const { id } = res.locals.params as { id: string };
        res.json(await updateBuyer(prisma, req.auth!.user.id, id, req.body));
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
