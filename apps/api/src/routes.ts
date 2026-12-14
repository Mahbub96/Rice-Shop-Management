import { Router } from 'express';
import type { Env } from './config/env';
import type { Db } from './lib/prisma';
import { AppError } from './lib/errors';
import { createAuthRouter } from './modules/auth/auth.router';
import { createBuyersRouter } from './modules/buyers/buyers.router';
import { createHealthRouter } from './modules/health/health.router';
import { createItemsRouter } from './modules/items/items.router';
import { createOpeningRouter } from './modules/opening/opening.router';
import { createPartiesRouter } from './modules/parties/parties.router';
import { createSettingsRouter } from './modules/settings/settings.router';
import { createStockRouter } from './modules/stock/stock.router';
import { createUsersRouter } from './modules/users/users.router';
import { createPurchasesRouter } from './modules/purchases/purchases.router';
import { createSalesRouter } from './modules/sales/sales.router';
import { createPaymentsRouter } from './modules/payments/payments.router';
import { createDuesRouter } from './modules/dues/dues.router';
import { createReturnsRouter } from './modules/returns/returns.router';
import { createClosingRouter } from './modules/closing/closing.router';
import { createLedgersRouter } from './modules/ledgers/ledgers.router';
import { createAuditRouter } from './modules/audit/audit.router';
import { createReportsRouter } from './modules/reports/reports.router';

export function createApiRouter(prisma: Db, env: Env, version: string): Router {
  const router = Router();

  router.use('/health', createHealthRouter(prisma, version));
  router.use('/auth', createAuthRouter(prisma, env));
  router.use('/users', createUsersRouter(prisma));
  router.use('/settings', createSettingsRouter(prisma));
  router.use('/items', createItemsRouter(prisma));
  router.use('/buyers', createBuyersRouter(prisma));
  router.use('/parties', createPartiesRouter(prisma));
  router.use('/stock', createStockRouter(prisma));
  router.use('/stock-adjustments', createStockRouter(prisma));
  router.use('/opening-balances', createOpeningRouter(prisma));
  router.use('/purchases', createPurchasesRouter(prisma));
  router.use('/sales', createSalesRouter(prisma));
  router.use('/payments', createPaymentsRouter(prisma));
  router.use('/dues', createDuesRouter(prisma));
  router.use('/returns', createReturnsRouter(prisma));
  router.use('/closings', createClosingRouter(prisma));
  router.use('/summary', createClosingRouter(prisma));
  router.use('/ledgers', createLedgersRouter(prisma));
  router.use('/audit-log', createAuditRouter(prisma));
  router.use('/reports', createReportsRouter(prisma));

  router.use((_req, _res, next) => {
    next(new AppError('NOT_FOUND'));
  });

  return router;
}
