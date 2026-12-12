/**
 * Business dates are calendar dates in Asia/Dhaka (SRS A-3), written as 'YYYY-MM-DD'.
 */

export const SHOP_TIME_ZONE = 'Asia/Dhaka';

const isoDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: SHOP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The shop's business date for an instant, as 'YYYY-MM-DD'. */
export function businessDate(instant: Date = new Date()): string {
  return isoDateFormatter.format(instant);
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function isIsoDate(value: string): boolean {
  if (!ISO_DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Whole days from `from` to `to` (both 'YYYY-MM-DD'). */
export function daysBetween(from: string, to: string): number {
  const ms = Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`);
  return Math.round(ms / 86_400_000);
}
