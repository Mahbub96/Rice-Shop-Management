import { Router } from 'express';
import { purchaseSchema } from '@amin/shared';
import type { Db } from '../../lib/prisma';
import { csrfCheck } from '../../middleware/csrf';
import { createRequireAuth } from '../../middleware/requireAuth';
import { validateBody } from '../../middleware/validate';
import { createPurchase } from './purchases.service';
export function createPurchasesRouter(prisma: Db): Router {
  const r = Router(); const auth = createRequireAuth(prisma); r.use(auth);
  r.post('/', csrfCheck, validateBody(purchaseSchema), async (req,res,next)=>{ try { res.status(201).json(await createPurchase(prisma, req.auth!.user.id, req.body, req.get('Idempotency-Key'))); } catch(e){ next(e); } });
  return r;
}
