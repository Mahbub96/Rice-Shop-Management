import type { Db } from '../../lib/prisma';

export async function runConsistencyCheck(prisma: Db) {
  const [items, batches, movements, payments] = await Promise.all([
    prisma.item.findMany({ select: { id: true, brand: true } }),
    prisma.batch.findMany({ where: { deletedAt: null }, select: { itemId: true, bagsLeft: true } }),
    prisma.stockMovement.findMany({ where: { deletedAt: null }, select: { itemId: true, bags: true } }),
    prisma.payment.findMany({ where: { deletedAt: null }, include: { allocations: { where: { deletedAt: null }, select: { amount: true } } } }),
  ]);
  const stock = new Map<string, { batches: number; movements: number }>();
  for (const item of items) stock.set(item.id, { batches: 0, movements: 0 });
  for (const batch of batches) stock.get(batch.itemId)!.batches += batch.bagsLeft;
  for (const movement of movements) stock.get(movement.itemId)!.movements += movement.bags;
  const stockMismatches = items.filter(item => stock.get(item.id)!.batches !== stock.get(item.id)!.movements).map(item => ({ ...item, ...stock.get(item.id) }));
  const allocationMismatches = payments.filter(payment => payment.allocations.reduce((n, allocation) => n + allocation.amount, 0n) > payment.amount).map(payment => ({ paymentId: payment.id, amount: Number(payment.amount), allocated: Number(payment.allocations.reduce((n, allocation) => n + allocation.amount, 0n)) }));
  return { checkedAt: new Date().toISOString(), ok: stockMismatches.length === 0 && allocationMismatches.length === 0, stockMismatches, allocationMismatches };
}
