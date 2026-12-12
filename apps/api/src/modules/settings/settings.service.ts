import type { SettingsDto, UpdateSettingsInput } from '@amin/shared';
import { AppError, toPaisaNumber } from '../../lib/errors';
import type { Db } from '../../lib/prisma';
import { recordChange } from '../audit/changeLog.service';

function toSettingsDto(row: {
  shopName: string;
  address: string | null;
  phone: string | null;
  staffDiscountLimit: bigint;
  defaultPrint: 'receipt58' | 'receipt80' | 'a4';
}): SettingsDto {
  return {
    shopName: row.shopName,
    address: row.address,
    phone: row.phone,
    staffDiscountLimit: toPaisaNumber(row.staffDiscountLimit),
    defaultPrint: row.defaultPrint,
  };
}

export async function getSettings(prisma: Db): Promise<SettingsDto> {
  const row = await prisma.setting.findUnique({ where: { id: 1 } });
  if (!row) {
    throw new AppError('NOT_FOUND', 'দোকানের সেটিংস পাওয়া যায়নি।');
  }
  return toSettingsDto(row);
}

export async function updateSettings(
  prisma: Db,
  actorId: string,
  input: UpdateSettingsInput,
): Promise<SettingsDto> {
  const existing = await prisma.setting.findUnique({ where: { id: 1 } });
  if (!existing) throw new AppError('NOT_FOUND', 'দোকানের সেটিংস পাওয়া যায়নি।');

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.setting.update({
      where: { id: 1 },
      data: {
        shopName: input.shopName,
        address: input.address ?? null,
        phone: input.phone ?? null,
        staffDiscountLimit: BigInt(input.staffDiscountLimit),
        defaultPrint: input.defaultPrint,
      },
    });
    await recordChange(tx, {
      tableName: 'settings',
      recordId: '00000000-0000-0000-0000-000000000001',
      action: 'edit',
      oldData: toSettingsDto(existing),
      newData: toSettingsDto(row),
      userId: actorId,
    });
    return row;
  });

  return toSettingsDto(updated);
}
