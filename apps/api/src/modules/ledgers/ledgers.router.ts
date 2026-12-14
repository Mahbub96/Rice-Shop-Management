import { Router } from 'express';
import { z } from 'zod';
import { businessDate, isoDateSchema, uuidSchema } from '@amin/shared';
import type { Db } from '../../lib/prisma';
import { AppError, toPaisaNumber } from '../../lib/errors';
import { createRequireAuth } from '../../middleware/requireAuth';

const query = z.object({ from: isoDateSchema.optional(), to: isoDateSchema.optional() });
const day = (value: string) => new Date(value + 'T00:00:00Z');

type Entry = {
  id: string;
  date: Date;
  createdAt: Date;
  description: string;
  amount: bigint;
};

export async function getLedger(
  prisma: Db,
  kind: 'buyers' | 'parties',
  id: string,
  from: Date,
  to: Date,
) {
  if (from > to) throw new AppError('VALIDATION', 'শুরুর তারিখ শেষের তারিখের পরে হতে পারবে না।');
  const buyer = kind === 'buyers';
  const counterparty = buyer ? { buyerId: id } : { partyId: id };
  const dated = { date: { lte: to }, deletedAt: null };
  const [party, invoices, payments, returns] = await prisma.$transaction(
    async (tx) =>
      Promise.all([
        buyer ? tx.buyer.findUnique({ where: { id } }) : tx.party.findUnique({ where: { id } }),
        buyer
          ? tx.sale.findMany({ where: { buyerId: id, ...dated }, include: { lines: true } })
          : tx.purchase.findMany({ where: { partyId: id, ...dated }, include: { lines: true } }),
        tx.payment.findMany({ where: { ...counterparty, ...dated } }),
        tx.return.findMany({ where: { ...counterparty, ...dated }, include: { lines: true } }),
      ]),
    { isolationLevel: 'RepeatableRead' },
  );
  if (!party) throw new AppError('NOT_FOUND');

  const entries: Entry[] = [
    ...invoices.map((invoice) => ({
      ...invoice,
      description: invoice.kind === 'opening' ? 'শুরুর বাকি' : buyer ? 'বিক্রি' : 'কেনা',
      amount:
        invoice.kind === 'opening'
          ? invoice.openingAmount
          : invoice.lines.reduce((sum, line) => sum + BigInt(line.bags) * line.unitPrice, 0n) +
            ('deliveryCharge' in invoice ? invoice.deliveryCharge - invoice.discount : 0n),
    })),
    ...payments.map((payment) => ({
      ...payment,
      description: payment.kind === 'opening' ? 'শুরুর অগ্রিম' : 'পরিশোধ',
      amount: payment.direction === (buyer ? 'in' : 'out') ? -payment.amount : payment.amount,
    })),
    ...returns.map((entry) => ({
      ...entry,
      description: 'ফেরত',
      amount: -entry.lines.reduce((sum, line) => sum + BigInt(line.bags) * line.unitValue, 0n),
    })),
  ];
  entries.sort(
    (a, b) => +a.date - +b.date || +a.createdAt - +b.createdAt || a.id.localeCompare(b.id),
  );
  const opening = entries.reduce(
    (sum, entry) => (entry.date < from ? sum + entry.amount : sum),
    0n,
  );
  let balance = opening;
  const ledger = entries
    .filter((entry) => entry.date >= from)
    .map((entry) => {
      balance += entry.amount;
      return {
        date: entry.date.toISOString().slice(0, 10),
        description: entry.description,
        debit: toPaisaNumber(entry.amount > 0n ? entry.amount : 0n),
        credit: toPaisaNumber(entry.amount < 0n ? -entry.amount : 0n),
        balance: toPaisaNumber(balance),
      };
    });
  return {
    party,
    openingBalance: toPaisaNumber(opening),
    entries: ledger,
    balance: toPaisaNumber(balance),
  };
}

export function createLedgersRouter(prisma: Db) {
  const router = Router();
  router.use(createRequireAuth(prisma));
  for (const kind of ['buyers', 'parties'] as const) {
    router.get('/' + kind + '/:id', async (req, res, next) => {
      try {
        const id = uuidSchema.parse(req.params.id);
        const range = query.parse(req.query);
        const to = day(range.to ?? businessDate());
        const from = range.from ? day(range.from) : new Date(+to - 89 * 86400000);
        res.json(await getLedger(prisma, kind, id, from, to));
      } catch (error) {
        next(error);
      }
    });
  }
  return router;
}
