import { Router } from 'express';
import { closingSchema, dailySummaryQuerySchema, openingCashSchema } from '@amin/shared';
import type { Db } from '../../lib/prisma';
import { createRequireAuth } from '../../middleware/requireAuth';
import { requireRole } from '../../middleware/requireRole';
import { csrfCheck } from '../../middleware/csrf';
import { validateBody, validateQuery } from '../../middleware/validate';
import { closeDay, dailySummary, reopenDay, setOpeningCash } from './closing.service';
export function createClosingRouter(prisma:Db){const r=Router();const auth=createRequireAuth(prisma);r.use(auth);r.get('/daily',validateQuery(dailySummaryQuerySchema),async(req,res,next)=>{try{res.json(await dailySummary(prisma,(res.locals.query as {date:string}).date));}catch(e){next(e);}});r.post('/opening-cash',requireRole('owner'),csrfCheck,validateBody(openingCashSchema),async(req,res,next)=>{try{res.status(201).json(await setOpeningCash(prisma,req.auth!.user.id,req.body));}catch(e){next(e);}});r.post('/',csrfCheck,validateBody(closingSchema),async(req,res,next)=>{try{res.status(201).json(await closeDay(prisma,req.auth!.user.id,req.body));}catch(e){next(e);}});r.post('/:date/reopen',requireRole('owner'),csrfCheck,async(req,res,next)=>{try{res.json(await reopenDay(prisma,req.auth!.user.id,req.params.date));}catch(e){next(e);}});return r;}
