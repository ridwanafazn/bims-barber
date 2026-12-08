import { eq, or, sql } from 'drizzle-orm';
import { getDb } from '@/db/client';
import { adminUsers, customers } from '@/db/schema';
import { normalizePhone } from '@/lib/phone';
import { logger } from '@/lib/logger';
import { verifyAdminPassword } from '../admin-session';
import { maskPhone, writeAudit } from '../audit';
import { verifyTotp } from '../totp';
import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  verifyPassword,
} from './password';
import {
  homeForRole,
  normalizeStaffRole,
} from './permissions';
import {
  startCustomerSession,
  startStaffSession,
} from './session';

export type LoginResult =
  | { ok: true; redirectTo: string }
  | { ok: false; reason: 'invalid' | 'rate_limited' };

function tryNormalizePhone(value: string): string | null {
  try {
    return normalizePhone(value);
  } catch {
    return null;
  }
}

async function bootstrapOwner(
  identifier: string,
  password: string,
  code: string,
): Promise<LoginResult | null> {
  if (identifier.toLowerCase() !== 'owner') return null;
  if (!process.env.ADMIN_PASSWORD) return null;

  const db = getDb();
  const [existingOwner] = await db
    .select({ id: adminUsers.id })
    .from(adminUsers)
    .where(eq(adminUsers.role, 'owner'))
    .limit(1);

  if (existingOwner) return null;

  if (!verifyAdminPassword(password, process.env.ADMIN_PASSWORD)) {
    return null;
  }

  const legacyTotp = process.env.ADMIN_TOTP_SECRET;
  if (legacyTotp) {
    if (!code || !verifyTotp(legacyTotp, code, Date.now())) {
      return null;
    }
  }

  const [owner] = await db
    .insert(adminUsers)
    .values({
      username: 'owner',
      name: 'Owner BIMS',
      role: 'owner',
      active: true,
      passwordHash: hashPassword(password),
    })
    .returning();

  await startStaffSession(owner.id, 'owner');
  await writeAudit({
    actorUserId: owner.id,
    actorRole: 'owner',
    actorLabel: owner.username,
    action: 'auth.bootstrap_owner',
    entity: 'admin_user',
    entityId: owner.id,
  });

  return { ok: true, redirectTo: '/owner' };
}

export async function loginWithPassword(input: {
  identifier: string;
  password: string;
  code?: string;
}): Promise<LoginResult> {
  const identifier = input.identifier.trim();
  const password = input.password;
  const code = input.code?.trim() ?? '';

  if (!identifier || !password) {
    return { ok: false, reason: 'invalid' };
  }

  const db = getDb();
  const phone = tryNormalizePhone(identifier);
  const lowered = identifier.toLowerCase();

  const conditions = [
    sql`lower(${adminUsers.username}) = ${lowered}`,
    sql`lower(${adminUsers.email}) = ${lowered}`,
  ];
  if (phone) conditions.push(eq(adminUsers.phone, phone));

  const [staff] = await db
    .select()
    .from(adminUsers)
    .where(or(...conditions))
    .limit(1);

  if (staff) {
    if (!staff.active || !verifyPassword(password, staff.passwordHash)) {
      return { ok: false, reason: 'invalid' };
    }

    const role = normalizeStaffRole(staff.role);
    if (!role) return { ok: false, reason: 'invalid' };

    if (staff.totpEnabled) {
      if (
        !staff.totpSecret ||
        !code ||
        !verifyTotp(staff.totpSecret, code, Date.now())
      ) {
        return { ok: false, reason: 'invalid' };
      }
    }

    await startStaffSession(staff.id, role);
    await db
      .update(adminUsers)
      .set({ lastLoginAt: new Date(), updatedAt: new Date() })
      .where(eq(adminUsers.id, staff.id));

    await writeAudit({
      actorUserId: staff.id,
      actorRole: role,
      actorLabel: staff.username ?? staff.phone ?? staff.id,
      action: 'auth.login',
      entity: 'admin_user',
      entityId: staff.id,
    });

    return { ok: true, redirectTo: homeForRole(role) };
  }

  if (phone) {
    const [customer] = await db
      .select()
      .from(customers)
      .where(eq(customers.waNumber, phone))
      .limit(1);

    if (
      customer &&
      customer.status === 'active' &&
      verifyPassword(password, customer.passwordHash)
    ) {
      await startCustomerSession(customer.id);
      await db
        .update(customers)
        .set({ lastLoginAt: new Date(), updatedAt: new Date() })
        .where(eq(customers.id, customer.id));

      await writeAudit({
        actorRole: 'customer',
        actorLabel: maskPhone(customer.waNumber),
        action: 'customer.login',
        entity: 'customer',
        entityId: customer.id,
      });

      return { ok: true, redirectTo: '/account' };
    }
  }

  const bootstrapped = await bootstrapOwner(identifier, password, code);
  if (bootstrapped) return bootstrapped;

  // Samakan waktu respons untuk identifier yang tidak ada.
  verifyPassword(password, DUMMY_PASSWORD_HASH);
  logger.warn('auth.login_failed', { identifierType: phone ? 'phone' : 'text' });
  return { ok: false, reason: 'invalid' };
}
