/**
 * Error codes returned by the API, with the Bangla message shown to users (UX-9).
 * The API sends { error: { code, message, details? } }; the web may override the message.
 */

export const ERROR_CODES = {
  VALIDATION: { status: 400, message: 'তথ্য ঠিকভাবে দেওয়া হয়নি। লাল চিহ্নিত ঘরগুলো দেখুন।' },
  UNAUTHENTICATED: { status: 401, message: 'আবার লগইন করুন।' },
  INVALID_CREDENTIALS: { status: 401, message: 'ফোন/ইমেইল অথবা পাসওয়ার্ড ভুল।' },
  ACCOUNT_LOCKED: { status: 423, message: 'বারবার ভুল পাসওয়ার্ডের কারণে অ্যাকাউন্ট ১৫ মিনিটের জন্য বন্ধ।' },
  ACCOUNT_INACTIVE: { status: 403, message: 'এই অ্যাকাউন্ট বন্ধ করা আছে। মালিকের সাথে যোগাযোগ করুন।' },
  CSRF: { status: 403, message: 'পেজটি পুরোনো হয়ে গেছে। রিফ্রেশ করে আবার চেষ্টা করুন।' },
  FORBIDDEN: { status: 403, message: 'এই কাজের অনুমতি আপনার নেই।' },
  NOT_FOUND: { status: 404, message: 'এন্ট্রি পাওয়া যায়নি।' },
  CONFLICT: { status: 409, message: 'একই তথ্য আগে থেকেই আছে।' },
  SHORT_STOCK: { status: 409, message: 'স্টকে যথেষ্ট বস্তা নেই।' },
  DISCOUNT_OVER_LIMIT: { status: 422, message: 'ছাড় আপনার সীমার বেশি।' },
  PRICE_LOCKED: { status: 422, message: 'বিক্রয়মূল্য পরিবর্তনের অনুমতি শুধু মালিকের।' },
  DAY_CLOSED: { status: 423, message: 'এই দিনের হিসাব বন্ধ। পরিবর্তনের জন্য মালিকের অনুমতি লাগবে।' },
  RATE_LIMITED: { status: 429, message: 'অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।' },
  INTERNAL: { status: 500, message: 'কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।' },
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

export interface ApiErrorBody {
  error: {
    code: ErrorCode;
    message: string;
    details?: unknown;
  };
}
