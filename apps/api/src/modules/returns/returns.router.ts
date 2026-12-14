import { Router } from 'express';
import { returnSchema } from '@amin/shared';
import type { Db } from '../../lib/prisma';
import { createRequireAuth } from '../../middleware/requireAuth';
import { csrfCheck } from '../../middleware/csrf';
import { validateBody } from '../../middleware/validate';
import { createReturn } from './returns.service';
export function createReturnsRouter(prisma:Db){const r=Router();const auth=createRequireAuth(prisma);r.use(auth);r.post('/',csrfCheck,validateBody(returnSchema),async(req,res,next)=>{try{res.status(201).json(await createReturn(prisma,req.auth!.user.id,req.body));}catch(e){next(e);}});return r;}
