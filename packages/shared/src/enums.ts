/**
 * Enums shared by the API, the database (Prisma enums use the same values) and the web app.
 */

export const ROLES = ['owner', 'staff'] as const;
export type Role = (typeof ROLES)[number];

export const PAYMENT_METHODS = ['cash', 'bank', 'bkash', 'nagad', 'cheque'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_DIRECTIONS = ['in', 'out'] as const;
export type PaymentDirection = (typeof PAYMENT_DIRECTIONS)[number];

export const COUNTERPARTY_TYPES = ['buyer', 'party'] as const;
export type CounterpartyType = (typeof COUNTERPARTY_TYPES)[number];

export const ENTRY_KINDS = ['normal', 'opening'] as const;
export type EntryKind = (typeof ENTRY_KINDS)[number];

export const RETURN_TYPES = ['from_buyer', 'to_party'] as const;
export type ReturnType = (typeof RETURN_TYPES)[number];

export const RETURN_SETTLEMENTS = ['reduce_due', 'cash', 'advance'] as const;
export type ReturnSettlement = (typeof RETURN_SETTLEMENTS)[number];

export const STOCK_MOVEMENT_KINDS = [
  'purchase',
  'sale',
  'return_in',
  'return_out',
  'damaged',
  'correction',
  'opening',
] as const;
export type StockMovementKind = (typeof STOCK_MOVEMENT_KINDS)[number];

export const PRINT_SIZES = ['receipt58', 'receipt80', 'a4'] as const;
export type PrintSize = (typeof PRINT_SIZES)[number];

export const CHANGE_ACTIONS = ['create', 'edit', 'delete', 'restore', 'reopen'] as const;
export type ChangeAction = (typeof CHANGE_ACTIONS)[number];

/** Bangla labels for enums shown on screen and in print. */
export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  cash: 'নগদ',
  bank: 'ব্যাংক',
  bkash: 'বিকাশ',
  nagad: 'নগদ (মোবাইল)',
  cheque: 'চেক',
};

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'মালিক',
  staff: 'কর্মচারী',
};
