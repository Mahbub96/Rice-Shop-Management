import type { CreateUserInput, ResetPasswordInput, UpdateUserInput, UserDto } from '@amin/shared';
import { AppError } from '../../lib/errors';
import { hashPassword } from '../../lib/password';
import type { Db } from '../../lib/prisma';
import { recordChange } from '../audit/changeLog.service';

function toUserDto(u: {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  role: 'owner' | 'staff';
  active: boolean;
}): UserDto {
  return {
    id: u.id,
    name: u.name,
    phone: u.phone,
    email: u.email,
    role: u.role,
    active: u.active,
  };
}

export async function listUsers(prisma: Db): Promise<UserDto[]> {
  const users = await prisma.user.findMany({
    orderBy: [{ role: 'asc' }, { name: 'asc' }],
  });
  return users.map(toUserDto);
}

export async function createUser(
  prisma: Db,
  actorId: string,
  input: CreateUserInput,
): Promise<UserDto> {
  const conflict = await prisma.user.findFirst({
    where: {
      OR: [
        ...(input.phone ? [{ phone: input.phone }] : []),
        ...(input.email ? [{ email: input.email }] : []),
      ],
    },
  });
  if (conflict) {
    throw new AppError('CONFLICT', 'এই ফোন নম্বর বা ইমেইল দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে।');
  }

  const passwordHash = await hashPassword(input.password);
  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        name: input.name,
        phone: input.phone ?? null,
        email: input.email ?? null,
        passwordHash,
        role: input.role,
      },
    });
    await recordChange(tx, {
      tableName: 'users',
      recordId: user.id,
      action: 'edit',
      oldData: null,
      newData: toUserDto(user),
      userId: actorId,
    });
    return user;
  });

  return toUserDto(created);
}

export async function updateUser(
  prisma: Db,
  actorId: string,
  userId: string,
  input: UpdateUserInput,
): Promise<UserDto> {
  const existing = await prisma.user.findUnique({ where: { id: userId } });
  if (!existing) throw new AppError('NOT_FOUND');

  // Guard: never deactivate or demote the last active owner
  const willLoseOwner =
    existing.role === 'owner' &&
    existing.active &&
    (input.active === false || input.role === 'staff');

  if (willLoseOwner) {
    const otherActiveOwners = await prisma.user.count({
      where: { role: 'owner', active: true, id: { not: userId } },
    });
    if (otherActiveOwners === 0) {
      throw new AppError('FORBIDDEN', 'একমাত্র সক্রিয় মালিককে বন্ধ বা পরিবর্তন করা যাবে না।');
    }
  }

  if (input.phone !== undefined && input.phone !== null) {
    const dupPhone = await prisma.user.findFirst({
      where: { phone: input.phone, id: { not: userId } },
    });
    if (dupPhone) throw new AppError('CONFLICT', 'এই ফোন নম্বরটি অন্য ব্যবহারকারীর কাছে আছে।');
  }
  if (input.email !== undefined && input.email !== null) {
    const dupEmail = await prisma.user.findFirst({
      where: { email: input.email, id: { not: userId } },
    });
    if (dupEmail) throw new AppError('CONFLICT', 'এই ইমেইলটি অন্য ব্যবহারকারীর কাছে আছে।');
  }

  const nextPhone = input.phone === undefined ? existing.phone : input.phone;
  const nextEmail = input.email === undefined ? existing.email : input.email;
  if (!nextPhone && !nextEmail) {
    throw new AppError('VALIDATION', 'ফোন নম্বর অথবা ইমেইল যেকোনো একটি থাকতে হবে।');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id: userId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(input.role !== undefined ? { role: input.role } : {}),
        ...(input.active !== undefined ? { active: input.active } : {}),
      },
    });

    // End all sessions when a user is deactivated (FR-AUTH-2)
    if (input.active === false) {
      await tx.session.deleteMany({ where: { userId } });
    }

    await recordChange(tx, {
      tableName: 'users',
      recordId: user.id,
      action: 'edit',
      oldData: toUserDto(existing),
      newData: toUserDto(user),
      userId: actorId,
    });

    return user;
  });

  return toUserDto(updated);
}

export async function resetUserPassword(
  prisma: Db,
  actorId: string,
  userId: string,
  input: ResetPasswordInput,
): Promise<void> {
  const existing = await prisma.user.findUnique({ where: { id: userId } });
  if (!existing) throw new AppError('NOT_FOUND');

  const passwordHash = await hashPassword(input.newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash, failedLogins: 0, lockedUntil: null },
    });
    // End all sessions when password is reset (FR-AUTH-2)
    await tx.session.deleteMany({ where: { userId } });
    await recordChange(tx, {
      tableName: 'users',
      recordId: userId,
      action: 'edit',
      oldData: { passwordReset: false },
      newData: { passwordReset: true },
      userId: actorId,
    });
  });
}
