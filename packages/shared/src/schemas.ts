import { z } from 'zod';
import { isIsoDate } from './dates';
import { PAYMENT_METHODS, PRINT_SIZES, ROLES } from './enums';

/**
 * zod schemas shared by API (request validation, SEC-4) and web (form validation).
 * Messages are Bangla so they can be shown directly next to a field.
 */

export const paisaSchema = z
  .number({ error: 'টাকার পরিমাণ লিখুন' })
  .int('টাকার পরিমাণ সঠিক নয়')
  .min(0, 'টাকার পরিমাণ ঋণাত্মক হতে পারে না');

export const positivePaisaSchema = paisaSchema.refine((v) => v > 0, 'টাকার পরিমাণ শূন্যের বেশি হতে হবে');

export const bagsSchema = z
  .number({ error: 'বস্তার সংখ্যা লিখুন' })
  .int('বস্তা পূর্ণ সংখ্যায় লিখুন')
  .min(1, 'বস্তার সংখ্যা ১ বা তার বেশি হতে হবে');

export const isoDateSchema = z.string().refine(isIsoDate, 'তারিখ সঠিক নয়');

export const uuidSchema = z.uuid('আইডি সঠিক নয়');

/** Bangladeshi mobile number, stored as 01XXXXXXXXX. Accepts +88 / 88 prefix and Bangla digits. */
export const phoneSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/[\s-]/g, ''))
  .transform((v) => v.replace(/^\+?88/, ''))
  .refine((v) => /^01[3-9]\d{8}$/.test(v), 'মোবাইল নম্বর সঠিক নয় (০১XXXXXXXXX)');

export const nameSchema = z.string().trim().min(1, 'নাম লিখুন').max(100, 'নাম অনেক বড়');

export const optionalText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max, 'লেখা অনেক বড়')
    .optional()
    .transform((v) => (v === '' ? undefined : v));

export const passwordSchema = z.string().min(8, 'পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে').max(128);

// ---------- Auth (FR-AUTH-1) ----------

export const loginSchema = z.object({
  login: z.string().trim().min(1, 'ফোন নম্বর বা ইমেইল লিখুন'),
  password: z.string().min(1, 'পাসওয়ার্ড লিখুন'),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'বর্তমান পাসওয়ার্ড লিখুন'),
  newPassword: passwordSchema,
});
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;

// ---------- Shared enum schemas ----------

export const roleSchema = z.enum(ROLES);
export const paymentMethodSchema = z.enum(PAYMENT_METHODS);
export const printSizeSchema = z.enum(PRINT_SIZES);

// ---------- Users & Settings (FR-AUTH-2) ----------

export const emailSchema = z.string().trim().toLowerCase().email('ইমেইল সঠিক নয়');

export const optionalPhoneSchema = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v))
  .pipe(phoneSchema.optional());

export const optionalEmailSchema = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v))
  .pipe(emailSchema.optional());

export const createUserSchema = z
  .object({
    name: nameSchema,
    phone: optionalPhoneSchema,
    email: optionalEmailSchema,
    password: passwordSchema,
    role: roleSchema,
  })
  .refine((v) => Boolean(v.phone || v.email), {
    message: 'ফোন নম্বর অথবা ইমেইল যেকোনো একটি লিখুন',
    path: ['phone'],
  });
export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = z.object({
  name: nameSchema.optional(),
  phone: optionalPhoneSchema.nullable().optional(),
  email: optionalEmailSchema.nullable().optional(),
  role: roleSchema.optional(),
  active: z.boolean().optional(),
});
export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const resetPasswordSchema = z.object({
  newPassword: passwordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const updateSettingsSchema = z.object({
  shopName: nameSchema,
  address: optionalText(300),
  phone: optionalPhoneSchema,
  staffDiscountLimit: paisaSchema,
  defaultPrint: printSizeSchema,
});
export type UpdateSettingsInput = z.infer<typeof updateSettingsSchema>;

// ---------- Items (FR-ITEM-1..3) ----------

export const bagKgSchema = z
  .number({ error: 'বস্তার ওজন লিখুন' })
  .positive('বস্তার ওজন শূন্যের বেশি হতে হবে')
  .max(9999.99, 'বস্তার ওজন অনেক বেশি');

export const createItemSchema = z.object({
  brand: nameSchema,
  bagKg: bagKgSchema,
  sellPrice: paisaSchema,
});
export type CreateItemInput = z.infer<typeof createItemSchema>;

export const updateItemSchema = z.object({
  brand: nameSchema.optional(),
  bagKg: bagKgSchema.optional(),
  active: z.boolean().optional(),
});
export type UpdateItemInput = z.infer<typeof updateItemSchema>;

export const changeItemPriceSchema = z.object({
  sellPrice: paisaSchema,
});
export type ChangeItemPriceInput = z.infer<typeof changeItemPriceSchema>;

// ---------- Buyers & Parties (UX-4) ----------

export const counterpartyCreateSchema = z.object({
  name: nameSchema,
  phone: optionalPhoneSchema,
  address: optionalText(300),
});
export type CounterpartyCreateInput = z.infer<typeof counterpartyCreateSchema>;

export const counterpartyUpdateSchema = z.object({
  name: nameSchema.optional(),
  phone: optionalPhoneSchema.nullable().optional(),
  address: optionalText(300).nullable().optional(),
  active: z.boolean().optional(),
});
export type CounterpartyUpdateInput = z.infer<typeof counterpartyUpdateSchema>;

export const listSearchQuerySchema = z.object({
  q: z.string().trim().optional(),
  includeInactive: z
    .enum(['true', 'false'])
    .optional()
    .transform((v) => v === 'true'),
});
export type ListSearchQuery = z.infer<typeof listSearchQuerySchema>;

// ---------- Opening Balances (FR-INIT-1, INIT-2) ----------

export const openingBalancesSchema = z.object({
  date: isoDateSchema,
  stock: z
    .array(
      z.object({
        itemId: uuidSchema,
        bags: bagsSchema,
        unitCost: paisaSchema,
      }),
    )
    .default([]),
  buyers: z
    .array(
      z.object({
        buyerId: uuidSchema,
        kind: z.enum(['due', 'advance']),
        amount: positivePaisaSchema,
      }),
    )
    .default([]),
  parties: z
    .array(
      z.object({
        partyId: uuidSchema,
        kind: z.enum(['payable', 'advance']),
        amount: positivePaisaSchema,
      }),
    )
    .default([]),
});
export type OpeningBalancesInput = z.infer<typeof openingBalancesSchema>;

// ---------- Phase 2: purchases, sales and payments ----------
export const paymentMethodInputSchema = paymentMethodSchema;
export const purchaseLineSchema = z.object({
  itemId: uuidSchema,
  bags: bagsSchema,
  unitPrice: positivePaisaSchema,
});
export const purchaseSchema = z.object({
  partyId: uuidSchema,
  date: isoDateSchema,
  lines: z.array(purchaseLineSchema).min(1, 'কমপক্ষে একটি চালের লাইন দিন'),
  transport: paisaSchema.default(0),
  labour: paisaSchema.default(0),
  transportMethod: paymentMethodSchema.default('cash'),
  labourMethod: paymentMethodSchema.default('cash'),
  paid: paisaSchema.default(0),
  paymentMethod: paymentMethodSchema.default('cash'),
  advanceUsed: paisaSchema.default(0),
  note: optionalText(),
});
export type PurchaseInput = z.infer<typeof purchaseSchema>;

export const saleLineSchema = z.object({ itemId: uuidSchema, bags: bagsSchema, unitPrice: paisaSchema });
export const saleSchema = z.object({
  buyerId: uuidSchema.nullable().optional(),
  date: isoDateSchema,
  lines: z.array(saleLineSchema).min(1, 'কমপক্ষে একটি চালের লাইন দিন'),
  discount: paisaSchema.default(0),
  delivery: z.boolean().default(false),
  deliveryCharge: paisaSchema.default(0),
  address: optionalText(300),
  paid: paisaSchema.default(0),
  paymentMethod: paymentMethodSchema.default('cash'),
  advanceUsed: paisaSchema.default(0),
  promisedDate: isoDateSchema.optional(),
  note: optionalText(),
});
export type SaleInput = z.infer<typeof saleSchema>;

export const paymentSchema = z.object({
  counterparty: z.enum(['buyer', 'party']),
  buyerId: uuidSchema.optional(),
  partyId: uuidSchema.optional(),
  date: isoDateSchema,
  amount: positivePaisaSchema,
  method: paymentMethodSchema,
  direction: z.enum(['in', 'out']),
  saleId: uuidSchema.optional(),
  purchaseId: uuidSchema.optional(),
  reference: optionalText(100),
  note: optionalText(),
});
export type PaymentInput = z.infer<typeof paymentSchema>;

export const stockAdjustmentSchema = z.object({
  itemId: uuidSchema,
  date: isoDateSchema,
  bags: z.number().int().refine((v) => v !== 0, 'বস্তার সংখ্যা শূন্য হতে পারবে না'),
  kind: z.enum(['damaged', 'correction']),
  unitCost: paisaSchema.optional(),
  note: nameSchema,
});
export type StockAdjustmentInput = z.infer<typeof stockAdjustmentSchema>;

export const returnSchema = z.object({
  type: z.enum(['from_buyer', 'to_party']),
  buyerId: uuidSchema.optional(),
  partyId: uuidSchema.optional(),
  saleId: uuidSchema.optional(),
  purchaseId: uuidSchema.optional(),
  date: isoDateSchema,
  settlement: z.enum(['reduce_due', 'cash', 'advance']),
  lines: z.array(z.object({ itemId: uuidSchema, bags: bagsSchema, unitValue: paisaSchema })).min(1),
  note: optionalText(),
});
export type ReturnInput = z.infer<typeof returnSchema>;

export const dailySummaryQuerySchema = z.object({ date: isoDateSchema });
export const openingCashSchema = z.object({ date: isoDateSchema, amount: paisaSchema, note: optionalText() });
export const closingSchema = z.object({ date: isoDateSchema, counted: paisaSchema, note: optionalText() });
export type ClosingInput = z.infer<typeof closingSchema>;
