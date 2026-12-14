import type { Tx } from './prisma';

export async function nextReceiptNumber(tx: Tx, year: number): Promise<string> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`receipt:${year}`}))`;
  const row = await tx.receiptCounter.upsert({
    where: { year },
    create: { year, nextNo: 2 },
    update: { nextNo: { increment: 1 } },
  });
  const number = row.nextNo - 1;
  return `${year}-${String(number).padStart(5, '0')}`;
}
