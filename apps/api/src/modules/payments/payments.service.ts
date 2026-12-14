import type { PaymentInput } from '@amin/shared';
import { AppError, toPaisaNumber } from '../../lib/errors';
import type { Db } from '../../lib/prisma';
import { recordChange } from '../audit/changeLog.service';
import { allocateOldestDue } from './allocation.engine';
import { claimIdempotency } from '../../lib/idempotency';
import { assertDayOpen } from '../closing/guard';
const asDate = (v: string) => new Date(`${v}T00:00:00.000Z`);
export async function createPayment(
  prisma: Db,
  actorId: string,
  input: PaymentInput,
  idempotencyKey?: string,
) {
  return prisma.$transaction(async (tx) => {
    await assertDayOpen(tx, asDate(input.date), 'staff');
    const claim = await claimIdempotency(tx, actorId, 'payment', idempotencyKey, input);
    if (claim?.recordId) return { id: claim.recordId, replayed: true };
    const ownerId = input.counterparty === 'buyer' ? input.buyerId : input.partyId;
    if (!ownerId) throw new AppError('VALIDATION', 'ক্রেতা বা পার্টি নির্বাচন করুন।');
    if (
      (input.counterparty === 'buyer' && input.partyId) ||
      (input.counterparty === 'party' && input.buyerId)
    )
      throw new AppError('VALIDATION', 'একটি মাত্র পক্ষ নির্বাচন করুন।');
    if (
      (input.counterparty === 'buyer' && input.direction !== 'in') ||
      (input.counterparty === 'party' && input.direction !== 'out')
    )
      throw new AppError('VALIDATION', 'লেনদেনের দিক সঠিক নয়।');
    const payment = await tx.payment.create({
      data: {
        counterparty: input.counterparty,
        buyerId: input.counterparty === 'buyer' ? ownerId : null,
        partyId: input.counterparty === 'party' ? ownerId : null,
        date: asDate(input.date),
        amount: BigInt(input.amount),
        method: input.method,
        direction: input.direction,
        reference: input.reference ?? null,
        note: input.note ?? null,
        createdById: actorId,
      },
    });
    let remaining = BigInt(input.amount);
    if (input.saleId || input.purchaseId) {
      const target = input.saleId
        ? await tx.sale.findUnique({
            where: { id: input.saleId },
            include: { lines: true, allocations: true },
          })
        : await tx.purchase.findUnique({
            where: { id: input.purchaseId },
            include: { lines: true, allocations: true },
          });
      if (input.saleId && input.purchaseId) throw new AppError('VALIDATION');
      if (!target || target.deletedAt || target.date > asDate(input.date))
        throw new AppError('NOT_FOUND');
      if (
        input.saleId &&
        (input.counterparty !== 'buyer' ||
          (target as unknown as { buyerId?: string }).buyerId !== ownerId)
      )
        throw new AppError('VALIDATION', 'এই বিক্রয়টি নির্বাচিত ক্রেতার নয়।');
      if (
        input.purchaseId &&
        (input.counterparty !== 'party' ||
          (target as unknown as { partyId?: string }).partyId !== ownerId)
      )
        throw new AppError('VALIDATION', 'এই ক্রয়টি নির্বাচিত পার্টির নয়।');
      const saleFields = target as unknown as { deliveryCharge?: bigint; discount?: bigint };
      const gross =
        target.kind === 'opening'
          ? target.openingAmount
          : target.lines.reduce((n, l) => n + BigInt(l.bags) * l.unitPrice, 0n) +
            (input.saleId ? (saleFields.deliveryCharge ?? 0n) - (saleFields.discount ?? 0n) : 0n);
      const already =
        target.allocations
          ?.filter((a: { deletedAt?: Date | null }) => !a.deletedAt)
          .reduce((n: bigint, a: { amount: bigint }) => n + a.amount, 0n) ?? 0n;
      const applied = remaining < gross - already ? remaining : gross - already;
      if (applied > 0n)
        await tx.paymentAllocation.create({
          data: {
            paymentId: payment.id,
            saleId: input.saleId,
            purchaseId: input.purchaseId,
            amount: applied,
          },
        });
      if (applied > 0n) remaining -= applied;
    } else {
      remaining = await allocateOldestDue(
        tx,
        input.counterparty,
        ownerId,
        remaining,
        asDate(input.date),
        payment.id,
      );
    }
    await recordChange(tx, {
      tableName: 'payments',
      recordId: payment.id,
      action: 'create',
      oldData: null,
      newData: { amount: input.amount },
      userId: actorId,
    });
    if (claim)
      await tx.idempotencyKey.update({ where: { id: claim.id }, data: { recordId: payment.id } });
    return {
      id: payment.id,
      amount: toPaisaNumber(payment.amount),
      allocated: toPaisaNumber(BigInt(input.amount) - remaining),
      advance: toPaisaNumber(remaining),
    };
  });
}
