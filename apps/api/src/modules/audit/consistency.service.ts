import type { Db } from '../../lib/prisma';

export async function runConsistencyCheck(prisma: Db) {
  const [items, batches, movements, payments] = await prisma.$transaction(
    async (tx) =>
      Promise.all([
        tx.item.findMany({ select: { id: true, brand: true } }),
        tx.batch.groupBy({ by: ['itemId'], where: { deletedAt: null }, _sum: { bagsLeft: true } }),
        tx.stockMovement.groupBy({
          by: ['itemId'],
          where: { deletedAt: null },
          _sum: { bags: true },
        }),
        tx.payment.findMany({
          where: { deletedAt: null, allocations: { some: { deletedAt: null } } },
          include: { allocations: { where: { deletedAt: null }, select: { amount: true } } },
        }),
      ]),
    { isolationLevel: 'RepeatableRead' },
  );
  const stock = new Map<string, { batches: number; movements: number }>();
  for (const item of items) stock.set(item.id, { batches: 0, movements: 0 });
  for (const batch of batches) stock.get(batch.itemId)!.batches = batch._sum.bagsLeft ?? 0;
  for (const movement of movements) stock.get(movement.itemId)!.movements = movement._sum.bags ?? 0;
  const stockMismatches = items
    .filter((item) => stock.get(item.id)!.batches !== stock.get(item.id)!.movements)
    .map((item) => ({ ...item, ...stock.get(item.id) }));
  const allocationMismatches = payments
    .filter(
      (payment) =>
        payment.allocations.reduce((n, allocation) => n + allocation.amount, 0n) > payment.amount,
    )
    .map((payment) => ({
      paymentId: payment.id,
      amount: Number(payment.amount),
      allocated: Number(payment.allocations.reduce((n, allocation) => n + allocation.amount, 0n)),
    }));
  return {
    checkedAt: new Date().toISOString(),
    ok: stockMismatches.length === 0 && allocationMismatches.length === 0,
    stockMismatches,
    allocationMismatches,
  };
}
