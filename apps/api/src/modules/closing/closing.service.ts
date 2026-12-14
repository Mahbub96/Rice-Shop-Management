import type { ClosingInput } from '@amin/shared';
import { AppError, toPaisaNumber } from '../../lib/errors';
import type { Db } from '../../lib/prisma';
import { recordChange } from '../audit/changeLog.service';
const asDate=(v:string)=>new Date(`${v}T00:00:00.000Z`);

export async function dailySummary(prisma:Db,dateText:string){
  const date=asDate(dateText);
  const [sales,purchases,payments,allSales]=await Promise.all([
    prisma.sale.findMany({where:{date,deletedAt:null,kind:'normal'},include:{lines:true,allocations:{where:{deletedAt:null}}}}),
    prisma.purchase.findMany({where:{date,deletedAt:null,kind:'normal'},include:{lines:true}}),
    prisma.payment.findMany({where:{date,deletedAt:null}}),
    prisma.sale.findMany({where:{date:{lte:date},deletedAt:null},include:{lines:true,allocations:{where:{deletedAt:null}}}}),
  ]);
  const totalSales=sales.reduce((n,s)=>n+s.lines.reduce((a,l)=>a+BigInt(l.bags)*l.unitPrice,0n)-s.discount+s.deliveryCharge,0n);
  const cashIn=payments.filter(p=>p.method==='cash'&&p.direction==='in').reduce((n,p)=>n+p.amount,0n);
  const purchaseExtras=purchases.reduce((n,p)=>n+(p.transportMethod==='cash'?p.transport:0n)+(p.labourMethod==='cash'?p.labour:0n),0n);
  const cashOut=payments.filter(p=>p.method==='cash'&&p.direction==='out').reduce((n,p)=>n+p.amount,0n)+purchaseExtras;
  const outstanding=allSales.reduce((n,s)=>n+(s.kind==='opening'?s.openingAmount:s.lines.reduce((a,l)=>a+BigInt(l.bags)*l.unitPrice,0n)-s.discount+s.deliveryCharge)-s.allocations.reduce((a,x)=>a+x.amount,0n),0n);
  const stockMovements=await prisma.stockMovement.findMany({where:{date:{lte:date},deletedAt:null}});
  const stock=Object.values(stockMovements.reduce((m,x)=>{m[x.itemId]=(m[x.itemId]??0)+x.bags;return m},{} as Record<string,number>));
  return {date:dateText,totalSales:toPaisaNumber(totalSales),cashIn:toPaisaNumber(cashIn),cashOut:toPaisaNumber(cashOut),paymentsReceived:toPaisaNumber(payments.filter(p=>p.direction==='in').reduce((n,p)=>n+p.amount,0n)),outstandingDue:toPaisaNumber(outstanding),stockBags:stock.reduce((n,x)=>n+x,0),purchaseSpend:toPaisaNumber(purchases.reduce((n,p)=>n+p.lines.reduce((a,l)=>a+BigInt(l.bags)*l.unitPrice,0n)+p.transport+p.labour,0n))};
}

export async function setOpeningCash(prisma:Db,actorId:string,input:{date:string;amount:number;note?:string}){return prisma.$transaction(async tx=>{const existing=await tx.cashOpening.findUnique({where:{date:asDate(input.date)}});const anyClosing=await tx.cashClosing.findFirst();if(existing||anyClosing)throw new AppError('CONFLICT','প্রথম দিনের শুরু নগদ ইতিমধ্যে সেট করা হয়েছে।');return tx.cashOpening.create({data:{date:asDate(input.date),amount:BigInt(input.amount),note:input.note??null,createdById:actorId}});});}

export async function closeDay(prisma:Db,actorId:string,input:ClosingInput){
  const summary=await dailySummary(prisma,input.date); const date=asDate(input.date); const previous=await prisma.cashClosing.findFirst({where:{date:{lt:date},reopened:false},orderBy:{date:'desc'}}); const opening=previous?.counted ?? (await prisma.cashOpening.findFirst({where:{date:{lte:date}},orderBy:{date:'desc'}}))?.amount ?? 0n; const expected=opening+BigInt(summary.cashIn)-BigInt(summary.cashOut); const row=await prisma.$transaction(async tx=>{const existing=await tx.cashClosing.findUnique({where:{date}});if(existing&&!existing.reopened)throw new AppError('CONFLICT','এই দিনের হিসাব ইতিমধ্যে বন্ধ করা হয়েছে।');const saved=await tx.cashClosing.upsert({where:{date},create:{date,opening,expected,counted:BigInt(input.counted),difference:BigInt(input.counted)-expected,note:input.note??null,closedById:actorId},update:{opening,expected,counted:BigInt(input.counted),difference:BigInt(input.counted)-expected,note:input.note??null,closedById:actorId,reopened:false,reviewRequired:false}});await recordChange(tx,{tableName:'cash_closings',recordId:saved.id,action:'create',newData:{date:input.date,expected:expected.toString()},userId:actorId});return saved;});return {date:input.date,opening:toPaisaNumber(opening),expected:toPaisaNumber(expected),counted:input.counted,difference:input.counted-toPaisaNumber(expected),id:row.id};
}

export async function reopenDay(prisma:Db,actorId:string,dateText:string){return prisma.$transaction(async tx=>{const row=await tx.cashClosing.findUnique({where:{date:asDate(dateText)}});if(!row)throw new AppError('NOT_FOUND');const updated=await tx.cashClosing.update({where:{id:row.id},data:{reopened:true}});await tx.cashClosing.updateMany({where:{date:{gt:row.date},reopened:false},data:{reviewRequired:true}});await recordChange(tx,{tableName:'cash_closings',recordId:row.id,action:'reopen',oldData:{reopened:false},newData:{reopened:true},userId:actorId});return updated;});}
