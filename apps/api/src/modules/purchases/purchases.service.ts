import type { PurchaseInput } from '@amin/shared';
import { AppError, toPaisaNumber } from '../../lib/errors';
import type { Db, Tx } from '../../lib/prisma';
import { recordChange } from '../audit/changeLog.service';
import { claimIdempotency } from '../../lib/idempotency';
import { assertDayOpen } from '../closing/guard';

const asDate = (value: string) => new Date(`${value}T00:00:00.000Z`);

async function consumePartyAdvance(tx: Tx, partyId: string, purchaseId: string, amount: bigint, date: Date) {
  let remaining = amount;
  const payments = await tx.payment.findMany({ where: { partyId, counterparty: 'party', direction: 'out', date: { lte: date }, deletedAt: null }, include: { allocations: true }, orderBy: [{ date: 'asc' }, { createdAt: 'asc' }] });
  for (const payment of payments) {
    if (remaining <= 0n) break;
    const used = payment.allocations.filter((a: { deletedAt?: Date | null }) => !a.deletedAt).reduce((n: bigint, a: { amount: bigint }) => n + a.amount, 0n);
    const available = payment.amount - used;
    if (available <= 0n) continue;
    const part = available < remaining ? available : remaining;
    await tx.paymentAllocation.create({ data: { paymentId: payment.id, purchaseId, amount: part } });
    remaining -= part;
  }
  if (remaining > 0n) throw new AppError('VALIDATION', 'পার্টির অগ্রিম যথেষ্ট নয়।');
}

export async function createPurchase(prisma: Db, actorId: string, input: PurchaseInput, idempotencyKey?: string) {
  const date = asDate(input.date);
  return prisma.$transaction(async (tx) => {
    await assertDayOpen(tx,date,'staff');
    const claim = await claimIdempotency(tx, actorId, 'purchase', idempotencyKey, input);
    if (claim?.recordId) return { id: claim.recordId, replayed: true };
    const party = await tx.party.findUnique({ where: { id: input.partyId } });
    if (!party || !party.active) throw new AppError('NOT_FOUND', 'পার্টি পাওয়া যায়নি।');
    const location = await tx.location.findFirst({ where: { isDefault: true } });
    if (!location) throw new AppError('NOT_FOUND', 'ডিফল্ট লোকেশন পাওয়া যায়নি।');
    const itemIds = [...new Set(input.lines.map((l) => l.itemId))];
    const items = await tx.item.findMany({ where: { id: { in: itemIds }, active: true } });
    if (items.length !== itemIds.length) throw new AppError('NOT_FOUND', 'কোনো চাল নিষ্ক্রিয় বা পাওয়া যায়নি।');
    const goods = input.lines.reduce((n, l) => n + BigInt(l.bags) * BigInt(l.unitPrice), 0n);
    const total = goods + BigInt(input.transport) + BigInt(input.labour);
    const settled = BigInt(input.paid) + BigInt(input.advanceUsed);
    if (settled > goods) throw new AppError('VALIDATION', 'পার্টির বিলের চেয়ে বেশি টাকা দেওয়া যাবে না।');
    const purchase = await tx.purchase.create({ data: { partyId: input.partyId, date, transport: BigInt(input.transport), labour: BigInt(input.labour), transportMethod: input.transportMethod, labourMethod: input.labourMethod, note: input.note ?? null, createdById: actorId } });
    const totalBags = input.lines.reduce((n, l) => n + l.bags, 0);
    const extra = BigInt(input.transport + input.labour);
    const baseExtra = totalBags ? extra / BigInt(totalBags) : 0n;
    let remainder = totalBags ? extra % BigInt(totalBags) : 0n;
    for (const line of input.lines) {
      const pl = await tx.purchaseLine.create({ data: { purchaseId: purchase.id, itemId: line.itemId, bags: line.bags, unitPrice: BigInt(line.unitPrice) } });
      const extraBags = Number(remainder > BigInt(line.bags) ? BigInt(line.bags) : remainder);
      remainder -= BigInt(extraBags);
      if (extraBags > 0) {
        const b = await tx.batch.create({ data: { purchaseLineId: pl.id, itemId: line.itemId, locationId: location.id, bagsIn: extraBags, bagsLeft: extraBags, unitCost: BigInt(line.unitPrice) + baseExtra + 1n, receivedAt: date } });
        await tx.stockMovement.create({ data: { itemId: line.itemId, locationId: location.id, batchId: b.id, bags: extraBags, unitCost: b.unitCost, kind: 'purchase', sourceId: purchase.id, date, createdById: actorId } });
      }
      const remainingBags = line.bags - extraBags;
      if (remainingBags > 0) {
        const b = await tx.batch.create({ data: { purchaseLineId: extraBags > 0 ? null : pl.id, itemId: line.itemId, locationId: location.id, bagsIn: remainingBags, bagsLeft: remainingBags, unitCost: BigInt(line.unitPrice) + baseExtra, receivedAt: date } });
        await tx.stockMovement.create({ data: { itemId: line.itemId, locationId: location.id, batchId: b.id, bags: remainingBags, unitCost: b.unitCost, kind: 'purchase', sourceId: purchase.id, date, createdById: actorId } });
      }
    }
    if (input.paid > 0) {
      const payment = await tx.payment.create({ data: { counterparty: 'party', partyId: input.partyId, date, amount: BigInt(input.paid), method: input.paymentMethod, direction: 'out', note: 'ক্রয়ের সময় পরিশোধ', sourceId: purchase.id, sourceType: 'purchase', createdById: actorId } });
      await tx.paymentAllocation.create({ data: { paymentId: payment.id, purchaseId: purchase.id, amount: BigInt(input.paid) } });
    }
    if (input.advanceUsed > 0) {
      await consumePartyAdvance(tx, input.partyId, purchase.id, BigInt(input.advanceUsed), date);
    }
    await recordChange(tx, { tableName: 'purchases', recordId: purchase.id, action: 'create', oldData: null, newData: { total: total.toString() }, userId: actorId });
    if (claim) await tx.idempotencyKey.update({ where: { id: claim.id }, data: { recordId: purchase.id } });
    return { id: purchase.id, total: toPaisaNumber(total), goodsTotal: toPaisaNumber(goods), paid: input.paid, advanceUsed: input.advanceUsed, due: toPaisaNumber(goods - settled) };
  });
}
