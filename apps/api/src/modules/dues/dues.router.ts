import { Router } from 'express';
import { createRequireAuth } from '../../middleware/requireAuth';
import type { Db } from '../../lib/prisma';
export function createDuesRouter(prisma: Db): Router {
  const r=Router(); const auth=createRequireAuth(prisma); r.use(auth);
  r.get('/buyers',async(_req,res,next)=>{try{const rows=await prisma.buyer.findMany({where:{active:true},include:{sales:{where:{deletedAt:null},include:{lines:true,allocations:{where:{deletedAt:null}}},orderBy:{date:'asc'}}}});res.json(rows.map(b=>{let due=0n;let oldest:string|null=null;for(const s of b.sales){const total=s.kind==='opening'?s.openingAmount:s.lines.reduce((n,l)=>n+BigInt(l.bags)*l.unitPrice,0n)-s.discount+s.deliveryCharge;const left=total-s.allocations.reduce((n,a)=>n+a.amount,0n);if(left>0n){due+=left;oldest??=s.date.toISOString().slice(0,10);}}return {buyerId:b.id,name:b.name,phone:b.phone,due:Number(due),oldestDate:oldest};}));}catch(e){next(e);}});
  r.get('/parties',async(_req,res,next)=>{try{const rows=await prisma.party.findMany({where:{active:true},include:{purchases:{where:{deletedAt:null},include:{lines:true,allocations:{where:{deletedAt:null}}},orderBy:{date:'asc'}}}});res.json(rows.map(p=>{let due=0n;let oldest:string|null=null;for(const x of p.purchases){const total=x.kind==='opening'?x.openingAmount:x.lines.reduce((n,l)=>n+BigInt(l.bags)*l.unitPrice,0n);const left=total-x.allocations.reduce((n,a)=>n+a.amount,0n);if(left>0n){due+=left;oldest??=x.date.toISOString().slice(0,10);}}return {partyId:p.id,name:p.name,phone:p.phone,due:Number(due),oldestDate:oldest};}));}catch(e){next(e);}});
  return r;
}
