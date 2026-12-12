import type {
  BuyerDto,
  CounterpartyCreateInput,
  CounterpartyUpdateInput,
  ListSearchQuery,
} from '@amin/shared';
import { AppError } from '../../lib/errors';
import type { Db } from '../../lib/prisma';
import { recordChange } from '../audit/changeLog.service';

function toBuyerDto(row: {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  active: boolean;
}): BuyerDto {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    address: row.address,
    active: row.active,
  };
}

export async function listBuyers(prisma: Db, query: ListSearchQuery): Promise<BuyerDto[]> {
  const rows = await prisma.buyer.findMany({
    where: {
      ...(query.includeInactive ? {} : { active: true }),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { phone: { contains: query.q } },
            ],
          }
        : {}),
    },
    orderBy: [{ updatedAt: 'desc' }, { name: 'asc' }],
  });
  return rows.map(toBuyerDto);
}

export async function createBuyer(
  prisma: Db,
  actorId: string,
  input: CounterpartyCreateInput,
): Promise<BuyerDto> {
  if (input.phone) {
    const dup = await prisma.buyer.findUnique({ where: { phone: input.phone } });
    if (dup) throw new AppError('CONFLICT', 'এই ফোন নম্বরের ক্রেতা আগেই যোগ করা আছে।');
  }

  const created = await prisma.$transaction(async (tx) => {
    const row = await tx.buyer.create({
      data: {
        name: input.name,
        phone: input.phone ?? null,
        address: input.address ?? null,
        createdById: actorId,
      },
    });
    await recordChange(tx, {
      tableName: 'buyers',
      recordId: row.id,
      action: 'edit',
      oldData: null,
      newData: toBuyerDto(row),
      userId: actorId,
    });
    return row;
  });

  return toBuyerDto(created);
}

export async function updateBuyer(
  prisma: Db,
  actorId: string,
  buyerId: string,
  input: CounterpartyUpdateInput,
): Promise<BuyerDto> {
  const existing = await prisma.buyer.findUnique({ where: { id: buyerId } });
  if (!existing) throw new AppError('NOT_FOUND');

  if (input.phone !== undefined && input.phone !== null) {
    const dup = await prisma.buyer.findFirst({
      where: { phone: input.phone, id: { not: buyerId } },
    });
    if (dup) throw new AppError('CONFLICT', 'এই ফোন নম্বরের ক্রেতা আগেই যোগ করা আছে।');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.buyer.update({
      where: { id: buyerId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
      },
    });
    await recordChange(tx, {
      tableName: 'buyers',
      recordId: row.id,
      action: 'edit',
      oldData: toBuyerDto(existing),
      newData: toBuyerDto(row),
      userId: actorId,
    });
    return row;
  });

  return toBuyerDto(updated);
}
