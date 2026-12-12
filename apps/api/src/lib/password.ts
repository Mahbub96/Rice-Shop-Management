import argon2, { type HashOptions } from 'argon2';

/** argon2id with OWASP-recommended minimums (NFR-9, Architecture §8). */
const OPTIONS: HashOptions & { raw: false } = {
  type: argon2.argon2id as HashOptions['type'],
  memoryCost: 19_456, // 19 MiB
  timeCost: 2,
  parallelism: 1,
  raw: false,
};

export function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, OPTIONS);
}

export async function verifyPassword(hash: string, password: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}
