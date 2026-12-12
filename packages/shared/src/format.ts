import { SHOP_TIME_ZONE } from './dates';
import { paisaToTaka, type Paisa } from './money';

/** UX-2, UX-8: Bangla digits, taka with thousands separators, dates with month names. */

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export function toBnDigits(value: string | number): string {
  return String(value).replace(/[0-9]/g, (d) => BN_DIGITS[Number(d)]!);
}

/** Group digits in the South Asian style: 12,34,567. */
function groupSouthAsian(integerPart: string): string {
  if (integerPart.length <= 3) return integerPart;
  const last3 = integerPart.slice(-3);
  const rest = integerPart.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return `${rest},${last3}`;
}

/** Format a number with Bangla digits and grouping, e.g. 1250000 → "১২,৫০,০০০". */
export function formatBnNumber(value: number, fractionDigits = 0): string {
  const negative = value < 0;
  const fixed = Math.abs(value).toFixed(fractionDigits);
  const [intPart = '0', fracPart] = fixed.split('.');
  const grouped = groupSouthAsian(intPart) + (fracPart ? `.${fracPart}` : '');
  return toBnDigits((negative ? '-' : '') + grouped);
}

/** Paisa to a taka string shown to users, e.g. 1250000 → "১২,৫০০ টাকা". Whole taka (BR-9). */
export function formatTaka(paisa: Paisa, { withUnit = true } = {}): string {
  const taka = Math.round(paisaToTaka(paisa));
  const text = formatBnNumber(taka);
  return withUnit ? `${text} টাকা` : text;
}

const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

/** 'YYYY-MM-DD' → "১২ ডিসেম্বর ২০২৬". */
export function formatBnDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  return `${toBnDigits(d)} ${BN_MONTHS[m - 1]} ${toBnDigits(y)}`;
}

const timeFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: SHOP_TIME_ZONE,
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

/** Instant → "৩:০৫ PM" style time in Bangla digits, shop time zone. */
export function formatBnTime(instant: Date): string {
  const text = timeFormatter.format(instant).replace(/am/i, 'পূর্বাহ্ণ').replace(/pm/i, 'অপরাহ্ণ');
  return toBnDigits(text);
}
