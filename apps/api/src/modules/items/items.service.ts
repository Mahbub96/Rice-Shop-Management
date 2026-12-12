import type {
  ChangeItemPriceInput,
  CreateItemInput,
  ItemDto,
  ListSearchQuery,
  UpdateItemInput,
} from '@amin/shared';
import { AppError, toPaisaNumber } from '../../lib/errors';
import type { Db } from '../../lib/prisma';
import { recordChange } from '../audit/changeLog.service';

function toItemDto(row: {
  id: string;
  brand: string;
  bagKg: { toNumber(): number };
  sellPrice: bigint;
  active: boolean;
}): ItemDto {
  return {
    id: row.id,
    brand: row.brand,
    bagKg: row.bagKg.toNumber(),
    sellPrice: toPaisaNumber(row.sellPrice),
    active: row.active,
  };
}

export async function listItems(prisma: Db, query: ListSearchQuery): Promise<ItemDto[]> {
  const rows = await prisma.item.findMany({
    where: {
      ...(query.includeInactive ? {} : { active: true }),
      ...(query.q ? { brand: { contains: query.q, mode: 'insensitive' } } : {}),
    },
    orderBy: [{ brand: 'asc' }, { bagKg: 'asc' }],
  });
  return rows.map(toItemDto);
}

export async function createItem(
  prisma: Db,
  actorId: string,
  input: CreateItemInput,
): Promise<ItemDto> {
  const existing = await prisma.item.findFirst({
    where: { brand: input.brand, bagKg: input.bagKg },
  });
  if (existing) {
    throw new AppError('CONFLICT', 'এই ব্র্যান্ড ও বস্তার ওজনের চাল আগেই যোগ করা আছে।');
  }

  const created = await prisma.$transaction(async (tx) => {
    const row = await tx.item.create({
      data: {
        brand: input.brand,
        bagKg: input.bagKg,
        sellPrice: BigInt(input.sellPrice),
        createdById: actorId,
      },
    });
    await recordChange(tx, {
      tableName: 'items',
      recordId: row.id,
      action: 'edit',
      oldData: null,
      newData: toItemDto(row),
      userId: actorId,
    });
    return row;
  });

  return toItemDto(created);
}

export async function updateItem(
  prisma: Db,
  actorId: string,
  itemId: string,
  input: UpdateItemInput,
): Promise<ItemDto> {
  const existing = await prisma.item.findUnique({ where: { id: itemId } });
  if (!existing) throw new AppError('NOT_FOUND');

  const nextBrand = input.brand ?? existing.brand;
  const nextBagKg = input.bagKg ?? existing.bagKg.toNumber();
  if (input.brand !== undefined || input.bagKg !== undefined) {
    const dup = await prisma.item.findFirst({
      where: { brand: nextBrand, bagKg: nextBagKg, id: { not: itemId } },
    });
    if (dup) {
      throw new AppError('CONFLICT', 'এই ব্র্যান্ড ও বস্তার ওজনের চাল আগেই যোগ করা আছে।');
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.item.update({
      where: { id: itemId },
      data: {
        ...(input.brand !== undefined ? { brand: input.brand } : {}),
        ...(input.bagKg !== undefined ? { bagKg: input.bagKg } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
      },
    });
    await recordChange(tx, {
      tableName: 'items',
      recordId: row.id,
      action: 'edit',
      oldData: toItemDto(existing),
      newData: toItemDto(row),
      userId: actorId,
    });
    return row;
  });

  return toItemDto(updated);
}

export async function changeItemPrice(
  prisma: Db,
  actorId: string,
  itemId: string,
  input: ChangeItemPriceInput,
): Promise<ItemDto> {
  const existing = await prisma.item.findUnique({ where: { id: itemId } });
  if (!existing) throw new AppError('NOT_FOUND');

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.item.update({
      where: { id: itemId },
      data: { sellPrice: BigInt(input.sellPrice) },
    });
    await recordChange(tx, {
      tableName: 'items',
      recordId: row.id,
      action: 'edit',
      oldData: { sellPrice: toPaisaNumber(existing.sellPrice) },
      newData: { sellPrice: toPaisaNumber(row.sellPrice) },
      userId: actorId,
    });
    return row;
  });

  return toItemDto(updated);
}
