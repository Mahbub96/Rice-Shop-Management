import { describe, expect, it, afterAll, beforeAll, beforeEach } from 'vitest';
import { createPurchase } from '../src/modules/purchases/purchases.service';
import { createSale, getReceipt } from '../src/modules/sales/sales.service';
import { createPayment } from '../src/modules/payments/payments.service';
import { createReturn } from '../src/modules/returns/returns.service';
import { closeDay, reopenDay, setOpeningCash } from '../src/modules/closing/closing.service';
import { getLedger } from '../src/modules/ledgers/ledgers.router';
import { deleteEntry, restoreEntry } from '../src/modules/audit/corrections.service';
import { getProfitReport } from '../src/modules/reports/profit.service';
import { createTestPrisma, hasTestDb, resetTestDb } from './helpers/testDb';
import type { Db } from '../src/lib/prisma';

describe.skipIf(!hasTestDb())('Phase 2 trading', () => {
  let prisma: Db;
  let owner: { id: string };
  let item: { id: string };
  let buyer: { id: string };
  let party: { id: string };

  beforeAll(() => {
    prisma = createTestPrisma();
  });
  beforeEach(async () => {
    const seed = await resetTestDb(prisma);
    owner = seed.owner;
    item = await prisma.item.create({
      data: { brand: 'মিনিকেট', bagKg: 50, sellPrice: 250000, createdById: owner.id },
    });
    buyer = await prisma.buyer.create({ data: { name: 'ক্রেতা', createdById: owner.id } });
    party = await prisma.party.create({ data: { name: 'পার্টি', createdById: owner.id } });
  });

  afterAll(async () => {
    if (prisma) await prisma.$disconnect();
  });

  it('records a purchase, consumes FIFO stock, and creates a sale due', async () => {
    await createPurchase(prisma, owner.id, {
      partyId: party.id,
      date: '2026-12-14',
      lines: [{ itemId: item.id, bags: 20, unitPrice: 200000 }],
      transport: 0,
      labour: 0,
      transportMethod: 'cash',
      labourMethod: 'cash',
      paid: 0,
      paymentMethod: 'cash',
      advanceUsed: 0,
      note: undefined,
    });
    const sale = await createSale(prisma, owner.id, 'owner', {
      buyerId: buyer.id,
      date: '2026-12-14',
      lines: [{ itemId: item.id, bags: 10, unitPrice: 250000 }],
      discount: 20000,
      delivery: false,
      deliveryCharge: 0,
      paid: 2000000,
      paymentMethod: 'cash',
      advanceUsed: 0,
      address: undefined,
      note: undefined,
    });
    expect(sale.due).toBe(480000);
    const stock = await prisma.stockMovement.aggregate({
      where: { itemId: item.id, deletedAt: null },
      _sum: { bags: true },
    });
    expect(stock._sum.bags).toBe(10);
  });

  it('allocates a later payment to the oldest sale first and keeps excess as advance', async () => {
    await createPurchase(prisma, owner.id, {
      partyId: party.id,
      date: '2026-12-14',
      lines: [{ itemId: item.id, bags: 20, unitPrice: 200000 }],
      transport: 0,
      labour: 0,
      transportMethod: 'cash',
      labourMethod: 'cash',
      paid: 0,
      paymentMethod: 'cash',
      advanceUsed: 0,
      note: undefined,
    });
    await createSale(prisma, owner.id, 'owner', {
      buyerId: buyer.id,
      date: '2026-12-14',
      lines: [{ itemId: item.id, bags: 1, unitPrice: 250000 }],
      discount: 0,
      delivery: false,
      deliveryCharge: 0,
      paid: 0,
      paymentMethod: 'cash',
      advanceUsed: 0,
      address: undefined,
      note: undefined,
    });
    const result = await createPayment(prisma, owner.id, {
      counterparty: 'buyer',
      buyerId: buyer.id,
      date: '2026-12-14',
      amount: 300000,
      method: 'cash',
      direction: 'in',
      reference: undefined,
      note: undefined,
    });
    expect(result.allocated).toBe(250000);
    expect(result.advance).toBe(50000);
  });

  it('returns stock to the sold FIFO batches and supports owner restore', async () => {
    await createPurchase(prisma, owner.id, {
      partyId: party.id,
      date: '2026-12-14',
      lines: [{ itemId: item.id, bags: 20, unitPrice: 200000 }],
      transport: 0,
      labour: 0,
      transportMethod: 'cash',
      labourMethod: 'cash',
      paid: 0,
      paymentMethod: 'cash',
      advanceUsed: 0,
      note: undefined,
    });
    const sale = await createSale(prisma, owner.id, 'owner', {
      buyerId: buyer.id,
      date: '2026-12-14',
      lines: [{ itemId: item.id, bags: 5, unitPrice: 250000 }],
      discount: 0,
      delivery: false,
      deliveryCharge: 0,
      paid: 0,
      paymentMethod: 'cash',
      advanceUsed: 0,
      address: undefined,
      note: undefined,
    });
    const returned = await createReturn(prisma, owner.id, {
      type: 'from_buyer',
      buyerId: buyer.id,
      saleId: sale.id,
      date: '2026-12-14',
      settlement: 'reduce_due',
      lines: [{ itemId: item.id, bags: 2, unitValue: 250000 }],
      note: undefined,
    });
    expect(returned.total).toBe(500000);
    await deleteEntry(prisma, owner.id, 'owner', 'returns', returned.id);
    const deletedStock = await prisma.stockMovement.aggregate({
      where: { itemId: item.id, deletedAt: null },
      _sum: { bags: true },
    });
    expect(deletedStock._sum.bags).toBe(15);
    await restoreEntry(prisma, owner.id, 'returns', returned.id);
    const restoredStock = await prisma.stockMovement.aggregate({
      where: { itemId: item.id, deletedAt: null },
      _sum: { bags: true },
    });
    expect(restoredStock._sum.bags).toBe(17);
  });

  it('locks a closed day for staff writes', async () => {
    await setOpeningCash(prisma, owner.id, { date: '2026-12-14', amount: 0 });
    await closeDay(prisma, owner.id, { date: '2026-12-14', counted: 0, note: undefined }, 'owner');
    await expect(
      createPayment(prisma, owner.id, {
        counterparty: 'buyer',
        buyerId: buyer.id,
        date: '2026-12-14',
        amount: 100000,
        method: 'cash',
        direction: 'in',
        reference: undefined,
        note: undefined,
      }),
    ).rejects.toMatchObject({ code: 'DAY_CLOSED' });
  });

  it('reports FIFO profit and supplier return adjustment', async () => {
    const purchase = await createPurchase(prisma, owner.id, {
      partyId: party.id,
      date: '2026-12-14',
      lines: [{ itemId: item.id, bags: 20, unitPrice: 200000 }],
      transport: 2000,
      labour: 0,
      transportMethod: 'cash',
      labourMethod: 'cash',
      paid: 0,
      paymentMethod: 'cash',
      advanceUsed: 0,
      note: undefined,
    });
    const sale = await createSale(prisma, owner.id, 'owner', {
      buyerId: buyer.id,
      date: '2026-12-14',
      lines: [{ itemId: item.id, bags: 10, unitPrice: 250000 }],
      discount: 0,
      delivery: false,
      deliveryCharge: 0,
      paid: 0,
      paymentMethod: 'cash',
      advanceUsed: 0,
      address: undefined,
      note: undefined,
    });
    await createReturn(prisma, owner.id, {
      type: 'from_buyer',
      buyerId: buyer.id,
      saleId: sale.id,
      date: '2026-12-14',
      settlement: 'reduce_due',
      lines: [{ itemId: item.id, bags: 1, unitValue: 250000 }],
      note: undefined,
    });
    await createReturn(prisma, owner.id, {
      type: 'to_party',
      partyId: party.id,
      purchaseId: purchase.id,
      date: '2026-12-14',
      settlement: 'reduce_due',
      lines: [{ itemId: item.id, bags: 1, unitValue: 200000 }],
      note: undefined,
    });
    const report = await getProfitReport(prisma, '2026-12-14', '2026-12-14', item.id);
    expect(report.total).toMatchObject({
      fifoCost: 2001000,
      buyerReturnValue: 250000,
      buyerReturnCost: 200100,
      supplierCredit: 200000,
      supplierReturnCost: 200100,
      profit: 449000,
    });
  });

  it('keeps a later payment out of an earlier receipt and ledger opening', async () => {
    await createPurchase(prisma, owner.id, {
      partyId: party.id,
      date: '2026-12-12',
      lines: [{ itemId: item.id, bags: 3, unitPrice: 200000 }],
      transport: 0,
      labour: 0,
      transportMethod: 'cash',
      labourMethod: 'cash',
      paid: 0,
      paymentMethod: 'cash',
      advanceUsed: 0,
      note: undefined,
    });
    const input = {
      buyerId: buyer.id,
      date: '2026-12-12',
      lines: [{ itemId: item.id, bags: 1, unitPrice: 250000 }],
      discount: 0,
      delivery: false,
      deliveryCharge: 0,
      paid: 0,
      paymentMethod: 'cash' as const,
      advanceUsed: 0,
      address: undefined,
      note: undefined,
    };
    await createSale(prisma, owner.id, 'owner', input);
    const second = await createSale(prisma, owner.id, 'owner', { ...input, date: '2026-12-13' });
    await createPayment(prisma, owner.id, {
      counterparty: 'buyer',
      buyerId: buyer.id,
      date: '2026-12-14',
      amount: 250000,
      method: 'cash',
      direction: 'in',
      reference: undefined,
      note: undefined,
    });
    expect((await getReceipt(prisma, second.id)).previousDue).toBe(250000);
    const ledger = await getLedger(
      prisma,
      'buyers',
      buyer.id,
      new Date('2026-12-13'),
      new Date('2026-12-14'),
    );
    expect(ledger).toMatchObject({ openingBalance: 250000, balance: 250000 });
    expect(ledger.entries.map((entry) => entry.balance)).toEqual([500000, 250000]);
  });

  it('requires opening cash and reviews reopened days in order', async () => {
    const first = { date: '2026-12-12', counted: 1200000, note: undefined };
    const second = { ...first, date: '2026-12-13' };
    await expect(closeDay(prisma, owner.id, first, 'owner')).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    await setOpeningCash(prisma, owner.id, { date: first.date, amount: 1200000 });
    await expect(
      setOpeningCash(prisma, owner.id, { date: second.date, amount: 0 }),
    ).rejects.toMatchObject({ code: 'CONFLICT' });
    await expect(closeDay(prisma, owner.id, first, 'staff')).rejects.toMatchObject({
      code: 'FORBIDDEN',
    });
    await closeDay(prisma, owner.id, first, 'owner');
    await closeDay(prisma, owner.id, second, 'owner');
    await reopenDay(prisma, owner.id, first.date);
    await expect(closeDay(prisma, owner.id, second, 'owner')).rejects.toMatchObject({
      code: 'CONFLICT',
    });
    await closeDay(prisma, owner.id, { ...first, counted: 1180000 }, 'owner');
    await expect(closeDay(prisma, owner.id, second, 'owner')).resolves.toMatchObject({
      opening: 1180000,
      difference: 20000,
    });
  });
});
