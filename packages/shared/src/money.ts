/**
 * Money is always an integer number of paisa (1 taka = 100 paisa). See SRS C-3, BR-9.
 * DTOs carry paisa as a JS number; the API stores it as BigInt. Values stay far below
 * Number.MAX_SAFE_INTEGER (about 90 trillion taka), so number is safe on the wire.
 */

export type Paisa = number;

export const PAISA_PER_TAKA = 100;

export function assertPaisa(value: number, label = 'amount'): asserts value is Paisa {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${label} must be a whole number of paisa, got ${value}`);
  }
}

/** Convert taka (may have up to 2 decimals) to paisa, rounding half away from zero. */
export function takaToPaisa(taka: number): Paisa {
  const paisa = Math.sign(taka) * Math.round(Math.abs(taka) * PAISA_PER_TAKA);
  assertPaisa(paisa);
  return paisa;
}

export function paisaToTaka(paisa: Paisa): number {
  return paisa / PAISA_PER_TAKA;
}

/** bags × price per bag, in paisa. */
export function lineAmount(bags: number, unitPrice: Paisa): Paisa {
  if (!Number.isSafeInteger(bags)) throw new RangeError('bags must be a whole number');
  const amount = bags * unitPrice;
  assertPaisa(amount);
  return amount;
}

export function sumPaisa(values: readonly Paisa[]): Paisa {
  let total = 0;
  for (const v of values) total += v;
  assertPaisa(total);
  return total;
}

export interface SaleTotalInput {
  lines: readonly { bags: number; unitPrice: Paisa }[];
  discount: Paisa;
  deliveryCharge: Paisa;
}

/** BR-1: total = Σ (bags × price) − discount + delivery charge. */
export function saleTotal({ lines, discount, deliveryCharge }: SaleTotalInput): Paisa {
  const gross = sumPaisa(lines.map((l) => lineAmount(l.bags, l.unitPrice)));
  return gross - discount + deliveryCharge;
}

/**
 * PRO-4 / BR-5: spread transport + labour equally across the bags of a purchase.
 * Returns the extra cost per bag in paisa. Integer division leaves a small remainder,
 * which is returned so the caller can add it to the first batch and keep totals exact.
 */
export function spreadPerBag(extraCost: Paisa, totalBags: number): { perBag: Paisa; remainder: Paisa } {
  if (totalBags <= 0) return { perBag: 0, remainder: extraCost };
  const perBag = Math.floor(extraCost / totalBags);
  return { perBag, remainder: extraCost - perBag * totalBags };
}
