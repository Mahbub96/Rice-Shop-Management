import { Router } from 'express';
import { createRequireAuth } from '../../middleware/requireAuth';
import { requireRole } from '../../middleware/requireRole';
import type { Db } from '../../lib/prisma';
import { csrfCheck } from '../../middleware/csrf';
import { z } from 'zod';
import { deleteEntry, restoreEntry } from './corrections.service';
import { runConsistencyCheck } from './consistency.service';
const entitySchema=z.enum(['sales','purchases','payments','returns','adjustments']);
const paramsSchema=z.object({entity:entitySchema,id:z.uuid()});
export function createAuditRouter(prisma:Db){const r=Router();const auth=createRequireAuth(prisma);r.use(auth,requireRole('owner'));r.get('/',async(req,res,next)=>{try{const limit=Math.min(Number(req.query.limit??100),500);const where={...(typeof req.query.userId==='string'?{userId:req.query.userId}:{}),...(typeof req.query.table==='string'?{tableName:req.query.table}:{})};res.json(await prisma.changeLog.findMany({where,take:limit,orderBy:{at:'desc'},include:{user:{select:{id:true,name:true,role:true}}}}));}catch(e){next(e);}});r.get('/consistency',async(_req,res,next)=>{try{res.json(await runConsistencyCheck(prisma));}catch(e){next(e);}});r.delete('/:entity/:id',csrfCheck,async(req,res,next)=>{try{const p=paramsSchema.parse(req.params);res.json(await deleteEntry(prisma,req.auth!.user.id,'owner',p.entity,p.id));}catch(e){next(e);}});r.post('/:entity/:id/restore',csrfCheck,async(req,res,next)=>{try{const p=paramsSchema.parse(req.params);res.json(await restoreEntry(prisma,req.auth!.user.id,p.entity,p.id));}catch(e){next(e);}});return r;}
