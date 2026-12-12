import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import pino from 'pino';
import { createApp } from '../src/app';
import type { Env } from '../src/config/env';
import { hashSessionToken } from '../src/lib/cookies';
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

function sessionMock(role: 'owner' | 'staff', token = 'tok', csrfToken = 'csrf') {
  return {
    findUnique: vi.fn().mockResolvedValue({
      id: `sess-${role}`,
      tokenHash: hashSessionToken(token),
      csrfToken,
      expiresAt: new Date(Date.now() + 60_000),
      lastSeenAt: new Date(),
      user: {
        id: `00000000-0000-0000-0000-00000000000${role === 'owner' ? '1' : '2'}`,
        name: role === 'owner' ? 'মালিক' : 'কর্মচারী',
        phone: role === 'owner' ? '01700000001' : '01700000002',
        email: null,
        role,
        active: true,
      },
    }),
  };
}

describe('Master data, RBAC and Stock', () => {
  it('blocks staff from creating items, changing price, or opening balances (403)', async () => {
    const prisma = { session: sessionMock('staff') } as unknown as Db;
    const app = createApp({ env: testEnv, prisma, logger: silentLogger });

    const createItemRes = await request(app)
      .post('/api/v1/items')
      .set('Cookie', ['amin_sid=tok'])
      .set('X-CSRF-Token', 'csrf')
      .send({ brand: 'মিনিকেট', bagKg: 50, sellPrice: 320000 });
    expect(createItemRes.status).toBe(403);

    const priceRes = await request(app)
      .patch('/api/v1/items/00000000-0000-0000-0000-000000000099/price')
      .set('Cookie', ['amin_sid=tok'])
      .set('X-CSRF-Token', 'csrf')
      .send({ sellPrice: 330000 });
    expect(priceRes.status).toBe(403);

    const openingRes = await request(app)
      .post('/api/v1/opening-balances')
      .set('Cookie', ['amin_sid=tok'])
      .set('X-CSRF-Token', 'csrf')
      .send({ date: '2026-12-12', stock: [], buyers: [], parties: [] });
    expect(openingRes.status).toBe(403);
  });

  it('rejects duplicate brand + bagKg on item creation with 409 CONFLICT', async () => {
    const prisma = {
      session: sessionMock('owner'),
      item: {
        findFirst: vi.fn().mockResolvedValue({ id: 'existing-item' }),
      },
    } as unknown as Db;

    const app = createApp({ env: testEnv, prisma, logger: silentLogger });
    const res = await request(app)
      .post('/api/v1/items')
      .set('Cookie', ['amin_sid=tok'])
      .set('X-CSRF-Token', 'csrf')
      .send({ brand: 'মিনিকেট', bagKg: 50, sellPrice: 320000 });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  it('returns stock bags per item without any unitCost fields for staff (PERM-1)', async () => {
    const prisma = {
      session: sessionMock('staff'),
      item: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: 'item-1',
            brand: 'মিনিকেট',
            bagKg: { toNumber: () => 50 },
            sellPrice: BigInt(320000),
            active: true,
          },
        ]),
      },
      stockMovement: {
        groupBy: vi.fn().mockResolvedValue([{ itemId: 'item-1', _sum: { bags: 25 } }]),
      },
    } as unknown as Db;

    const app = createApp({ env: testEnv, prisma, logger: silentLogger });
    const res = await request(app).get('/api/v1/stock').set('Cookie', ['amin_sid=tok']);

    expect(res.status).toBe(200);
    expect(res.body).toEqual([
      {
        itemId: 'item-1',
        brand: 'মিনিকেট',
        bagKg: 50,
        sellPrice: 320000,
        active: true,
        bags: 25,
      },
    ]);
    expect(res.body[0].unitCost).toBeUndefined();
  });
});
