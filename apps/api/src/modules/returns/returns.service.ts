import type { ReturnInput } from '@amin/shared';
import { AppError, toPaisaNumber } from '../../lib/errors';
import type { Db, Tx } from '../../lib/prisma';
import { recordChange } from '../audit/changeLog.service';
import { assertDayOpen } from '../closing/guard';

const asDate = (v: string) => new Date(`${v}T00:00:00.000Z`);

async function buyerTakes(tx: Tx, saleId: string, itemId: string, bags: number) {
  const saleLines = await tx.saleLine.findMany({
    where: { saleId, itemId },
    include: { batches: true },
    orderBy: { id: 'asc' },
  });
  const previous = await tx.returnLineBatch.findMany({
    where: { returnLine: { return: { saleId, deletedAt: null } }, batch: { itemId } },
  });
  const returned = new Map<string, number>();
  for (const r of previous) returned.set(r.batchId, (returned.get(r.batchId) ?? 0) + r.bags);
  let remaining = bags;
  const takes: { batchId: string; bags: number; unitCost: bigint }[] = [];
  const sold = new Map<string, { bags: number; unitCost: bigint }>();
  for (const line of saleLines)
    for (const take of line.batches) {
      sold.set(take.batchId, {
        bags: (sold.get(take.batchId)?.bags ?? 0) + take.bags,
        unitCost: take.unitCost,
      });
    }
  for (const [batchId, take] of [...sold].reverse()) {
    if (!remaining) break;
    const available = take.bags - (returned.get(batchId) ?? 0);
    if (available <= 0) continue;
    const n = Math.min(available, remaining);
    takes.push({ batchId, bags: n, unitCost: take.unitCost });
    remaining -= n;
  }
  if (remaining) throw new AppError('VALIDATION', 'এই বিক্রয় থেকে এত বস্তা ফেরত নেওয়া যাবে না।');
  return takes;
}

export async function createReturn(prisma: Db, actorId: string, input: ReturnInput) {
  return prisma.$transaction(async (tx) => {
    await assertDayOpen(tx, asDate(input.date), 'staff');
    if (input.type === 'from_buyer' && (!input.buyerId || !input.saleId))
      throw new AppError('VALIDATION', 'ক্রেতার ফেরতের জন্য ক্রেতা ও মূল বিক্রয় নির্বাচন করুন।');
    if (input.type === 'to_party' && (!input.partyId || !input.purchaseId))
      throw new AppError('VALIDATION', 'পার্টির ফেরতের জন্য পার্টি ও মূল ক্রয় নির্বাচন করুন।');
    const date = asDate(input.date);
    const source =
      input.type === 'from_buyer'
        ? await tx.sale.findFirst({
            where: {
              id: input.saleId,
              buyerId: input.buyerId,
              deletedAt: null,
              kind: 'normal',
              date: { lte: date },
            },
          })
        : await tx.purchase.findFirst({
            where: {
              id: input.purchaseId,
              partyId: input.partyId,
              deletedAt: null,
              kind: 'normal',
              date: { lte: date },
            },
          });
    if (!source) throw new AppError('NOT_FOUND', 'এই পক্ষের মূল লেনদেন পাওয়া যায়নি।');
    const ret = await tx.return.create({
      data: {
        type: input.type,
        buyerId: input.buyerId ?? null,
        partyId: input.partyId ?? null,
        saleId: input.saleId ?? null,
        purchaseId: input.purchaseId ?? null,
        date,
        settlement: input.settlement,
        note: input.note ?? null,
        createdById: actorId,
      },
    });
    let total = 0n;
    for (const line of input.lines) {
      const rl = await tx.returnLine.create({
        data: {
          returnId: ret.id,
          itemId: line.itemId,
          bags: line.bags,
          unitValue: BigInt(line.unitValue),
        },
      });
      total += BigInt(line.bags) * BigInt(line.unitValue);
      const takes =
        input.type === 'from_buyer'
          ? await buyerTakes(tx, input.saleId!, line.itemId, line.bags)
          : await partyTakes(tx, input.purchaseId!, line.itemId, line.bags);
      for (const take of takes) {
        await tx.returnLineBatch.create({
          data: {
            returnLineId: rl.id,
            batchId: take.batchId,
            bags: take.bags,
            unitCost: take.unitCost,
          },
        });
        const batch = await tx.batch.findUnique({ where: { id: take.batchId } });
        if (!batch) throw new AppError('NOT_FOUND');
        if (input.type === 'from_buyer')
          await tx.batch.update({
            where: { id: take.batchId },
            data: { bagsLeft: { increment: take.bags } },
          });
        else
          await tx.batch.update({
            where: { id: take.batchId },
            data: { bagsLeft: { decrement: take.bags } },
          });
        await tx.stockMovement.create({
          data: {
            itemId: line.itemId,
            locationId: batch.locationId,
            batchId: take.batchId,
            bags: input.type === 'from_buyer' ? take.bags : -take.bags,
            unitCost: take.unitCost,
            kind: input.type === 'from_buyer' ? 'return_in' : 'return_out',
            sourceId: ret.id,
            date,
            createdById: actorId,
          },
        });
      }
    }
    if (input.settlement === 'reduce_due' && input.saleId)
      await tx.paymentAllocation.create({
        data: { returnId: ret.id, saleId: input.saleId, amount: total },
      });
    if (input.settlement === 'reduce_due' && input.purchaseId)
      await tx.paymentAllocation.create({
        data: { returnId: ret.id, purchaseId: input.purchaseId, amount: total },
      });
    if (input.settlement === 'cash')
      await tx.payment.create({
        data: {
          counterparty: input.type === 'from_buyer' ? 'buyer' : 'party',
          buyerId: input.type === 'from_buyer' ? input.buyerId : null,
          partyId: input.type === 'to_party' ? input.partyId : null,
          date,
          amount: total,
          method: 'cash',
          direction: input.type === 'from_buyer' ? 'out' : 'in',
          note: 'ফেরতের নগদ সমন্বয়',
          sourceId: ret.id,
          sourceType: 'return',
          createdById: actorId,
        },
      });
    await recordChange(tx, {
      tableName: 'returns',
      recordId: ret.id,
      action: 'create',
      oldData: null,
      newData: { total: total.toString() },
      userId: actorId,
    });
    return { id: ret.id, total: toPaisaNumber(total) };
  });
}

async function partyTakes(tx: Tx, purchaseId: string, itemId: string, bags: number) {
  const lines = await tx.purchaseLine.findMany({
    where: { purchaseId, itemId },
    orderBy: { id: 'asc' },
    include: {
      batches: { where: { deletedAt: null }, orderBy: [{ receivedAt: 'asc' }, { id: 'asc' }] },
    },
  });
  let rem = bags;
  const out: { batchId: string; bags: number; unitCost: bigint }[] = [];
  for (const line of lines)
    for (const b of line.batches) {
      const n = Math.min(rem, b.bagsLeft);
      if (n > 0) {
        out.push({ batchId: b.id, bags: n, unitCost: b.unitCost });
        rem -= n;
      }
      if (!rem) break;
    }
  if (rem) throw new AppError('SHORT_STOCK', 'ফেরতের জন্য পর্যাপ্ত স্টক নেই।');
  return out;
}
