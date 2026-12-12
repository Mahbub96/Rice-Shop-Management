/**
 * Seed: first owner account, the "Shop" location and the settings row.
 * Safe to run more than once – existing rows are left as they are.
 */
import 'dotenv/config';
import { phoneSchema, takaToPaisa } from '@amin/shared';
import { createPrisma } from '../src/lib/prisma';
import { hashPassword } from '../src/lib/password';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}`);
  return value;
}

async function main() {
  const prisma = createPrisma(required('DATABASE_URL'));
  try {
    const phone = phoneSchema.parse(required('SEED_OWNER_PHONE'));
    const password = required('SEED_OWNER_PASSWORD');
    if (password.length < 8) throw new Error('SEED_OWNER_PASSWORD must be at least 8 characters');

    const owner = await prisma.user.upsert({
      where: { phone },
      update: {},
      create: {
        name: process.env.SEED_OWNER_NAME ?? 'Owner',
        phone,
        passwordHash: await hashPassword(password),
        role: 'owner',
      },
    });

    await prisma.location.upsert({
      where: { name: 'Shop' },
      update: {},
      create: { name: 'Shop', isDefault: true },
    });

    await prisma.setting.upsert({
      where: { id: 1 },
      update: {},
      create: {
        id: 1,
        shopName: process.env.SEED_SHOP_NAME ?? 'আমিন ট্রেডার্স',
        staffDiscountLimit: BigInt(takaToPaisa(0)),
        defaultPrint: 'receipt80',
      },
    });

    console.warn(`Seed done. Owner login: ${owner.phone}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
