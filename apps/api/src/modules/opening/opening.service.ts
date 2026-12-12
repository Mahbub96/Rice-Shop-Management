import type { OpeningBalancesInput, OpeningBalancesSummaryDto } from '@amin/shared';
import { AppError, toPaisaNumber } from '../../lib/errors';
import type { Db } from '../../lib/prisma';
import { recordChange } from '../audit/changeLog.service';

export async function getOpeningBalances(prisma: Db): Promise<OpeningBalancesSummaryDto> {
  const [batches, openingSales, openingPurchases, openingPayments] = await Promise.all([
    prisma.batch.findMany({
      where: { kind: 'opening', deletedAt: null },
      include: { item: true },
      orderBy: { item: { brand: 'asc' } },
    }),
    prisma.sale.findMany({
      where: { kind: 'opening', deletedAt: null, buyerId: { not: null } },
      include: { buyer: true },
    }),
    prisma.purchase.findMany({
      where: { kind: 'opening', deletedAt: null },
      include: { party: true },
    }),
    prisma.payment.findMany({
      where: { kind: 'opening', deletedAt: null },
      include: { buyer: true, party: true },
    }),
  ]);

  const firstDate =
    batches[0]?.receivedAt.toISOString().slice(0, 10) ??
    openingSales[0]?.date.toISOString().slice(0, 10) ??
    openingPurchases[0]?.date.toISOString().slice(0, 10) ??
    openingPayments[0]?.date.toISOString().slice(0, 10) ??
    null;

  return {
    date: firstDate,
    stock: batches.map((b) => ({
      itemId: b.itemId,
      brand: b.item.brand,
      bagKg: b.item.bagKg.toNumber(),
      bags: b.bagsIn,
      unitCost: toPaisaNumber(b.unitCost),
    })),
    buyers: [
      ...openingSales
        .filter((s) => s.buyer)
        .map((s) => ({
          buyerId: s.buyerId!,
          name: s.buyer!.name,
          kind: 'due' as const,
          amount: toPaisaNumber(s.openingAmount),
        })),
      ...openingPayments
        .filter((p) => p.counterparty === 'buyer' && p.buyer)
        .map((p) => ({
          buyerId: p.buyerId!,
          name: p.buyer!.name,
          kind: 'advance' as const,
          amount: toPaisaNumber(p.amount),
        })),
    ],
    parties: [
      ...openingPurchases.map((p) => ({
        partyId: p.partyId,
        name: p.party.name,
        kind: 'payable' as const,
        amount: toPaisaNumber(p.openingAmount),
      })),
      ...openingPayments
        .filter((p) => p.counterparty === 'party' && p.party)
        .map((p) => ({
          partyId: p.partyId!,
          name: p.party!.name,
          kind: 'advance' as const,
          amount: toPaisaNumber(p.amount),
        })),
    ],
  };
}

export async function saveOpeningBalances(
  prisma: Db,
  actorId: string,
  input: OpeningBalancesInput,
): Promise<OpeningBalancesSummaryDto> {
  const defaultLocation = await prisma.location.findFirst({ where: { isDefault: true } });
  if (!defaultLocation) {
    throw new AppError('NOT_FOUND', 'ডিফল্ট স্টোর লোকেশন পাওয়া যায়নি।');
  }

  const openingDate = new Date(`${input.date}T00:00:00Z`);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    // Safety guard: block overwriting opening batches that have already been partially sold
    const existingBatches = await tx.batch.findMany({
      where: { kind: 'opening', deletedAt: null },
    });
    for (const batch of existingBatches) {
      if (batch.bagsLeft < batch.bagsIn) {
        throw new AppError(
          'CONFLICT',
          'শুরুর স্টক থেকে ইতিমধ্যে বিক্রি হয়ে গেছে, তাই পরিবর্তন করা যাবে না।',
        );
      }
    }

    // Soft-delete previous untouched opening entries
    if (existingBatches.length > 0) {
      const batchIds = existingBatches.map((b) => b.id);
      await tx.batch.updateMany({
        where: { id: { in: batchIds } },
        data: { deletedAt: now },
      });
      await tx.stockMovement.updateMany({
        where: { kind: 'opening', deletedAt: null },
        data: { deletedAt: now },
      });
    }

    await tx.sale.updateMany({
      where: { kind: 'opening', deletedAt: null },
      data: { deletedAt: now },
    });
    await tx.purchase.updateMany({
      where: { kind: 'opening', deletedAt: null },
      data: { deletedAt: now },
    });
    await tx.payment.updateMany({
      where: { kind: 'opening', deletedAt: null },
      data: { deletedAt: now },
    });

    // Insert new opening stock batches + movements
    for (const s of input.stock) {
      const batch = await tx.batch.create({
        data: {
          kind: 'opening',
          itemId: s.itemId,
          locationId: defaultLocation.id,
          bagsIn: s.bags,
          bagsLeft: s.bags,
          unitCost: BigInt(s.unitCost),
          receivedAt: openingDate,
        },
      });
      await tx.stockMovement.create({
        data: {
          itemId: s.itemId,
          locationId: defaultLocation.id,
          batchId: batch.id,
          bags: s.bags,
          unitCost: BigInt(s.unitCost),
          kind: 'opening',
          sourceId: batch.id,
          date: openingDate,
          note: 'শুরুর স্টক',
          createdById: actorId,
        },
      });
    }

    // Insert opening buyer dues / advances
    for (const b of input.buyers) {
      if (b.kind === 'due') {
        await tx.sale.create({
          data: {
            kind: 'opening',
            buyerId: b.buyerId,
            date: openingDate,
            openingAmount: BigInt(b.amount),
            note: 'শুরুর বাকি',
            createdById: actorId,
          },
        });
      } else {
        await tx.payment.create({
          data: {
            kind: 'opening',
            counterparty: 'buyer',
            buyerId: b.buyerId,
            date: openingDate,
            amount: BigInt(b.amount),
            method: 'cash',
            direction: 'in',
            note: 'শুরুর অগ্রিম',
            createdById: actorId,
          },
        });
      }
    }

    // Insert opening party payables / advances
    for (const p of input.parties) {
      if (p.kind === 'payable') {
        await tx.purchase.create({
          data: {
            kind: 'opening',
            partyId: p.partyId,
            date: openingDate,
            openingAmount: BigInt(p.amount),
            note: 'শুরুর পাওনা',
            createdById: actorId,
          },
        });
      } else {
        await tx.payment.create({
          data: {
            kind: 'opening',
            counterparty: 'party',
            partyId: p.partyId,
            date: openingDate,
            amount: BigInt(p.amount),
            method: 'cash',
            direction: 'out',
            note: 'শুরুর অগ্রিম',
            createdById: actorId,
          },
        });
      }
    }

    await recordChange(tx, {
      tableName: 'opening_balances',
      recordId: defaultLocation.id,
      action: 'edit',
      oldData: null,
      newData: input,
      userId: actorId,
    });
  });

  return getOpeningBalances(prisma);
}
