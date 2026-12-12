import type { StockItemDto } from '@amin/shared';
import { toPaisaNumber } from '../../lib/errors';
import type { Db } from '../../lib/prisma';

/**
 * FR-ITEM-4: Stock per item = sum of non-deleted stock movements.
 * Never returns unitCost or buying prices (PERM-1, SEC-3).
 */
export async function getStockSummary(prisma: Db): Promise<StockItemDto[]> {
  const [items, grouped] = await Promise.all([
    prisma.item.findMany({
      where: { active: true },
      orderBy: [{ brand: 'asc' }, { bagKg: 'asc' }],
    }),
    prisma.stockMovement.groupBy({
      by: ['itemId'],
      where: { deletedAt: null },
      _sum: { bags: true },
    }),
  ]);

  const bagsByItem = new Map<string, number>();
  for (const row of grouped) {
    bagsByItem.set(row.itemId, row._sum.bags ?? 0);
  }

  return items.map((item) => ({
    itemId: item.id,
    brand: item.brand,
    bagKg: item.bagKg.toNumber(),
    sellPrice: toPaisaNumber(item.sellPrice),
    active: item.active,
    bags: bagsByItem.get(item.id) ?? 0,
  }));
}
