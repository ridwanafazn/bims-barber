import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const ADMIN_COOKIE = 'bims_admin';
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

export function createSessionToken(
  now: number,
  secret: string,
  ttlMs = SESSION_TTL_MS,
): string {
  const expiresAt = now + ttlMs;
  const payload = `v1.${expiresAt}`;
  const signature = createHmac('sha256', secret).update(payload).digest('hex');
  return `${payload}.${signature}`;
}

export function verifySessionToken(
  token: string | undefined,
  now: number,
  secret: string,
): boolean {
  if (!token) return false;

  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return false;

  const expiresAt = Number(parts[1]);
  if (!Number.isFinite(expiresAt) || expiresAt < now) return false;

  const expected = createHmac('sha256', secret)
    .update(`v1.${expiresAt}`)
    .digest('hex');

  return safeEqual(parts[2], expected);
}

export function verifyAdminPassword(
  input: string,
  expected: string | undefined,
): boolean {
  if (!expected) return false;
  const inputHash = createHash('sha256').update(input).digest();
  const expectedHash = createHash('sha256').update(expected).digest();
  return timingSafeEqual(inputHash, expectedHash);
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
