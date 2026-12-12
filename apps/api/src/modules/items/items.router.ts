import { Router } from 'express';
import { z } from 'zod';
import {
  changeItemPriceSchema,
  createItemSchema,
  listSearchQuerySchema,
  updateItemSchema,
  uuidSchema,
  type ListSearchQuery,
} from '@amin/shared';
import type { Db } from '../../lib/prisma';
import { csrfCheck } from '../../middleware/csrf';
import { createRequireAuth } from '../../middleware/requireAuth';
import { requireRole } from '../../middleware/requireRole';
import { validateBody, validateParams, validateQuery } from '../../middleware/validate';
import { changeItemPrice, createItem, listItems, updateItem } from './items.service';

const idParams = z.object({ id: uuidSchema });

export function createItemsRouter(prisma: Db): Router {
  const router = Router();
  const requireAuth = createRequireAuth(prisma);

  router.get('/', requireAuth, validateQuery(listSearchQuerySchema), async (_req, res, next) => {
    try {
      const q = res.locals.query as ListSearchQuery;
      res.json(await listItems(prisma, q));
    } catch (err) {
      next(err);
    }
  });

  router.post(
    '/',
    requireAuth,
    requireRole('owner'),
    csrfCheck,
    validateBody(createItemSchema),
    async (req, res, next) => {
      try {
        const created = await createItem(prisma, req.auth!.user.id, req.body);
        res.status(201).json(created);
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/:id',
    requireAuth,
    requireRole('owner'),
    csrfCheck,
    validateParams(idParams),
    validateBody(updateItemSchema),
    async (req, res, next) => {
      try {
        const { id } = res.locals.params as { id: string };
        res.json(await updateItem(prisma, req.auth!.user.id, id, req.body));
      } catch (err) {
        next(err);
      }
    },
  );

  router.patch(
    '/:id/price',
    requireAuth,
    requireRole('owner'),
    csrfCheck,
    validateParams(idParams),
    validateBody(changeItemPriceSchema),
    async (req, res, next) => {
      try {
        const { id } = res.locals.params as { id: string };
        res.json(await changeItemPrice(prisma, req.auth!.user.id, id, req.body));
      } catch (err) {
        next(err);
      }
    },
  );

  return router;
}
