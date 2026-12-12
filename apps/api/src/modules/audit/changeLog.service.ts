import type { ChangeAction } from '@amin/shared';
import type { Prisma } from '../../generated/prisma/client';
import type { Tx } from '../../lib/prisma';

function toJsonSafe(value: unknown): Prisma.InputJsonValue | undefined {
  if (value === undefined || value === null) return undefined;
  return JSON.parse(
    JSON.stringify(value, (_k, v) => (typeof v === 'bigint' ? v.toString() : v)),
  ) as Prisma.InputJsonValue;
}

export interface RecordChangeInput {
  tableName: string;
  recordId: string;
  action: ChangeAction;
  oldData?: unknown;
  newData?: unknown;
  userId: string;
}

/**
 * Append-only audit log writer (FR-LOG-1).
 * Must be called inside the same Prisma transaction as the data mutation.
 */
export async function recordChange(tx: Tx, input: RecordChangeInput): Promise<void> {
  await tx.changeLog.create({
    data: {
      tableName: input.tableName,
      recordId: input.recordId,
      action: input.action,
      old: toJsonSafe(input.oldData),
      new: toJsonSafe(input.newData),
      userId: input.userId,
    },
  });
}
