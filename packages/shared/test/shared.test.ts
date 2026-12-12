import { describe, expect, it } from 'vitest';
import { lineAmount, saleTotal, spreadPerBag, takaToPaisa } from '../src/money';
import { formatBnDate, formatBnNumber, formatTaka, toBnDigits } from '../src/format';
import { businessDate, daysBetween, isIsoDate } from '../src/dates';
import {
  createItemSchema,
  createUserSchema,
  openingBalancesSchema,
  phoneSchema,
  updateSettingsSchema,
} from '../src/schemas';

describe('money', () => {
  it('converts taka to paisa without float drift', () => {
    expect(takaToPaisa(2500)).toBe(250000);
    expect(takaToPaisa(0.1 + 0.2)).toBe(30);
    expect(takaToPaisa(-12.345)).toBe(-1235);
  });

  it('computes BR-1 sale total (AT-1: 10 × 2,500 − 200 = 24,800)', () => {
    const total = saleTotal({
      lines: [{ bags: 10, unitPrice: takaToPaisa(2500) }],
      discount: takaToPaisa(200),
      deliveryCharge: 0,
    });
    expect(total).toBe(takaToPaisa(24800));
  });

  it('rejects fractional bags', () => {
    expect(() => lineAmount(1.5, 100)).toThrow();
  });

  it('spreads transport and labour per bag with an exact remainder', () => {
    expect(spreadPerBag(100_000, 3)).toEqual({ perBag: 33_333, remainder: 1 });
    expect(spreadPerBag(0, 10)).toEqual({ perBag: 0, remainder: 0 });
  });
});

describe('format', () => {
  it('uses Bangla digits and South Asian grouping', () => {
    expect(toBnDigits('2027-00125')).toBe('২০২৭-০০১২৫');
    expect(formatBnNumber(1250000)).toBe('১২,৫০,০০০');
    expect(formatBnNumber(999)).toBe('৯৯৯');
    expect(formatTaka(1_250_000)).toBe('১২,৫০০ টাকা');
  });

  it('formats dates with Bangla month names', () => {
    expect(formatBnDate('2026-12-12')).toBe('১২ ডিসেম্বর ২০২৬');
  });
});

describe('dates', () => {
  it('uses the Asia/Dhaka business day', () => {
    // 19:30 UTC on 11 Dec is 01:30 on 12 Dec in Dhaka (UTC+6)
    expect(businessDate(new Date('2026-12-11T19:30:00Z'))).toBe('2026-12-12');
  });

  it('validates ISO dates and counts days', () => {
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('2026-12-01')).toBe(true);
    expect(daysBetween('2026-12-01', '2026-12-12')).toBe(11);
  });
});

describe('phoneSchema', () => {
  it('normalises Bangladeshi mobile numbers', () => {
    expect(phoneSchema.parse('+8801712-345678')).toBe('01712345678');
    expect(phoneSchema.parse('০১৭১২৩৪৫৬৭৮')).toBe('01712345678');
    expect(phoneSchema.safeParse('12345').success).toBe(false);
  });
});

describe('user and settings schemas', () => {
  it('requires phone or email when creating a user', () => {
    expect(
      createUserSchema.safeParse({ name: 'রহিম', password: 'password123', role: 'staff' }).success,
    ).toBe(false);
    expect(
      createUserSchema.parse({
        name: 'রহিম',
        phone: '০১৭১১১১১১১১',
        password: 'password123',
        role: 'staff',
      }).phone,
    ).toBe('01711111111');
  });

  it('validates settings discount limit and print size', () => {
    const parsed = updateSettingsSchema.parse({
      shopName: 'আমিন ট্রেডার্স',
      staffDiscountLimit: 10000,
      defaultPrint: 'receipt80',
    });
    expect(parsed.staffDiscountLimit).toBe(10000);
  });
});

describe('master data and opening schemas', () => {
  it('validates rice items and opening balances', () => {
    expect(
      createItemSchema.parse({ brand: 'মিনিকেট', bagKg: 50, sellPrice: 320000 }).bagKg,
    ).toBe(50);

    const opening = openingBalancesSchema.parse({
      date: '2026-12-12',
      stock: [
        {
          itemId: '00000000-0000-4000-8000-000000000001',
          bags: 25,
          unitCost: 300000,
        },
      ],
    });
    expect(opening.stock).toHaveLength(1);
    expect(opening.buyers).toEqual([]);
  });
});
