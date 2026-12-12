import { phoneSchema, type ChangePasswordInput, type LoginInput, type MeDto, type UserDto } from '@amin/shared';
import type { Env } from '../../config/env';
import { generateRandomToken, hashSessionToken } from '../../lib/cookies';
import { AppError } from '../../lib/errors';
import { hashPassword, verifyPassword } from '../../lib/password';
import type { Db } from '../../lib/prisma';

const MAX_FAILED_LOGINS = 5;
const LOCK_DURATION_MS = 15 * 60 * 1000;

function toUserDto(user: {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  role: 'owner' | 'staff';
  active: boolean;
}): UserDto {
  return {
    id: user.id,
    name: user.name,
    phone: user.phone,
    email: user.email,
    role: user.role,
    active: user.active,
  };
}

function normalizeLoginIdentifier(raw: string): { phone?: string; email?: string } {
  const trimmed = raw.trim();
  if (trimmed.includes('@')) {
    return { email: trimmed.toLowerCase() };
  }
  const parsedPhone = phoneSchema.safeParse(trimmed);
  if (parsedPhone.success) {
    return { phone: parsedPhone.data };
  }
  return { phone: trimmed };
}

export async function login(
  prisma: Db,
  env: Env,
  input: LoginInput,
  userAgent?: string,
): Promise<{ me: MeDto; sessionToken: string }> {
  const lookup = normalizeLoginIdentifier(input.login);
  const user = await prisma.user.findFirst({
    where: lookup.email ? { email: lookup.email } : { phone: lookup.phone },
  });

  if (!user) {
    throw new AppError('INVALID_CREDENTIALS');
  }

  if (!user.active) {
    throw new AppError('ACCOUNT_INACTIVE');
  }

  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    throw new AppError('ACCOUNT_LOCKED');
  }

  const valid = await verifyPassword(user.passwordHash, input.password);
  if (!valid) {
    const nextFailed = user.failedLogins + 1;
    const lockedUntil = nextFailed >= MAX_FAILED_LOGINS ? new Date(Date.now() + LOCK_DURATION_MS) : null;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLogins: nextFailed,
        lockedUntil,
      },
    });
    if (lockedUntil) {
      throw new AppError('ACCOUNT_LOCKED');
    }
    throw new AppError('INVALID_CREDENTIALS');
  }

  const sessionToken = generateRandomToken();
  const csrfToken = generateRandomToken();
  const tokenHash = hashSessionToken(sessionToken);
  const expiresAt = new Date(Date.now() + env.SESSION_DAYS * 24 * 60 * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    if (user.failedLogins > 0 || user.lockedUntil !== null) {
      await tx.user.update({
        where: { id: user.id },
        data: { failedLogins: 0, lockedUntil: null },
      });
    }
    await tx.session.create({
      data: {
        userId: user.id,
        tokenHash,
        csrfToken,
        userAgent: userAgent?.slice(0, 255) ?? null,
        expiresAt,
      },
    });
  });

  return {
    me: { user: toUserDto(user), csrfToken },
    sessionToken,
  };
}

export async function logout(prisma: Db, sessionId: string): Promise<void> {
  await prisma.session.delete({ where: { id: sessionId } }).catch(() => undefined);
}

export async function changeOwnPassword(
  prisma: Db,
  userId: string,
  currentSessionId: string,
  input: ChangePasswordInput,
): Promise<void> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new AppError('NOT_FOUND');

  const valid = await verifyPassword(user.passwordHash, input.currentPassword);
  if (!valid) {
    throw new AppError('INVALID_CREDENTIALS', 'বর্তমান পাসওয়ার্ড সঠিক নয়।');
  }

  const passwordHash = await hashPassword(input.newPassword);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash },
    });
    await tx.session.deleteMany({
      where: { userId, id: { not: currentSessionId } },
    });
  });
}
