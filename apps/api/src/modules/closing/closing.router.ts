import { Router } from 'express';
import {
  closingSchema,
  dailySummaryQuerySchema,
  isoDateSchema,
  openingCashSchema,
} from '@amin/shared';
import { toPaisaNumber } from '../../lib/errors';
import type { Db } from '../../lib/prisma';
import { createRequireAuth } from '../../middleware/requireAuth';
import { requireRole } from '../../middleware/requireRole';
import { csrfCheck } from '../../middleware/csrf';
import { validateBody, validateQuery } from '../../middleware/validate';
import { closeDay, dailySummary, reopenDay, setOpeningCash } from './closing.service';
export function createClosingRouter(prisma: Db) {
  const r = Router();
  const auth = createRequireAuth(prisma);
  r.use(auth);
  r.get('/daily', validateQuery(dailySummaryQuerySchema), async (_req, res, next) => {
    try {
      const dateText = (res.locals.query as { date: string }).date;
      const date = new Date(dateText + 'T00:00:00Z');
      const [summary, openingCash, closing] = await prisma.$transaction(
        async (tx) =>
          Promise.all([
            dailySummary(tx, dateText),
            tx.cashOpening.findFirst({ select: { id: true } }),
            tx.cashClosing.findUnique({ where: { date } }),
          ]),
        { isolationLevel: 'RepeatableRead' },
      );
      res.json({
        ...summary,
        hasOpeningCash: Boolean(openingCash),
        closing: closing && {
          reopened: closing.reopened,
          reviewRequired: closing.reviewRequired,
          expected: toPaisaNumber(closing.expected),
          counted: toPaisaNumber(closing.counted),
          difference: toPaisaNumber(closing.difference),
        },
      });
    } catch (e) {
      next(e);
    }
  });
  r.post(
    '/opening-cash',
    requireRole('owner'),
    csrfCheck,
    validateBody(openingCashSchema),
    async (req, res, next) => {
      try {
        await setOpeningCash(prisma, req.auth!.user.id, req.body);
        res.sendStatus(204);
      } catch (e) {
        next(e);
      }
    },
  );
  r.post('/', csrfCheck, validateBody(closingSchema), async (req, res, next) => {
    try {
      res
        .status(201)
        .json(await closeDay(prisma, req.auth!.user.id, req.body, req.auth!.user.role));
    } catch (e) {
      next(e);
    }
  });
  r.post('/:date/reopen', requireRole('owner'), csrfCheck, async (req, res, next) => {
    try {
      await reopenDay(prisma, req.auth!.user.id, isoDateSchema.parse(req.params.date));
      res.sendStatus(204);
    } catch (e) {
      next(e);
    }
  });
  return r;
}
