import { Router } from 'express';
import { purchaseSchema } from '@amin/shared';
import type { Db } from '../../lib/prisma';
import { csrfCheck } from '../../middleware/csrf';
import { createRequireAuth } from '../../middleware/requireAuth';
import { validateBody } from '../../middleware/validate';
import { createPurchase } from './purchases.service';
import { deleteEntry, restoreEntry } from '../audit/corrections.service';
import { requireRole } from '../../middleware/requireRole';
import { uuidSchema } from '@amin/shared';
import { z } from 'zod';
export function createPurchasesRouter(prisma: Db): Router {
  const r = Router(); const auth = createRequireAuth(prisma); r.use(auth);
  r.post('/', csrfCheck, validateBody(purchaseSchema), async (req,res,next)=>{ try { res.status(201).json(await createPurchase(prisma, req.auth!.user.id, req.body, req.get('Idempotency-Key'))); } catch(e){ next(e); } });
  r.delete('/:id', requireRole('owner'), csrfCheck, async (req,res,next)=>{ try { const {id}=z.object({id:uuidSchema}).parse(req.params); res.json(await deleteEntry(prisma, req.auth!.user.id, 'owner', 'purchases', id)); } catch(e){ next(e); } });
  r.post('/:id/restore', requireRole('owner'), csrfCheck, async (req,res,next)=>{ try { const {id}=z.object({id:uuidSchema}).parse(req.params); res.json(await restoreEntry(prisma, req.auth!.user.id, 'purchases', id)); } catch(e){ next(e); } });
  return r;
}
