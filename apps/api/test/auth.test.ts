import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import pino from 'pino';
import { createApp } from '../src/app';
import type { Env } from '../src/config/env';
import { hashSessionToken } from '../src/lib/cookies';
import { hashPassword } from '../src/lib/password';
import type { Db } from '../src/lib/prisma';

const testEnv: Env = {
  NODE_ENV: 'test',
  PORT: 3000,
  DATABASE_URL: 'postgresql://localhost:5432/test',
  SESSION_SECRET: '0123456789abcdef0123456789abcdef',
  SESSION_DAYS: 30,
  WEB_ORIGIN: 'http://localhost:5173',
  LOG_LEVEL: 'silent',
};

const silentLogger = pino({ level: 'silent' });

describe('Auth, CSRF and RBAC', () => {
  it('logs in with Bangla digits phone, sets cookies and returns user + csrfToken', async () => {
    const passwordHash = await hashPassword('Secret123!');
    const mockUser = {
      id: '00000000-0000-0000-0000-000000000010',
      name: 'মালিক',
      phone: '01700000001',
      email: null,
      passwordHash,
      role: 'owner' as const,
      active: true,
      failedLogins: 0,
      lockedUntil: null,
    };

    const tx = {
      user: { update: vi.fn() },
      session: { create: vi.fn().mockResolvedValue({ id: 'sess-1' }) },
    };

    const prisma = {
      user: {
        findFirst: vi.fn().mockResolvedValue(mockUser),
      },
      $transaction: vi.fn(async (fn: (t: typeof tx) => unknown) => fn(tx)),
    } as unknown as Db;

    const app = createApp({ env: testEnv, prisma, logger: silentLogger });
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ login: '০১৭০০০০০০০১', password: 'Secret123!' });

    expect(res.status).toBe(200);
    expect(res.body.user.phone).toBe('01700000001');
    expect(res.body.csrfToken).toBeTruthy();
    const cookies = res.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((c) => c.startsWith('amin_sid=') && c.includes('HttpOnly'))).toBe(true);
    expect(cookies.some((c) => c.startsWith('amin_csrf='))).toBe(true);
  });

  it('locks account on 5th failed login attempt', async () => {
    const passwordHash = await hashPassword('CorrectPass1!');
    const mockUser = {
      id: '00000000-0000-0000-0000-000000000011',
      name: 'কর্মচারী',
      phone: '01700000002',
      email: null,
      passwordHash,
      role: 'staff' as const,
      active: true,
      failedLogins: 4,
      lockedUntil: null,
    };

    const updateMock = vi.fn().mockResolvedValue({});
    const prisma = {
      user: {
        findFirst: vi.fn().mockResolvedValue(mockUser),
        update: updateMock,
      },
    } as unknown as Db;

    const app = createApp({ env: testEnv, prisma, logger: silentLogger });
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ login: '01700000002', password: 'WrongPassword!' });

    expect(res.status).toBe(423);
    expect(res.body.error.code).toBe('ACCOUNT_LOCKED');
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ failedLogins: 5 }),
      }),
    );
  });

  it('rejects inactive user login with 403 ACCOUNT_INACTIVE', async () => {
    const prisma = {
      user: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'u-inactive',
          active: false,
          lockedUntil: null,
        }),
      },
    } as unknown as Db;

    const app = createApp({ env: testEnv, prisma, logger: silentLogger });
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ login: '01700000002', password: 'AnyPassword1!' });

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_INACTIVE');
  });

  it('blocks state-changing requests without valid X-CSRF-Token', async () => {
    const token = 'raw-session-token';
    const prisma = {
      session: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'sess-1',
          tokenHash: hashSessionToken(token),
          csrfToken: 'expected-csrf-token',
          expiresAt: new Date(Date.now() + 60_000),
          lastSeenAt: new Date(),
          user: {
            id: 'u-1',
            name: 'Staff',
            phone: '01700000002',
            email: null,
            role: 'staff',
            active: true,
          },
        }),
      },
    } as unknown as Db;

    const app = createApp({ env: testEnv, prisma, logger: silentLogger });
    const res = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', [`amin_sid=${token}`]);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF');
  });

  it('returns 403 FORBIDDEN when staff calls owner-only /users or PATCH /settings', async () => {
    const token = 'staff-session-token';
    const prisma = {
      session: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'sess-staff',
          tokenHash: hashSessionToken(token),
          csrfToken: 'staff-csrf',
          expiresAt: new Date(Date.now() + 60_000),
          lastSeenAt: new Date(),
          user: {
            id: 'u-staff',
            name: 'কর্মচারী',
            phone: '01700000002',
            email: null,
            role: 'staff',
            active: true,
          },
        }),
      },
    } as unknown as Db;

    const app = createApp({ env: testEnv, prisma, logger: silentLogger });

    const usersRes = await request(app)
      .get('/api/v1/users')
      .set('Cookie', [`amin_sid=${token}`]);
    expect(usersRes.status).toBe(403);
    expect(usersRes.body.error.code).toBe('FORBIDDEN');

    const settingsRes = await request(app)
      .patch('/api/v1/settings')
      .set('Cookie', [`amin_sid=${token}`])
      .set('X-CSRF-Token', 'staff-csrf')
      .send({
        shopName: 'আমিন ট্রেডার্স',
        staffDiscountLimit: 10000,
        defaultPrint: 'receipt80',
      });
    expect(settingsRes.status).toBe(403);
    expect(settingsRes.body.error.code).toBe('FORBIDDEN');
  });
});
