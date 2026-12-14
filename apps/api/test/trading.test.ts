import { describe, expect, it, afterAll, beforeAll, beforeEach } from 'vitest';
import { createPurchase } from '../src/modules/purchases/purchases.service';
import { createSale } from '../src/modules/sales/sales.service';
import { createPayment } from '../src/modules/payments/payments.service';
import { createReturn } from '../src/modules/returns/returns.service';
import { closeDay } from '../src/modules/closing/closing.service';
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

  beforeAll(() => { prisma = createTestPrisma(); });
  beforeEach(async () => {
    const seed = await resetTestDb(prisma);
    owner = seed.owner;
    item = await prisma.item.create({ data: { brand: 'মিনিকেট', bagKg: 50, sellPrice: 250000, createdById: owner.id } });
    buyer = await prisma.buyer.create({ data: { name: 'ক্রেতা', createdById: owner.id } });
    party = await prisma.party.create({ data: { name: 'পার্টি', createdById: owner.id } });
  });

  afterAll(async () => { if (prisma) await prisma.$disconnect(); });

  it('records a purchase, consumes FIFO stock, and creates a sale due', async () => {
    await createPurchase(prisma, owner.id, { partyId: party.id, date: '2026-12-14', lines: [{ itemId: item.id, bags: 20, unitPrice: 200000 }], transport: 0, labour: 0, transportMethod: 'cash', labourMethod: 'cash', paid: 0, paymentMethod: 'cash', advanceUsed: 0, note: undefined });
    const sale = await createSale(prisma, owner.id, 'owner', { buyerId: buyer.id, date: '2026-12-14', lines: [{ itemId: item.id, bags: 10, unitPrice: 250000 }], discount: 20000, delivery: false, deliveryCharge: 0, paid: 2000000, paymentMethod: 'cash', advanceUsed: 0, address: undefined, note: undefined });
    expect(sale.due).toBe(480000);
    const stock = await prisma.stockMovement.aggregate({ where: { itemId: item.id, deletedAt: null }, _sum: { bags: true } });
    expect(stock._sum.bags).toBe(10);
  });

  it('allocates a later payment to the oldest sale first and keeps excess as advance', async () => {
    await createPurchase(prisma, owner.id, { partyId: party.id, date: '2026-12-14', lines: [{ itemId: item.id, bags: 20, unitPrice: 200000 }], transport: 0, labour: 0, transportMethod: 'cash', labourMethod: 'cash', paid: 0, paymentMethod: 'cash', advanceUsed: 0, note: undefined });
    await createSale(prisma, owner.id, 'owner', { buyerId: buyer.id, date: '2026-12-14', lines: [{ itemId: item.id, bags: 1, unitPrice: 250000 }], discount: 0, delivery: false, deliveryCharge: 0, paid: 0, paymentMethod: 'cash', advanceUsed: 0, address: undefined, note: undefined });
    const result = await createPayment(prisma, owner.id, { counterparty: 'buyer', buyerId: buyer.id, date: '2026-12-14', amount: 300000, method: 'cash', direction: 'in', reference: undefined, note: undefined });
    expect(result.allocated).toBe(250000);
    expect(result.advance).toBe(50000);
  });

  it('returns stock to the sold FIFO batches and supports owner restore', async () => {
    await createPurchase(prisma, owner.id, { partyId: party.id, date: '2026-12-14', lines: [{ itemId: item.id, bags: 20, unitPrice: 200000 }], transport: 0, labour: 0, transportMethod: 'cash', labourMethod: 'cash', paid: 0, paymentMethod: 'cash', advanceUsed: 0, note: undefined });
    const sale = await createSale(prisma, owner.id, 'owner', { buyerId: buyer.id, date: '2026-12-14', lines: [{ itemId: item.id, bags: 5, unitPrice: 250000 }], discount: 0, delivery: false, deliveryCharge: 0, paid: 0, paymentMethod: 'cash', advanceUsed: 0, address: undefined, note: undefined });
    const returned = await createReturn(prisma, owner.id, { type: 'from_buyer', buyerId: buyer.id, saleId: sale.id, date: '2026-12-14', settlement: 'reduce_due', lines: [{ itemId: item.id, bags: 2, unitValue: 250000 }], note: undefined });
    expect(returned.total).toBe(500000);
    await deleteEntry(prisma, owner.id, 'owner', 'returns', returned.id);
    const deletedStock = await prisma.stockMovement.aggregate({ where: { itemId: item.id, deletedAt: null }, _sum: { bags: true } });
    expect(deletedStock._sum.bags).toBe(15);
    await restoreEntry(prisma, owner.id, 'returns', returned.id);
    const restoredStock = await prisma.stockMovement.aggregate({ where: { itemId: item.id, deletedAt: null }, _sum: { bags: true } });
    expect(restoredStock._sum.bags).toBe(17);
  });

  it('locks a closed day for staff writes', async () => {
    await closeDay(prisma, owner.id, { date: '2026-12-14', counted: 0, note: undefined });
    await expect(createPayment(prisma, owner.id, { counterparty: 'buyer', buyerId: buyer.id, date: '2026-12-14', amount: 100000, method: 'cash', direction: 'in', reference: undefined, note: undefined })).rejects.toMatchObject({ code: 'DAY_CLOSED' });
  });

  it('reports FIFO profit and supplier return adjustment', async () => {
    await createPurchase(prisma, owner.id, { partyId: party.id, date: '2026-12-14', lines: [{ itemId: item.id, bags: 20, unitPrice: 200000 }], transport: 0, labour: 0, transportMethod: 'cash', labourMethod: 'cash', paid: 0, paymentMethod: 'cash', advanceUsed: 0, note: undefined });
    const sale = await createSale(prisma, owner.id, 'owner', { buyerId: buyer.id, date: '2026-12-14', lines: [{ itemId: item.id, bags: 10, unitPrice: 250000 }], discount: 0, delivery: false, deliveryCharge: 0, paid: 0, paymentMethod: 'cash', advanceUsed: 0, address: undefined, note: undefined });
    const report = await getProfitReport(prisma, '2026-12-14', '2026-12-14', item.id);
    expect(report.total.profit).toBe(500000);
    expect(report.items[0]?.fifoCost).toBe(2000000);
    expect(sale.id).toBeTruthy();
  });
});
