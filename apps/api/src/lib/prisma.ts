import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';

/**
 * Entry models that use soft delete (`deletedAt`).
 * Active queries automatically filter `deletedAt: null` unless `{ includeDeleted: true }`
 * is passed in the query args (used by Owner audit/restore flows).
 */
const SOFT_DELETE_MODELS = new Set([
  'Purchase',
  'Batch',
  'Sale',
  'Payment',
  'Return',
  'StockMovement',
]);

function withSoftDeleteFilter(args: Record<string, unknown> | undefined) {
  if (!args) return { where: { deletedAt: null } };
  const includeDeleted = Boolean(args.includeDeleted);
  if ('includeDeleted' in args) {
    const rest = { ...args };
    delete rest.includeDeleted;
    if (includeDeleted) return rest;
    const where = (rest.where as Record<string, unknown> | undefined) ?? {};
    if ('deletedAt' in where) return rest;
    return { ...rest, where: { ...where, deletedAt: null } };
  }
  const where = (args.where as Record<string, unknown> | undefined) ?? {};
  if ('deletedAt' in where) return args;
  return { ...args, where: { ...where, deletedAt: null } };
}

export function createPrisma(databaseUrl: string) {
  const adapter = new PrismaPg({ connectionString: databaseUrl });
  const base = new PrismaClient({ adapter });

  return base.$extends({
    name: 'softDeleteFilter',
    query: {
      $allModels: {
        async findMany({ model, args, query }) {
          if (SOFT_DELETE_MODELS.has(model)) {
            return query(withSoftDeleteFilter(args as Record<string, unknown>) as typeof args);
          }
          return query(args);
        },
        async findFirst({ model, args, query }) {
          if (SOFT_DELETE_MODELS.has(model)) {
            return query(withSoftDeleteFilter(args as Record<string, unknown>) as typeof args);
          }
          return query(args);
        },
        async count({ model, args, query }) {
          if (SOFT_DELETE_MODELS.has(model)) {
            return query(withSoftDeleteFilter(args as Record<string, unknown>) as typeof args);
          }
          return query(args);
        },
      },
    },
  });
}

export type Db = ReturnType<typeof createPrisma>;
/** The client handed to callbacks of prisma.$transaction(async (tx) => …). */
export type Tx = Parameters<Parameters<Db['$transaction']>[0]>[0];
