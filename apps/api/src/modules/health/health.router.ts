import { Router } from 'express';
import type { HealthDto } from '@amin/shared';
import type { Db } from '../../lib/prisma';

export function createHealthRouter(prisma: Db, version: string): Router {
  const router = Router();

  router.get('/', async (_req, res) => {
    let dbUp = false;
    try {
      await prisma.$queryRaw`SELECT 1`;
      dbUp = true;
    } catch {
      // dbUp remains false
    }

    const payload: HealthDto = {
      status: dbUp ? 'ok' : 'degraded',
      db: dbUp ? 'up' : 'down',
      time: new Date().toISOString(),
      version,
    };

    res.status(dbUp ? 200 : 503).json(payload);
  });

  return router;
}
