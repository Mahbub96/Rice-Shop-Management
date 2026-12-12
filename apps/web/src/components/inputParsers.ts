import { takaToPaisa, type Paisa } from '@amin/shared';

const BN_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

/** Normalize Bangla digits and strip commas/spaces. */
export function normalizeDigits(raw: string): string {
  return raw
    .trim()
    .replace(/[০-৯]/g, (d) => BN_DIGIT_MAP[d] ?? d)
    .replace(/[,\s]/g, '');
}

/** Parse a taka input string (Bangla or ASCII) into integer paisa, or null if invalid. */
export function parseTakaInputToPaisa(raw: string): Paisa | null {
  const normalized = normalizeDigits(raw);
  if (!normalized) return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  return takaToPaisa(Number(normalized));
}

/** Parse a whole-bag input string (Bangla or ASCII) into a non-negative integer, or null if invalid. */
export function parseBagsInput(raw: string): number | null {
  const normalized = normalizeDigits(raw);
  if (!normalized) return 0;
  if (!/^\d+$/.test(normalized)) return null;
  return Number.parseInt(normalized, 10);
}
