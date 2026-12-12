import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import pino from 'pino';
import { createApp } from '../src/app';
import type { Env } from '../src/config/env';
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

describe('GET /api/v1/health', () => {
  it('returns 200 ok when the database responds', async () => {
    const prisma = { $queryRaw: vi.fn().mockResolvedValue([{ '?column?': 1 }]) } as unknown as Db;
    const app = createApp({ env: testEnv, prisma, logger: silentLogger });

    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.db).toBe('up');
  });

  it('returns 503 degraded when the database query fails', async () => {
    const prisma = { $queryRaw: vi.fn().mockRejectedValue(new Error('conn refused')) } as unknown as Db;
    const app = createApp({ env: testEnv, prisma, logger: silentLogger });

    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(503);
    expect(res.body.status).toBe('degraded');
    expect(res.body.db).toBe('down');
  });

  it('returns Bangla 404 for unknown API routes', async () => {
    const prisma = { $queryRaw: vi.fn() } as unknown as Db;
    const app = createApp({ env: testEnv, prisma, logger: silentLogger });

    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
