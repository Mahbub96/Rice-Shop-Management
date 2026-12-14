import type { Tx } from '../../lib/prisma';
import { AppError } from '../../lib/errors';

// Serialize accounting writes and cash snapshots for this single-shop database.
export async function lockAccounting(tx: Tx) {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(4127, 1)`;
}

export async function assertDayOpen(tx: Tx, date: Date, role: 'owner' | 'staff') {
  await lockAccounting(tx);
  const closing = await tx.cashClosing.findUnique({ where: { date } });
  if (closing && !closing.reopened)
    throw new AppError('DAY_CLOSED', role === 'owner' ? 'দিনটি আগে পুনরায় খুলতে হবে।' : undefined);
}
