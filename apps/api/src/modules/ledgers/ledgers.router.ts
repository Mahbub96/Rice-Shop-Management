/* eslint-disable @typescript-eslint/no-explicit-any */
import { Router } from 'express';
import { z } from 'zod';
import { uuidSchema } from '@amin/shared';
import type { Db } from '../../lib/prisma';
import { createRequireAuth } from '../../middleware/requireAuth';

const query = z.object({ from: z.string().optional(), to: z.string().optional() });
const date = (x: string) => new Date(`${x}T00:00:00.000Z`);
const defaultFrom = () => new Date(Date.now() - 90 * 86400000);
const totalSale = (x: any) => x.kind === 'opening' ? x.openingAmount : x.lines.reduce((n: bigint, l: any) => n + BigInt(l.bags) * l.unitPrice, 0n) - x.discount + x.deliveryCharge;
const totalPurchase = (x: any) => x.kind === 'opening' ? x.openingAmount : x.lines.reduce((n: bigint, l: any) => n + BigInt(l.bags) * l.unitPrice, 0n);
function withBalance(entries: any[], opening: bigint) { let balance = opening; return entries.sort((a, b) => a.date.getTime() - b.date.getTime()).map(x => { balance += BigInt(x.debit) - BigInt(x.credit); return { ...x, date: x.date.toISOString().slice(0, 10), debit: Number(x.debit), credit: Number(x.credit), balance: Number(balance) }; }); }

export function createLedgersRouter(prisma: Db) {
  const r = Router(); r.use(createRequireAuth(prisma));
  r.get('/buyers/:id', async (req, res, next) => { try {
    const { id } = z.object({ id: uuidSchema }).parse(req.params); const q = query.parse(req.query); const from = q.from ? date(q.from) : defaultFrom(); const to = q.to ? date(q.to) : new Date('2999-12-31T00:00:00Z');
    const [party, prior, sales, payments, returns] = await Promise.all([prisma.buyer.findUnique({ where: { id } }), prisma.sale.findMany({ where: { buyerId: id, date: { lt: from }, deletedAt: null }, include: { lines: true, allocations: { where: { deletedAt: null } } } }), prisma.sale.findMany({ where: { buyerId: id, date: { gte: from, lte: to }, deletedAt: null }, include: { lines: true, allocations: { where: { deletedAt: null } } }, orderBy: { date: 'asc' } }), prisma.payment.findMany({ where: { buyerId: id, date: { gte: from, lte: to }, deletedAt: null }, orderBy: { date: 'asc' } }), prisma.return.findMany({ where: { buyerId: id, date: { gte: from, lte: to }, deletedAt: null }, include: { lines: true }, orderBy: { date: 'asc' } })]);
    if (!party) return res.status(404).end(); const opening = prior.reduce((n, x) => n + totalSale(x) - x.allocations.reduce((a, y) => a + y.amount, 0n), 0n); const entries = [...sales.map(x => ({ date: x.date, description: 'বিক্রি', debit: totalSale(x), credit: 0n })), ...payments.map(x => ({ date: x.date, description: 'পরিশোধ', debit: 0n, credit: x.amount })), ...returns.map(x => ({ date: x.date, description: 'ফেরত', debit: 0n, credit: x.lines.reduce((n, l) => n + BigInt(l.bags) * l.unitValue, 0n) }))]; const calculated = withBalance(entries, opening); res.json({ party, openingBalance: Number(opening), entries: calculated, balance: calculated.at(-1)?.balance ?? Number(opening) });
  } catch (e) { next(e); } });
  r.get('/parties/:id', async (req, res, next) => { try {
    const { id } = z.object({ id: uuidSchema }).parse(req.params); const q = query.parse(req.query); const from = q.from ? date(q.from) : defaultFrom(); const to = q.to ? date(q.to) : new Date('2999-12-31T00:00:00Z');
    const [party, prior, purchases, payments, returns] = await Promise.all([prisma.party.findUnique({ where: { id } }), prisma.purchase.findMany({ where: { partyId: id, date: { lt: from }, deletedAt: null }, include: { lines: true, allocations: { where: { deletedAt: null } } } }), prisma.purchase.findMany({ where: { partyId: id, date: { gte: from, lte: to }, deletedAt: null }, include: { lines: true, allocations: { where: { deletedAt: null } } }, orderBy: { date: 'asc' } }), prisma.payment.findMany({ where: { partyId: id, date: { gte: from, lte: to }, deletedAt: null }, orderBy: { date: 'asc' } }), prisma.return.findMany({ where: { partyId: id, date: { gte: from, lte: to }, deletedAt: null }, include: { lines: true }, orderBy: { date: 'asc' } })]);
    if (!party) return res.status(404).end(); const opening = prior.reduce((n, x) => n + totalPurchase(x) - x.allocations.reduce((a, y) => a + y.amount, 0n), 0n); const entries = [...purchases.map(x => ({ date: x.date, description: 'কেনা', debit: totalPurchase(x), credit: 0n })), ...payments.map(x => ({ date: x.date, description: 'পরিশোধ', debit: 0n, credit: x.amount })), ...returns.map(x => ({ date: x.date, description: 'ফেরত', debit: 0n, credit: x.lines.reduce((n, l) => n + BigInt(l.bags) * l.unitValue, 0n) }))]; const calculated = withBalance(entries, opening); res.json({ party, openingBalance: Number(opening), entries: calculated, balance: calculated.at(-1)?.balance ?? Number(opening) });
  } catch (e) { next(e); } });
  return r;
}
