/* eslint-disable @typescript-eslint/no-explicit-any */
import type { Db, Tx } from '../../lib/prisma';
import { AppError } from '../../lib/errors';
import { recordChange } from './changeLog.service';
import { assertDayOpen, lockAccounting } from '../closing/guard';

type Entity = 'sales' | 'purchases' | 'payments' | 'returns' | 'adjustments';
const dateOnly = (value: Date) => new Date(`${value.toISOString().slice(0, 10)}T00:00:00.000Z`);

function tableFor(entity: Entity) {
  return entity === 'sales'
    ? 'sales'
    : entity === 'purchases'
      ? 'purchases'
      : entity === 'payments'
        ? 'payments'
        : entity === 'returns'
          ? 'returns'
          : 'stock_movements';
}

async function reverseMovements(tx: Tx, sourceId: string, restore: boolean) {
  const movements = await tx.stockMovement.findMany({
    where: { sourceId, deletedAt: restore ? { not: null } : null },
  });
  for (const movement of movements) {
    if (movement.batchId) {
      const batch = await tx.batch.findUnique({ where: { id: movement.batchId } });
      const introducesBatch =
        movement.kind === 'purchase' || (movement.kind === 'correction' && movement.bags > 0);
      if (!batch || (batch.deletedAt && !introducesBatch))
        throw new AppError('CONFLICT', 'মূল স্টক ব্যাচটি সক্রিয় নেই।');
      const next = batch.bagsLeft + (restore ? movement.bags : -movement.bags);
      if (next < 0) throw new AppError('SHORT_STOCK', 'এই এন্ট্রি পুনরুদ্ধার করতে বর্তমান স্টক যথেষ্ট নয়।');
      if (!restore && introducesBatch && next !== 0)
        throw new AppError('CONFLICT', 'এই ব্যাচের স্টক অন্য লেনদেনে ব্যবহৃত হয়েছে।');
      await tx.batch.update({
        where: { id: batch.id },
        data: {
          bagsLeft: next,
          ...(introducesBatch ? { deletedAt: restore ? null : new Date() } : {}),
        },
      });
    }
    await tx.stockMovement.update({
      where: { id: movement.id },
      data: { deletedAt: restore ? null : new Date() },
    });
  }
}

async function getEntry(tx: Tx, entity: Entity, id: string, restore = false) {
  const restoreFilter = restore ? { not: null } : null;
  if (entity === 'sales')
    return tx.sale.findUnique({
      where: { id },
      include: {
        lines: { include: { batches: true } },
        allocations: { where: { deletedAt: null }, include: { payment: true } },
        returns: { where: { deletedAt: null } },
      },
    });
  if (entity === 'purchases')
    return tx.purchase.findUnique({
      where: { id },
      include: {
        lines: { include: { batches: { include: { saleLineBatches: true } } } },
        allocations: { where: { deletedAt: null }, include: { payment: true } },
        returns: { where: { deletedAt: null } },
      },
    });
  if (entity === 'payments')
    return tx.payment.findUnique({
      where: { id },
      include: { allocations: { where: { deletedAt: null } } },
    });
  if (entity === 'returns')
    return tx.return.findUnique({
      where: { id },
      include: {
        allocations: { where: { deletedAt: null } },
        lines: { include: { batches: true } },
      },
    });
  return tx.stockMovement.findMany({
    where: { adjustmentId: id, deletedAt: restoreFilter, kind: { in: ['damaged', 'correction'] } },
  });
}

export async function deleteEntry(
  prisma: Db,
  actorId: string,
  role: 'owner' | 'staff',
  entity: Entity,
  id: string,
) {
  if (role !== 'owner') throw new AppError('FORBIDDEN', 'আর্থিক এন্ট্রি মুছতে মালিকের অনুমতি লাগবে।');
  return prisma.$transaction(async (tx) => {
    await lockAccounting(tx);
    const entry = (await getEntry(tx, entity, id)) as any;
    if (!entry || (Array.isArray(entry) ? entry.length === 0 : entry.deletedAt))
      throw new AppError('NOT_FOUND');
    await assertDayOpen(tx, dateOnly(Array.isArray(entry) ? entry[0].date : entry.date), role);
    if (entity === 'payments' && entry.allocations.length)
      throw new AppError('CONFLICT', 'এই পরিশোধটি এন্ট্রিতে বরাদ্দ হয়েছে। আগে বরাদ্দ সরান।');
    if (
      (entity === 'sales' || entity === 'purchases') &&
      (entry.returns.length ||
        entry.allocations.some((a: any) => a.payment && a.payment.sourceId !== id) ||
        (entity === 'purchases' &&
          entry.lines.some((line: any) =>
            line.batches.some((batch: any) => batch.saleLineBatches.length),
          )))
    )
      throw new AppError(
        'CONFLICT',
        'সংযুক্ত ফেরত, বিক্রয় বা পরবর্তী পরিশোধ থাকায় এন্ট্রি মুছতে পারছি না।',
      );
    if (entity === 'adjustments') {
      await reverseMovements(tx, id, false);
      await recordChange(tx, {
        tableName: tableFor(entity),
        recordId: id,
        action: 'delete',
        oldData: entry,
        newData: null,
        userId: actorId,
      });
      return { id, deleted: true };
    }
    if (entity === 'sales' || entity === 'purchases' || entity === 'returns') {
      await reverseMovements(tx, id, false);
      await tx.paymentAllocation.updateMany({
        where:
          entity === 'sales'
            ? { saleId: id, deletedAt: null }
            : entity === 'purchases'
              ? { purchaseId: id, deletedAt: null }
              : { returnId: id, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      await tx.payment.updateMany({
        where: { sourceId: id, sourceType: entity.slice(0, -1) },
        data: { deletedAt: new Date() },
      });
      await (entity === 'sales'
        ? tx.sale.update({ where: { id }, data: { deletedAt: new Date() } })
        : entity === 'purchases'
          ? tx.purchase.update({ where: { id }, data: { deletedAt: new Date() } })
          : tx.return.update({ where: { id }, data: { deletedAt: new Date() } }));
    } else await tx.payment.update({ where: { id }, data: { deletedAt: new Date() } });
    await recordChange(tx, {
      tableName: tableFor(entity),
      recordId: id,
      action: 'delete',
      oldData: entry,
      newData: null,
      userId: actorId,
    });
    return { id, deleted: true };
  });
}

export async function restoreEntry(prisma: Db, actorId: string, entity: Entity, id: string) {
  return prisma.$transaction(async (tx) => {
    await lockAccounting(tx);
    const entry = (await getEntry(tx, entity, id, true)) as any;
    if (!entry || (Array.isArray(entry) ? entry.length === 0 : !entry.deletedAt))
      throw new AppError('NOT_FOUND');
    await assertDayOpen(tx, dateOnly(Array.isArray(entry) ? entry[0].date : entry.date), 'owner');
    if (entity === 'payments') {
      await tx.payment.update({ where: { id }, data: { deletedAt: null } });
    } else if (entity === 'adjustments') {
      await reverseMovements(tx, id, true);
    } else {
      await reverseMovements(tx, id, true);
      await tx.paymentAllocation.updateMany({
        where:
          entity === 'sales'
            ? { saleId: id }
            : entity === 'purchases'
              ? { purchaseId: id }
              : { returnId: id },
        data: { deletedAt: null },
      });
      await tx.payment.updateMany({ where: { sourceId: id }, data: { deletedAt: null } });
      await (entity === 'sales'
        ? tx.sale.update({ where: { id }, data: { deletedAt: null } })
        : entity === 'purchases'
          ? tx.purchase.update({ where: { id }, data: { deletedAt: null } })
          : tx.return.update({ where: { id }, data: { deletedAt: null } }));
    }
    await recordChange(tx, {
      tableName: tableFor(entity),
      recordId: id,
      action: 'restore',
      oldData: null,
      newData: { restored: true },
      userId: actorId,
    });
    return { id, restored: true };
  });
}
