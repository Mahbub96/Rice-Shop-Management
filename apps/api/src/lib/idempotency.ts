import { createHash } from 'node:crypto';
import type { Tx } from './prisma';
import { AppError } from './errors';

export function requestHash(input: unknown): string {
  return createHash('sha256').update(JSON.stringify(input)).digest('hex');
}

export async function claimIdempotency(tx: Tx, actorId: string, operation: string, key: string | undefined, input: unknown) {
  if (!key) return null;
  const hash = requestHash(input);
  const existing = await tx.idempotencyKey.findUnique({ where: { actorId_operation_key: { actorId, operation, key } } });
  if (existing) {
    if (existing.requestHash !== hash) throw new AppError('CONFLICT', 'এই অনুরোধের চাবি অন্য তথ্যের জন্য ব্যবহার হয়েছে।');
    return existing;
  }
  return tx.idempotencyKey.create({ data: { actorId, operation, key, requestHash: hash } });
}
