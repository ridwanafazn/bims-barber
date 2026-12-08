import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { getDb } from '@/db/client';
import {
  adminUsers,
  customers,
  type AdminUser,
  type Customer,
} from '@/db/schema';
import { logger } from '@/lib/logger';
import {
  homeForRole,
  normalizeStaffRole,
} from './permissions';
import {
  CUSTOMER_TTL_MS,
  SESSION_COOKIE,
  STAFF_TTL_MS,
  createSessionToken,
  verifySessionToken,
  type SessionPayload,
  type StaffRole,
} from './token';

let fallbackSecret: string | null = null;

export function sessionSecret(): string {
  const configured = process.env.ADMIN_SESSION_SECRET;
  if (configured) return configured;

  if (!fallbackSecret) {
    fallbackSecret = randomBytes(32).toString('hex');
    logger.warn('auth.session_secret_missing', {
      message:
        'ADMIN_SESSION_SECRET belum diset. Memakai secret acak per proses; sesi akan hilang saat restart.',
    });
  }
  return fallbackSecret;
}

function cookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds,
  };
}

async function writeSession(
  payload: SessionPayload,
  ttlMs: number,
): Promise<void> {
  const store = await cookies();
  store.set(
    SESSION_COOKIE,
    createSessionToken(payload, sessionSecret()),
    cookieOptions(Math.floor(ttlMs / 1000)),
  );
}

export async function startStaffSession(
  userId: string,
  role: StaffRole,
): Promise<void> {
  await writeSession(
    {
      v: 1,
      kind: 'staff',
      sub: userId,
      role,
      exp: Date.now() + STAFF_TTL_MS,
    },
    STAFF_TTL_MS,
  );
}

export async function startCustomerSession(
  customerId: string,
): Promise<void> {
  await writeSession(
    {
      v: 1,
      kind: 'customer',
      sub: customerId,
      exp: Date.now() + CUSTOMER_TTL_MS,
    },
    CUSTOMER_TTL_MS,
  );
}

export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function readSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return verifySessionToken(
    store.get(SESSION_COOKIE)?.value,
    sessionSecret(),
  );
}

export type StaffSession = {
  kind: 'staff';
  user: AdminUser;
  role: StaffRole;
};

export type CustomerSession = {
  kind: 'customer';
  customer: Customer;
};

export type AppSession = StaffSession | CustomerSession;

// cache(): layout dan page memanggil ini bersamaan; cukup satu query per request.
export const getStaffSession = cache(async (): Promise<StaffSession | null> => {
  const payload = await readSession();
  if (!payload || payload.kind !== 'staff') return null;

  const db = getDb();
  const [user] = await db
    .select()
    .from(adminUsers)
    .where(eq(adminUsers.id, payload.sub))
    .limit(1);

  if (!user || !user.active) return null;
  const role = normalizeStaffRole(user.role);
  if (!role) return null;

  return { kind: 'staff', user, role };
});

export const getCustomerSession = cache(async (): Promise<CustomerSession | null> => {
  const payload = await readSession();
  if (!payload || payload.kind !== 'customer') return null;

  const db = getDb();
  const [customer] = await db
    .select()
    .from(customers)
    .where(eq(customers.id, payload.sub))
    .limit(1);

  if (!customer || customer.status !== 'active') return null;
  return { kind: 'customer', customer };
});

export async function getAppSession(): Promise<AppSession | null> {
  const payload = await readSession();
  if (!payload) return null;
  if (payload.kind === 'staff') return getStaffSession();
  return getCustomerSession();
}

export function sessionHome(session: AppSession): string {
  return session.kind === 'staff'
    ? homeForRole(session.role)
    : '/account';
}

export async function requireStaff(
  allowed?: StaffRole[],
): Promise<StaffSession> {
  const session = await getStaffSession();
  if (!session) redirect('/login');
  if (allowed && !allowed.includes(session.role)) {
    redirect(homeForRole(session.role));
  }
  return session;
}

export async function requireCustomer(): Promise<CustomerSession> {
  const session = await getAppSession();
  if (!session) redirect('/login');
  if (session.kind === 'staff') redirect(homeForRole(session.role));
  return session;
}

export async function requireSession(): Promise<AppSession> {
  const session = await getAppSession();
  if (!session) redirect('/login');
  return session;
}
