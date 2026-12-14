import { AppError, toPaisaNumber } from '../../lib/errors';
import type { Db } from '../../lib/prisma';

const day = (value: string) => new Date(`${value}T00:00:00.000Z`);
type ItemResult = {
  itemId: string;
  brand: string;
  bagKg: number;
  bagsSold: number;
  bagsReturned: number;
  sales: bigint;
  discounts: bigint;
  delivery: bigint;
  fifoCost: bigint;
  damagedCost: bigint;
  buyerReturnValue: bigint;
  buyerReturnCost: bigint;
  supplierCredit: bigint;
  supplierReturnCost: bigint;
};

function itemRow(itemId: string, brand = '', bagKg = 0): ItemResult {
  return {
    itemId,
    brand,
    bagKg,
    bagsSold: 0,
    bagsReturned: 0,
    sales: 0n,
    discounts: 0n,
    delivery: 0n,
    fifoCost: 0n,
    damagedCost: 0n,
    buyerReturnValue: 0n,
    buyerReturnCost: 0n,
    supplierCredit: 0n,
    supplierReturnCost: 0n,
  };
}

export async function getProfitReport(
  prisma: Db,
  fromText: string,
  toText: string,
  itemId?: string,
) {
  const from = day(fromText);
  const to = day(toText);
  if (from > to) throw new AppError('VALIDATION', 'শুরুর তারিখ শেষের তারিখের পরে হতে পারবে না।');
  const [sales, returns, damaged] = await Promise.all([
    prisma.sale.findMany({
      where: {
        date: { gte: from, lte: to },
        deletedAt: null,
        kind: 'normal',
        ...(itemId ? { lines: { some: { itemId } } } : {}),
      },
      include: { lines: { include: { item: true, batches: true } } },
    }),
    prisma.return.findMany({
      where: {
        date: { gte: from, lte: to },
        deletedAt: null,
        ...(itemId ? { lines: { some: { itemId } } } : {}),
      },
      include: { lines: { include: { item: true, batches: true } } },
    }),
    prisma.stockMovement.findMany({
      where: {
        date: { gte: from, lte: to },
        deletedAt: null,
        kind: 'damaged',
        ...(itemId ? { itemId } : {}),
      },
      include: { item: true },
    }),
  ]);
  const rows = new Map<string, ItemResult>();
  const rowFor = (line: { itemId: string; item: { brand: string; bagKg: unknown } }) => {
    const existing = rows.get(line.itemId);
    if (existing) return existing;
    const created = itemRow(line.itemId, line.item.brand, Number(line.item.bagKg));
    rows.set(line.itemId, created);
    return created;
  };
  for (const sale of sales) {
    const lines = [...sale.lines].sort((a, b) => a.id.localeCompare(b.id));
    const gross = lines.reduce((n, l) => n + BigInt(l.bags) * l.unitPrice, 0n);
    let usedDiscount = 0n;
    let usedDelivery = 0n;
    lines.forEach((line, index) => {
      const row = rowFor(line);
      const lineGross = BigInt(line.bags) * line.unitPrice;
      const discount =
        index === lines.length - 1
          ? sale.discount - usedDiscount
          : gross
            ? (sale.discount * lineGross) / gross
            : 0n;
      const delivery =
        index === lines.length - 1
          ? sale.deliveryCharge - usedDelivery
          : gross
            ? (sale.deliveryCharge * lineGross) / gross
            : 0n;
      usedDiscount += discount;
      usedDelivery += delivery;
      row.bagsSold += line.bags;
      row.sales += lineGross;
      row.discounts += discount;
      row.delivery += delivery;
      row.fifoCost += line.batches.reduce((n, take) => n + BigInt(take.bags) * take.unitCost, 0n);
    });
  }
  for (const ret of returns)
    for (const line of ret.lines) {
      const row = rowFor(line);
      const value = BigInt(line.bags) * line.unitValue;
      const cost = line.batches.reduce((n, take) => n + BigInt(take.bags) * take.unitCost, 0n);
      row.bagsReturned += line.bags;
      if (ret.type === 'from_buyer') {
        row.buyerReturnValue += value;
        row.buyerReturnCost += cost;
      } else {
        row.supplierCredit += value;
        row.supplierReturnCost += cost;
      }
    }
  for (const movement of damaged) {
    const row = rowFor(movement);
    row.damagedCost += BigInt(Math.abs(movement.bags)) * (movement.unitCost ?? 0n);
  }
  const items = [...rows.values()]
    .filter((row) => !itemId || row.itemId === itemId)
    .map((row) => ({
      ...row,
      netSales: row.sales - row.discounts + row.delivery - row.buyerReturnValue,
      returnAdjustment: row.buyerReturnCost + row.supplierCredit - row.supplierReturnCost,
      totalCost: row.fifoCost + row.damagedCost,
      profit:
        row.sales -
        row.discounts +
        row.delivery -
        row.fifoCost -
        row.damagedCost -
        row.buyerReturnValue +
        row.buyerReturnCost +
        row.supplierCredit -
        row.supplierReturnCost,
    }));
  const total = items.reduce(
    (out, row) => {
      for (const key of [
        'sales',
        'discounts',
        'delivery',
        'netSales',
        'fifoCost',
        'damagedCost',
        'buyerReturnValue',
        'buyerReturnCost',
        'supplierCredit',
        'supplierReturnCost',
        'totalCost',
        'returnAdjustment',
        'profit',
      ] as const)
        out[key] += row[key];
      return out;
    },
    {
      sales: 0n,
      discounts: 0n,
      delivery: 0n,
      netSales: 0n,
      fifoCost: 0n,
      damagedCost: 0n,
      buyerReturnValue: 0n,
      buyerReturnCost: 0n,
      supplierCredit: 0n,
      supplierReturnCost: 0n,
      totalCost: 0n,
      returnAdjustment: 0n,
      profit: 0n,
    },
  );
  const dto = (value: unknown): unknown =>
    typeof value === 'bigint' ? toPaisaNumber(value) : value;
  return {
    from: fromText,
    to: toText,
    total: Object.fromEntries(Object.entries(total).map(([key, value]) => [key, dto(value)])),
    items: items.map((row) =>
      Object.fromEntries(Object.entries(row).map(([key, value]) => [key, dto(value)])),
    ),
  };
}
