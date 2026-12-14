import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/server.ts', 'src/reconcile.ts', 'prisma/seed.ts'],
  format: ['esm'],
  target: 'node22',
  sourcemap: true,
  clean: true,
  dts: false,
  noExternal: ['@amin/shared'],
});
