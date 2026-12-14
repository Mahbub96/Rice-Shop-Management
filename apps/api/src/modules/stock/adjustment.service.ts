import type { StockAdjustmentInput } from '@amin/shared';
import { AppError, toPaisaNumber } from '../../lib/errors';
import type { Db } from '../../lib/prisma';
import { recordChange } from '../audit/changeLog.service';
import { latestCost, takeFifo } from './fifo.engine';
import { assertDayOpen } from '../closing/guard';
import { randomUUID } from 'node:crypto';
const asDate=(v:string)=>new Date(`${v}T00:00:00.000Z`);
export async function createAdjustment(prisma: Db, actorId: string, input: StockAdjustmentInput) {
  return prisma.$transaction(async tx=>{
    await assertDayOpen(tx,asDate(input.date),'staff');
    const location=await tx.location.findFirst({where:{isDefault:true}}); if(!location) throw new AppError('NOT_FOUND');
    const date=asDate(input.date); const adjustmentId=randomUUID(); const item=await tx.item.findUnique({where:{id:input.itemId}}); if(!item||!item.active) throw new AppError('NOT_FOUND');
    if(input.bags<0){ const takes=await takeFifo(tx,input.itemId,-input.bags,date); for(const take of takes){await tx.stockMovement.create({data:{itemId:input.itemId,locationId:location.id,batchId:take.batchId,bags:-take.bags,unitCost:take.unitCost,kind:input.kind,sourceId:adjustmentId,adjustmentId,date,note:input.note,createdById:actorId}});} }
    else { const cost=input.unitCost!==undefined?BigInt(input.unitCost):await latestCost(tx,input.itemId,date); if(cost===null) throw new AppError('VALIDATION','এই চালের কোনো ক্রয়মূল্য নেই; মালিককে মূল্য দিতে হবে।'); const batch=await tx.batch.create({data:{kind:'correction',itemId:input.itemId,locationId:location.id,bagsIn:input.bags,bagsLeft:input.bags,unitCost:cost,receivedAt:date}}); await tx.stockMovement.create({data:{itemId:input.itemId,locationId:location.id,batchId:batch.id,bags:input.bags,unitCost:cost,kind:'correction',sourceId:adjustmentId,adjustmentId,date,note:input.note,createdById:actorId}}); }
    await recordChange(tx,{tableName:'stock_movements',recordId:adjustmentId,action:'create',oldData:null,newData:input,userId:actorId});
    return {id:adjustmentId,itemId:item.id,bags:input.bags,unitCost:input.unitCost===undefined?null:toPaisaNumber(BigInt(input.unitCost))};
  });
}
