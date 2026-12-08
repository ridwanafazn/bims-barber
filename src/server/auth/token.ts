import { createHmac, timingSafeEqual } from 'node:crypto';

export const SESSION_COOKIE = 'bims_session';
export const STAFF_TTL_MS = 8 * 60 * 60 * 1000;
export const CUSTOMER_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type StaffRole = 'owner' | 'cashier' | 'barber';
export type SessionKind = 'staff' | 'customer';

export type SessionPayload = {
  v: 1;
  kind: SessionKind;
  sub: string;
  role?: StaffRole;
  exp: number;
};

function sign(body: string, secret: string): string {
  return createHmac('sha256', secret).update(body).digest('base64url');
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a, 'utf8');
  const right = Buffer.from(b, 'utf8');
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

export function createSessionToken(
  payload: SessionPayload,
  secret: string,
): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url',
  );
  return `${body}.${sign(body, secret)}`;
}

export function verifySessionToken(
  token: string | undefined,
  secret: string,
  now = Date.now(),
): SessionPayload | null {
  if (!token) return null;

  const separator = token.lastIndexOf('.');
  if (separator <= 0) return null;

  const body = token.slice(0, separator);
  const signature = token.slice(separator + 1);
  if (!safeEqual(signature, sign(body, secret))) return null;

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object') return null;
  const value = parsed as Partial<SessionPayload>;

  if (value.v !== 1 || !value.sub || !value.exp) return null;
  if (value.kind !== 'staff' && value.kind !== 'customer') return null;
  if (value.exp < now) return null;
  if (
    value.kind === 'staff' &&
    value.role !== 'owner' &&
    value.role !== 'cashier' &&
    value.role !== 'barber'
  ) {
    return null;
  }

  return {
    v: 1,
    kind: value.kind,
    sub: value.sub,
    ...(value.role ? { role: value.role } : {}),
    exp: value.exp,
  };
}
