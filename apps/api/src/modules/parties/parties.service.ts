import type {
  CounterpartyCreateInput,
  CounterpartyUpdateInput,
  ListSearchQuery,
  PartyDto,
} from '@amin/shared';
import { AppError } from '../../lib/errors';
import type { Db } from '../../lib/prisma';
import { recordChange } from '../audit/changeLog.service';

function toPartyDto(row: {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  active: boolean;
}): PartyDto {
  return {
    id: row.id,
    name: row.name,
    phone: row.phone,
    address: row.address,
    active: row.active,
  };
}

export async function listParties(prisma: Db, query: ListSearchQuery): Promise<PartyDto[]> {
  const rows = await prisma.party.findMany({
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
  return rows.map(toPartyDto);
}

export async function createParty(
  prisma: Db,
  actorId: string,
  input: CounterpartyCreateInput,
): Promise<PartyDto> {
  if (input.phone) {
    const dup = await prisma.party.findUnique({ where: { phone: input.phone } });
    if (dup) throw new AppError('CONFLICT', 'এই ফোন নম্বরের পার্টি আগেই যোগ করা আছে।');
  }

  const created = await prisma.$transaction(async (tx) => {
    const row = await tx.party.create({
      data: {
        name: input.name,
        phone: input.phone ?? null,
        address: input.address ?? null,
        createdById: actorId,
      },
    });
    await recordChange(tx, {
      tableName: 'parties',
      recordId: row.id,
      action: 'edit',
      oldData: null,
      newData: toPartyDto(row),
      userId: actorId,
    });
    return row;
  });

  return toPartyDto(created);
}

export async function updateParty(
  prisma: Db,
  actorId: string,
  partyId: string,
  input: CounterpartyUpdateInput,
): Promise<PartyDto> {
  const existing = await prisma.party.findUnique({ where: { id: partyId } });
  if (!existing) throw new AppError('NOT_FOUND');

  if (input.phone !== undefined && input.phone !== null) {
    const dup = await prisma.party.findFirst({
      where: { phone: input.phone, id: { not: partyId } },
    });
    if (dup) throw new AppError('CONFLICT', 'এই ফোন নম্বরের পার্টি আগেই যোগ করা আছে।');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.party.update({
      where: { id: partyId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.address !== undefined ? { address: input.address } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
      },
    });
    await recordChange(tx, {
      tableName: 'parties',
      recordId: row.id,
      action: 'edit',
      oldData: toPartyDto(existing),
      newData: toPartyDto(row),
      userId: actorId,
    });
    return row;
  });

  return toPartyDto(updated);
}
