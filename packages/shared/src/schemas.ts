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
