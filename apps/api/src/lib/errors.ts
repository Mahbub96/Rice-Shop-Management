import { ERROR_CODES, type ErrorCode } from '@amin/shared';

export class AppError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ErrorCode, message?: string, details?: unknown) {
    const def = ERROR_CODES[code];
    super(message ?? def.message);
    this.name = 'AppError';
    this.code = code;
    this.status = def.status;
    this.details = details;
  }
}

/** Convert BigInt paisa from Prisma to safe JS numbers for JSON DTOs (Architecture §14). */
export function toPaisaNumber(value: bigint): number {
  const n = Number(value);
  if (!Number.isSafeInteger(n)) {
    throw new RangeError(`BigInt value ${value.toString()} exceeds safe integer range`);
  }
  return n;
}
