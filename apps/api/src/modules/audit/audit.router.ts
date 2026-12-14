import { Router } from 'express';
import { createRequireAuth } from '../../middleware/requireAuth';
import { requireRole } from '../../middleware/requireRole';
import type { Db } from '../../lib/prisma';
export function createAuditRouter(prisma:Db){const r=Router();const auth=createRequireAuth(prisma);r.use(auth,requireRole('owner'));r.get('/',async(req,res,next)=>{try{const limit=Math.min(Number(req.query.limit??100),500);res.json(await prisma.changeLog.findMany({take:limit,orderBy:{at:'desc'},include:{user:{select:{id:true,name:true,role:true}}}}));}catch(e){next(e);}});return r;}
