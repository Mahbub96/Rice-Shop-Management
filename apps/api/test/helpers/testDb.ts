import { hashPassword } from '../../src/lib/password';
import { createPrisma, type Db } from '../../src/lib/prisma';

/**
 * Integration test database helper.
 * Runs only when TEST_DATABASE_URL is set (e.g. in GitHub Actions CI or local Postgres).
 */
export const TEST_DB_URL = process.env.TEST_DATABASE_URL ?? '';

export function hasTestDb(): boolean {
  return TEST_DB_URL.length > 0;
}

export function createTestPrisma(): Db {
  if (!TEST_DB_URL) {
    throw new Error('TEST_DATABASE_URL is not set');
  }
  return createPrisma(TEST_DB_URL);
}

/**
 * Resets all tables and seeds baseline shop data (Owner, Staff, Shop location, Setting).
 * Disables triggers briefly on change_log so truncation works cleanly between tests.
 */
export async function resetTestDb(prisma: Db) {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "change_log",
      "idempotency_keys",
      "receipt_counters",
      "cash_closings",
      "cash_openings",
      "stock_movements",
      "return_line_batches",
      "return_lines",
      "returns",
      "payment_allocations",
      "payments",
      "sale_line_batches",
      "sale_lines",
      "sales",
      "batches",
      "purchase_lines",
      "purchases",
      "buyers",
      "parties",
      "items",
      "locations",
      "settings",
      "sessions",
      "users"
    RESTART IDENTITY CASCADE;
  `);

  const owner = await prisma.user.create({
    data: {
      name: 'মালিক',
      phone: '01700000001',
      email: 'owner@amintraders.local',
      passwordHash: await hashPassword('OwnerPass123!'),
      role: 'owner',
    },
  });

  const staff = await prisma.user.create({
    data: {
      name: 'কর্মচারী',
      phone: '01700000002',
      email: 'staff@amintraders.local',
      passwordHash: await hashPassword('StaffPass123!'),
      role: 'staff',
    },
  });

  const location = await prisma.location.create({
    data: { name: 'Shop', isDefault: true },
  });

  await prisma.setting.create({
    data: {
      id: 1,
      shopName: 'আমিন ট্রেডার্স',
      staffDiscountLimit: BigInt(10000), // 100 taka
      defaultPrint: 'receipt80',
    },
  });

  return { owner, staff, location };
}
