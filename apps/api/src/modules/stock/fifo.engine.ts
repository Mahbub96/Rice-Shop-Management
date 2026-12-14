import { AppError } from '../../lib/errors';
import type { Tx } from '../../lib/prisma';

export type FifoTake = { batchId: string; bags: number; unitCost: bigint };

/** Consume open batches oldest-first. Caller must run this inside a transaction. */
export async function takeFifo(tx: Tx, itemId: string, bags: number, date: Date): Promise<FifoTake[]> {
  const batches = await tx.batch.findMany({
    where: { itemId, bagsLeft: { gt: 0 }, receivedAt: { lte: date }, deletedAt: null },
    orderBy: [{ receivedAt: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
  });
  const available = batches.reduce((n, b) => n + b.bagsLeft, 0);
  if (available < bags) throw new AppError('SHORT_STOCK', `স্টকে আছে মাত্র ${available} বস্তা।`, { itemId, available });
  let remaining = bags;
  const takes: FifoTake[] = [];
  for (const batch of batches) {
    if (!remaining) break;
    const used = Math.min(remaining, batch.bagsLeft);
    await tx.batch.update({ where: { id: batch.id }, data: { bagsLeft: { decrement: used } } });
    takes.push({ batchId: batch.id, bags: used, unitCost: batch.unitCost });
    remaining -= used;
  }
  return takes;
}

export async function latestCost(tx: Tx, itemId: string, date: Date): Promise<bigint | null> {
  const batch = await tx.batch.findFirst({
    where: { itemId, receivedAt: { lte: date }, deletedAt: null },
    orderBy: [{ receivedAt: 'desc' }, { createdAt: 'desc' }],
  });
  return batch?.unitCost ?? null;
}
