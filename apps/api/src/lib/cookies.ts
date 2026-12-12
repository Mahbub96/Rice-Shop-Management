import crypto from 'node:crypto';
import type { Response } from 'express';
import type { Env } from '../config/env';

export const SESSION_COOKIE_NAME = 'amin_sid';
export const CSRF_COOKIE_NAME = 'amin_csrf';

export function generateRandomToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function setSessionCookies(
  res: Response,
  env: Env,
  sessionToken: string,
  csrfToken: string,
): void {
  const maxAgeMs = env.SESSION_DAYS * 24 * 60 * 60 * 1000;
  const secure = env.NODE_ENV === 'production';

  res.cookie(SESSION_COOKIE_NAME, sessionToken, {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs,
  });

  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    httpOnly: false,
    secure,
    sameSite: 'lax',
    path: '/',
    maxAge: maxAgeMs,
  });
}

export function clearSessionCookies(res: Response, env: Env): void {
  const secure = env.NODE_ENV === 'production';
  res.clearCookie(SESSION_COOKIE_NAME, { httpOnly: true, secure, sameSite: 'lax', path: '/' });
  res.clearCookie(CSRF_COOKIE_NAME, { httpOnly: false, secure, sameSite: 'lax', path: '/' });
}
