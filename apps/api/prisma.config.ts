import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// DATABASE_URL is only needed for commands that touch the database (migrate, seed, studio).
// `prisma generate` runs without it, e.g. on a fresh `pnpm install` or in CI.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'tsx prisma/seed.ts',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? 'postgresql://localhost:5432/unset',
  },
});
