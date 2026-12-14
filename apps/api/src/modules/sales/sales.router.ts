import { Router } from 'express';
import { saleSchema, uuidSchema } from '@amin/shared';
import { z } from 'zod';
import type { Db } from '../../lib/prisma';
import { csrfCheck } from '../../middleware/csrf';
import { createRequireAuth } from '../../middleware/requireAuth';
import { validateBody, validateParams } from '../../middleware/validate';
import { createSale, getReceipt } from './sales.service';
export function createSalesRouter(prisma: Db): Router {
  const r = Router(); const auth = createRequireAuth(prisma); r.use(auth);
  r.post('/', csrfCheck, validateBody(saleSchema), async (req,res,next)=>{ try { res.status(201).json(await createSale(prisma, req.auth!.user.id, req.auth!.user.role, req.body, req.get('Idempotency-Key'))); } catch(e){ next(e); } });
  r.get('/:id/receipt', validateParams(z.object({ id: uuidSchema })), async (_req,res,next)=>{ try { res.json(await getReceipt(prisma, (res.locals.params as {id:string}).id)); } catch(e){ next(e); } });
  return r;
}
