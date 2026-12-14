import type { SaleInput } from '@amin/shared';
import { AppError, toPaisaNumber } from '../../lib/errors';
import type { Db, Tx } from '../../lib/prisma';
import { recordChange } from '../audit/changeLog.service';
import { takeFifo } from '../stock/fifo.engine';
import { nextReceiptNumber } from '../../lib/receipt';
import { claimIdempotency } from '../../lib/idempotency';
import { assertDayOpen } from '../closing/guard';

const asDate = (value: string) => new Date(`${value}T00:00:00.000Z`);

async function consumeAdvance(tx: Tx, buyerId: string, saleId: string, amount: bigint, date: Date) {
  let remaining = amount;
  const payments = await tx.payment.findMany({
    where: {
      buyerId,
      counterparty: 'buyer',
      direction: 'in',
      date: { lte: date },
      deletedAt: null,
    },
    include: { allocations: true },
    orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
  });
  for (const payment of payments) {
    if (remaining <= 0n) break;
    const used = payment.allocations
      .filter((a: { deletedAt?: Date | null }) => !a.deletedAt)
      .reduce((n: bigint, a: { amount: bigint }) => n + a.amount, 0n);
    const available = payment.amount - used;
    if (available <= 0n) continue;
    const part = available < remaining ? available : remaining;
    await tx.paymentAllocation.create({ data: { paymentId: payment.id, saleId, amount: part } });
    remaining -= BigInt(part);
  }
  if (remaining > 0n) throw new AppError('VALIDATION', 'ক্রেতার অগ্রিম যথেষ্ট নয়।');
}

export async function createSale(
  prisma: Db,
  actorId: string,
  role: 'owner' | 'staff',
  input: SaleInput,
  idempotencyKey?: string,
) {
  const date = asDate(input.date);
  return prisma.$transaction(async (tx) => {
    await assertDayOpen(tx, date, role);
    const claim = await claimIdempotency(tx, actorId, 'sale', idempotencyKey, input);
    if (claim?.recordId) return { id: claim.recordId, replayed: true };
    const settings = await tx.setting.findUnique({ where: { id: 1 } });
    const buyer = input.buyerId
      ? await tx.buyer.findUnique({ where: { id: input.buyerId } })
      : null;
    if (input.buyerId && (!buyer || !buyer.active))
      throw new AppError('NOT_FOUND', 'ক্রেতা পাওয়া যায়নি।');
    const gross = input.lines.reduce((n, l) => n + BigInt(l.bags) * BigInt(l.unitPrice), 0n);
    if (input.discount > Number(gross))
      throw new AppError('VALIDATION', 'ছাড় মোট বিক্রয়ের চেয়ে বেশি হতে পারবে না।');
    if (role === 'staff' && BigInt(input.discount) > (settings?.staffDiscountLimit ?? 0n))
      throw new AppError('DISCOUNT_OVER_LIMIT');
    if (!input.delivery && input.deliveryCharge !== 0)
      throw new AppError('VALIDATION', 'ডেলিভারি না হলে ডেলিভারি চার্জ শূন্য হতে হবে।');
    const total = gross - BigInt(input.discount) + BigInt(input.deliveryCharge);
    const settled = BigInt(input.paid) + BigInt(input.advanceUsed);
    if (!input.buyerId && (input.paymentMethod !== 'cash' || settled !== total))
      throw new AppError('VALIDATION', 'ওয়াক-ইন বিক্রয় সম্পূর্ণ নগদে পরিশোধ করতে হবে।');
    if (settled > total) throw new AppError('VALIDATION', 'মোটের চেয়ে বেশি পরিশোধ করা যাবে না।');
    const receiptNo = await nextReceiptNumber(tx, Number(input.date.slice(0, 4)));
    const sale = await tx.sale.create({
      data: {
        receiptNo,
        buyerId: input.buyerId ?? null,
        date,
        discount: BigInt(input.discount),
        delivery: input.delivery,
        deliveryCharge: BigInt(input.deliveryCharge),
        address: input.address ?? null,
        promisedDate: input.promisedDate ? asDate(input.promisedDate) : null,
        note: input.note ?? null,
        createdById: actorId,
      },
    });
    for (const line of input.lines) {
      const item = await tx.item.findUnique({ where: { id: line.itemId } });
      if (!item || !item.active) throw new AppError('NOT_FOUND', 'চাল পাওয়া যায়নি।');
      if (role === 'staff' && BigInt(line.unitPrice) !== item.sellPrice)
        throw new AppError('PRICE_LOCKED');
      const takes = await takeFifo(tx, line.itemId, line.bags, date);
      const sl = await tx.saleLine.create({
        data: {
          saleId: sale.id,
          itemId: line.itemId,
          bags: line.bags,
          unitPrice: BigInt(line.unitPrice),
        },
      });
      for (const take of takes) {
        await tx.saleLineBatch.create({
          data: {
            saleLineId: sl.id,
            batchId: take.batchId,
            bags: take.bags,
            unitCost: take.unitCost,
          },
        });
        const batch = await tx.batch.findUnique({ where: { id: take.batchId } });
        if (batch)
          await tx.stockMovement.create({
            data: {
              itemId: line.itemId,
              locationId: batch.locationId,
              batchId: batch.id,
              bags: -take.bags,
              unitCost: take.unitCost,
              kind: 'sale',
              sourceId: sale.id,
              date,
              createdById: actorId,
            },
          });
      }
    }
    if (input.paid > 0) {
      const payment = await tx.payment.create({
        data: {
          counterparty: input.buyerId ? 'buyer' : 'walk_in',
          buyerId: input.buyerId ?? null,
          date,
          amount: BigInt(input.paid),
          method: input.paymentMethod,
          direction: 'in',
          note: 'বিক্রয়ের সময় পরিশোধ',
          sourceId: sale.id,
          sourceType: 'sale',
          createdById: actorId,
        },
      });
      await tx.paymentAllocation.create({
        data: { paymentId: payment.id, saleId: sale.id, amount: BigInt(input.paid) },
      });
    }
    if (input.advanceUsed > 0) {
      if (!input.buyerId)
        throw new AppError('VALIDATION', 'ওয়াক-ইন বিক্রয়ে অগ্রিম ব্যবহার করা যাবে না।');
      await consumeAdvance(tx, input.buyerId, sale.id, BigInt(input.advanceUsed), date);
    }
    await recordChange(tx, {
      tableName: 'sales',
      recordId: sale.id,
      action: 'create',
      oldData: null,
      newData: { receiptNo },
      userId: actorId,
    });
    if (claim)
      await tx.idempotencyKey.update({ where: { id: claim.id }, data: { recordId: sale.id } });
    return {
      id: sale.id,
      receiptNo,
      total: toPaisaNumber(total),
      paid: input.paid,
      advanceUsed: input.advanceUsed,
      due: toPaisaNumber(total - settled),
    };
  });
}

export async function getReceipt(prisma: Db, id: string) {
  const sale = await prisma.sale.findUnique({
    where: { id },
    include: {
      buyer: true,
      lines: { include: { item: true } },
      allocations: true,
      createdBy: true,
    },
  });
  if (!sale || sale.deletedAt) throw new AppError('NOT_FOUND');
  const total =
    sale.lines.reduce((n, l) => n + BigInt(l.bags) * l.unitPrice, 0n) -
    sale.discount +
    sale.deliveryCharge;
  const paid = sale.allocations.filter((a) => !a.deletedAt).reduce((n, a) => n + a.amount, 0n);
  let previousDue = 0n;
  if (sale.buyerId) {
    const beforeSale = {
      OR: [{ date: { lt: sale.date } }, { date: sale.date, createdAt: { lt: sale.createdAt } }],
    };
    const earlier = await prisma.sale.findMany({
      where: { buyerId: sale.buyerId, deletedAt: null, ...beforeSale },
      include: {
        lines: true,
        allocations: {
          where: {
            deletedAt: null,
            createdAt: { lt: sale.createdAt },
            OR: [
              { payment: { deletedAt: null, ...beforeSale } },
              { return: { deletedAt: null, ...beforeSale } },
            ],
          },
        },
      },
    });
    previousDue = earlier.reduce((sum, previous) => {
      const total =
        previous.kind === 'opening'
          ? previous.openingAmount
          : previous.lines.reduce(
              (amount, line) => amount + BigInt(line.bags) * line.unitPrice,
              0n,
            ) -
            previous.discount +
            previous.deliveryCharge;
      const paid = previous.allocations.reduce(
        (amount, allocation) => amount + allocation.amount,
        0n,
      );
      return sum + (total > paid ? total - paid : 0n);
    }, 0n);
  }
  return {
    receiptNo: sale.receiptNo,
    date: sale.date.toISOString().slice(0, 10),
    buyer: sale.buyer ? { name: sale.buyer.name, phone: sale.buyer.phone } : null,
    lines: sale.lines.map((l) => ({
      itemId: l.itemId,
      brand: l.item.brand,
      bagKg: l.item.bagKg.toNumber(),
      bags: l.bags,
      unitPrice: toPaisaNumber(l.unitPrice),
      amount: toPaisaNumber(BigInt(l.bags) * l.unitPrice),
    })),
    discount: toPaisaNumber(sale.discount),
    deliveryCharge: toPaisaNumber(sale.deliveryCharge),
    total: toPaisaNumber(total),
    paid: toPaisaNumber(paid),
    due: toPaisaNumber(total - paid),
    previousDue: toPaisaNumber(previousDue),
    staffName: sale.createdBy.name,
  };
}
