import { Router } from 'express';
import { returnSchema } from '@amin/shared';
import type { Db } from '../../lib/prisma';
import { createRequireAuth } from '../../middleware/requireAuth';
import { csrfCheck } from '../../middleware/csrf';
import { validateBody } from '../../middleware/validate';
import { createReturn } from './returns.service';
import { deleteEntry, restoreEntry } from '../audit/corrections.service';
import { requireRole } from '../../middleware/requireRole';
import { uuidSchema } from '@amin/shared';
import { z } from 'zod';
export function createReturnsRouter(prisma:Db){const r=Router();const auth=createRequireAuth(prisma);r.use(auth);r.post('/',csrfCheck,validateBody(returnSchema),async(req,res,next)=>{try{res.status(201).json(await createReturn(prisma,req.auth!.user.id,req.body));}catch(e){next(e);}});r.delete('/:id',requireRole('owner'),csrfCheck,async(req,res,next)=>{try{const {id}=z.object({id:uuidSchema}).parse(req.params);res.json(await deleteEntry(prisma,req.auth!.user.id,'owner','returns',id));}catch(e){next(e);}});r.post('/:id/restore',requireRole('owner'),csrfCheck,async(req,res,next)=>{try{const {id}=z.object({id:uuidSchema}).parse(req.params);res.json(await restoreEntry(prisma,req.auth!.user.id,'returns',id));}catch(e){next(e);}});return r;}
