import type { Tx } from '../../lib/prisma';

export async function allocateOldestDue(
  tx: Tx,
  counterparty: 'buyer' | 'party',
  ownerId: string,
  amount: bigint,
  date: Date,
  paymentId: string,
  saleId?: string,
  purchaseId?: string,
): Promise<bigint> {
  const entries = counterparty === 'buyer'
    ? await tx.sale.findMany({ where: { buyerId: ownerId, date: { lte: date }, deletedAt: null }, include: { allocations: true, lines: true }, orderBy: [{ date: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }] })
    : await tx.purchase.findMany({ where: { partyId: ownerId, date: { lte: date }, deletedAt: null }, include: { allocations: true, lines: true }, orderBy: [{ date: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }] });
  let remaining = amount;
  for (const entry of entries) {
    if (remaining <= 0n) break;
    const lineTotal = (entry as { kind: string; openingAmount?: bigint }).kind === 'opening'
      ? BigInt((entry as { openingAmount: bigint }).openingAmount)
      : entry.lines.reduce((n, l) => n + BigInt(l.bags) * l.unitPrice, 0n);
    const gross = counterparty === 'buyer' && (entry as { kind: string }).kind !== 'opening'
      ? lineTotal - (entry as unknown as { discount: bigint; deliveryCharge: bigint }).discount + (entry as unknown as { discount: bigint; deliveryCharge: bigint }).deliveryCharge
      : lineTotal;
    const allocated = entry.allocations.filter((a) => !a.deletedAt).reduce((n, a) => n + a.amount, 0n);
    const due = gross - allocated;
    if (due <= 0n) continue;
    const applied = due < remaining ? due : remaining;
    await tx.paymentAllocation.create({ data: { paymentId, saleId: counterparty === 'buyer' ? (saleId ?? entry.id) : undefined, purchaseId: counterparty === 'party' ? (purchaseId ?? entry.id) : undefined, amount: applied } });
    remaining -= applied;
  }
  return remaining;
}
