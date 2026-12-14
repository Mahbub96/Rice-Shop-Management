import { Router } from 'express';
import { z } from 'zod';
import { uuidSchema, isoDateSchema } from '@amin/shared';
import type { Db } from '../../lib/prisma';
import { createRequireAuth } from '../../middleware/requireAuth';
import { requireRole } from '../../middleware/requireRole';
import { getProfitReport } from './profit.service';

const query = z.object({ from: isoDateSchema, to: isoDateSchema, item: uuidSchema.optional() });
export function createReportsRouter(prisma: Db) { const r = Router(); r.use(createRequireAuth(prisma), requireRole('owner')); r.get('/profit', async (req, res, next) => { try { const q = query.parse(req.query); res.json(await getProfitReport(prisma, q.from, q.to, q.item)); } catch (e) { next(e); } }); return r; }
