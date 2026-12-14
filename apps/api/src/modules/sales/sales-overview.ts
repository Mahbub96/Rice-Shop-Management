import { businessDate } from '@amin/shared';
import { toPaisaNumber } from '../../lib/errors';
import type { Db } from '../../lib/prisma';

export async function getSalesOverview(prisma: Db, today = businessDate()) {
  const end = new Date(today + 'T00:00:00Z');
  const days = Array.from({ length: 7 }, (_, index) =>
    new Date(+end - (6 - index) * 86_400_000).toISOString().slice(0, 10),
  );
  const start = new Date(days[0] + 'T00:00:00Z');
  const sales = await prisma.sale.findMany({
    where: { deletedAt: null, kind: 'normal', date: { gte: start, lte: end } },
    orderBy: [{ date: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
    select: {
      id: true,
      date: true,
      receiptNo: true,
      discount: true,
      deliveryCharge: true,
      buyer: { select: { name: true } },
      lines: { select: { bags: true, unitPrice: true } },
    },
  });
  const totals = new Map<string, bigint>();
  const recent = [];
  for (const sale of sales) {
    const date = sale.date.toISOString().slice(0, 10);
    const amount =
      sale.lines.reduce((sum, line) => sum + BigInt(line.bags) * line.unitPrice, 0n) -
      sale.discount +
      sale.deliveryCharge;
    totals.set(date, (totals.get(date) ?? 0n) + amount);
    if (recent.length < 5) {
      recent.push({
        id: sale.id,
        receiptNo: sale.receiptNo,
        buyer: sale.buyer?.name ?? null,
        date,
        amount: toPaisaNumber(amount),
      });
    }
  }
  return {
    days: days.map((date) => ({ date, amount: toPaisaNumber(totals.get(date) ?? 0n) })),
    recent,
  };
}
