import { businessDate, type ClosingInput } from '@amin/shared';
import { AppError, toPaisaNumber } from '../../lib/errors';
import type { Db, Tx } from '../../lib/prisma';
import { recordChange } from '../audit/changeLog.service';
import { lockAccounting } from './guard';
const asDate = (v: string) => new Date(`${v}T00:00:00.000Z`);

export async function dailySummary(prisma: Tx, dateText: string) {
  const date = asDate(dateText);
  const [sales, purchases, payments, allSales] = await Promise.all([
    prisma.sale.findMany({
      where: { date, deletedAt: null, kind: 'normal' },
      include: { lines: true, allocations: { where: { deletedAt: null } } },
    }),
    prisma.purchase.findMany({
      where: { date, deletedAt: null, kind: 'normal' },
      include: { lines: true },
    }),
    prisma.payment.findMany({ where: { date, deletedAt: null, kind: 'normal' } }),
    prisma.sale.findMany({
      where: { date: { lte: date }, deletedAt: null },
      include: {
        lines: true,
        allocations: {
          where: {
            deletedAt: null,
            OR: [
              { payment: { date: { lte: date }, deletedAt: null } },
              { return: { date: { lte: date }, deletedAt: null } },
            ],
          },
        },
      },
    }),
  ]);
  const totalSales = sales.reduce(
    (n, s) =>
      n +
      s.lines.reduce((a, l) => a + BigInt(l.bags) * l.unitPrice, 0n) -
      s.discount +
      s.deliveryCharge,
    0n,
  );
  const cashIn = payments
    .filter((p) => p.method === 'cash' && p.direction === 'in')
    .reduce((n, p) => n + p.amount, 0n);
  const purchaseExtras = purchases.reduce(
    (n, p) =>
      n +
      (p.transportMethod === 'cash' ? p.transport : 0n) +
      (p.labourMethod === 'cash' ? p.labour : 0n),
    0n,
  );
  const cashOut =
    payments
      .filter((p) => p.method === 'cash' && p.direction === 'out')
      .reduce((n, p) => n + p.amount, 0n) + purchaseExtras;
  const outstanding = allSales.reduce(
    (n, s) =>
      n +
      (s.kind === 'opening'
        ? s.openingAmount
        : s.lines.reduce((a, l) => a + BigInt(l.bags) * l.unitPrice, 0n) -
          s.discount +
          s.deliveryCharge) -
      s.allocations.reduce((a, x) => a + x.amount, 0n),
    0n,
  );
  const stockMovements = await prisma.stockMovement.findMany({
    where: { date: { lte: date }, deletedAt: null },
  });
  const stock = Object.values(
    stockMovements.reduce(
      (m, x) => {
        m[x.itemId] = (m[x.itemId] ?? 0) + x.bags;
        return m;
      },
      {} as Record<string, number>,
    ),
  );
  return {
    date: dateText,
    totalSales: toPaisaNumber(totalSales),
    cashIn: toPaisaNumber(cashIn),
    cashOut: toPaisaNumber(cashOut),
    paymentsReceived: toPaisaNumber(
      payments.filter((p) => p.direction === 'in').reduce((n, p) => n + p.amount, 0n),
    ),
    outstandingDue: toPaisaNumber(outstanding),
    stockBags: stock.reduce((n, x) => n + x, 0),
    purchaseSpend: toPaisaNumber(
      purchases.reduce(
        (n, p) =>
          n +
          p.lines.reduce((a, l) => a + BigInt(l.bags) * l.unitPrice, 0n) +
          p.transport +
          p.labour,
        0n,
      ),
    ),
  };
}

export async function setOpeningCash(
  prisma: Db,
  actorId: string,
  input: { date: string; amount: number; note?: string },
) {
  return prisma.$transaction(async (tx) => {
    await lockAccounting(tx);
    if ((await tx.cashOpening.findFirst()) || (await tx.cashClosing.findFirst())) {
      throw new AppError('CONFLICT', 'শুরুর নগদ ইতিমধ্যে সেট করা হয়েছে।');
    }
    return tx.cashOpening.create({
      data: {
        date: asDate(input.date),
        amount: BigInt(input.amount),
        note: input.note,
        createdById: actorId,
      },
    });
  });
}

export async function closeDay(
  prisma: Db,
  actorId: string,
  input: ClosingInput,
  role: 'owner' | 'staff',
) {
  if (input.date > businessDate() || (role === 'staff' && input.date !== businessDate())) {
    throw new AppError('FORBIDDEN', 'এই তারিখের হিসাব বন্ধ করার অনুমতি নেই।');
  }
  return prisma.$transaction(async (tx) => {
    await lockAccounting(tx);
    const date = asDate(input.date);
    const existing = await tx.cashClosing.findUnique({ where: { date } });
    if (existing && !existing.reopened && !existing.reviewRequired) {
      throw new AppError('CONFLICT', 'এই দিনের হিসাব ইতিমধ্যে বন্ধ করা হয়েছে।');
    }
    const previous = await tx.cashClosing.findFirst({
      where: { date: { lt: date } },
      orderBy: { date: 'desc' },
    });
    if (previous?.reopened || previous?.reviewRequired) {
      throw new AppError('CONFLICT', 'আগের দিনের হিসাব আগে বন্ধ করুন।');
    }
    const startingCash = await tx.cashOpening.findFirst({ where: { date: { lte: date } } });
    const opening = previous?.counted ?? startingCash?.amount;
    if (opening === undefined) throw new AppError('CONFLICT', 'মালিককে শুরুর নগদ সেট করতে হবে।');
    const since = previous
      ? { gt: previous.date, lte: date }
      : { gte: startingCash!.date, lte: date };
    const [payments, purchases] = await Promise.all([
      tx.payment.findMany({
        where: { date: since, deletedAt: null, kind: 'normal', method: 'cash' },
      }),
      tx.purchase.findMany({ where: { date: since, deletedAt: null, kind: 'normal' } }),
    ]);
    const net = payments.reduce(
      (sum, p) => sum + (p.direction === 'in' ? p.amount : -p.amount),
      0n,
    );
    const cashExpenses = purchases.reduce(
      (sum, p) =>
        sum +
        (p.transportMethod === 'cash' ? p.transport : 0n) +
        (p.labourMethod === 'cash' ? p.labour : 0n),
      0n,
    );
    const expected = opening + net - cashExpenses;
    const counted = BigInt(input.counted);
    const data = {
      opening,
      expected,
      counted,
      difference: counted - expected,
      note: input.note ?? null,
      closedById: actorId,
      reopened: false,
      reviewRequired: false,
    };
    const row = await tx.cashClosing.upsert({
      where: { date },
      create: { date, ...data },
      update: data,
    });
    if (existing?.counted !== counted) {
      await tx.cashClosing.updateMany({
        where: { date: { gt: date } },
        data: { reviewRequired: true },
      });
    }
    await recordChange(tx, {
      tableName: 'cash_closings',
      recordId: row.id,
      action: existing ? 'edit' : 'create',
      oldData: existing,
      newData: data,
      userId: actorId,
    });
    return {
      id: row.id,
      date: input.date,
      opening: toPaisaNumber(opening),
      expected: toPaisaNumber(expected),
      counted: input.counted,
      difference: toPaisaNumber(data.difference),
    };
  });
}

export async function reopenDay(prisma: Db, actorId: string, dateText: string) {
  return prisma.$transaction(async (tx) => {
    await lockAccounting(tx);
    const row = await tx.cashClosing.findUnique({ where: { date: asDate(dateText) } });
    if (!row) throw new AppError('NOT_FOUND');
    if (row.reopened) throw new AppError('CONFLICT', 'দিনটি আগে থেকেই খোলা আছে।');
    const updated = await tx.cashClosing.update({
      where: { id: row.id },
      data: { reopened: true },
    });
    await tx.cashClosing.updateMany({
      where: { date: { gt: row.date } },
      data: { reviewRequired: true },
    });
    await recordChange(tx, {
      tableName: 'cash_closings',
      recordId: row.id,
      action: 'reopen',
      oldData: { reopened: false },
      newData: { reopened: true },
      userId: actorId,
    });
    return updated;
  });
}
