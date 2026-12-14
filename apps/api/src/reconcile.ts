import { createPrisma } from './lib/prisma';
import { runConsistencyCheck } from './modules/audit/consistency.service';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('DATABASE_URL is required');
const prisma = createPrisma(url);
try {
  const result = await runConsistencyCheck(prisma);
  process.stdout.write(JSON.stringify(result) + '\n');
  if (!result.ok) process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
