'use server';

import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { getDb } from '@/db/client';
import { adminUsers, customers } from '@/db/schema';
import { writeAudit } from '@/server/audit';
import {
  hashPassword,
  passwordError,
  verifyPassword,
} from '@/server/auth/password';
import {
  clearSession,
  requireSession,
  requireStaff,
} from '@/server/auth/session';
import {
  generateTotpSecret,
  verifyTotp,
} from '@/server/totp';

export async function changePasswordAction(
  formData: FormData,
): Promise<void> {
  const session = await requireSession();
  const current = String(formData.get('current') ?? '');
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');
  const policy = session.kind === 'staff' ? 'staff' : 'customer';

  if (passwordError(password, policy)) {
    redirect('/security?error=weak');
  }
  if (password !== confirm) {
    redirect('/security?error=mismatch');
  }

  const db = getDb();

  if (session.kind === 'staff') {
    if (!verifyPassword(current, session.user.passwordHash)) {
      redirect('/security?error=current');
    }
    await db
      .update(adminUsers)
      .set({
        passwordHash: hashPassword(password),
        updatedAt: new Date(),
      })
      .where(eq(adminUsers.id, session.user.id));

    await writeAudit({
      actorUserId: session.user.id,
      actorRole: session.role,
      actorLabel: session.user.username ?? null,
      action: 'auth.password_change',
      entity: 'admin_user',
      entityId: session.user.id,
    });
  } else {
    if (!verifyPassword(current, session.customer.passwordHash)) {
      redirect('/security?error=current');
    }
    await db
      .update(customers)
      .set({
        passwordHash: hashPassword(password),
        updatedAt: new Date(),
      })
      .where(eq(customers.id, session.customer.id));

    await writeAudit({
      actorRole: 'customer',
      actorLabel: session.customer.waNumber,
      action: 'customer.password_change',
      entity: 'customer',
      entityId: session.customer.id,
    });
  }

  await clearSession();
  redirect('/login?ok=password');
}

export async function startTotpAction(): Promise<void> {
  const session = await requireStaff();
  const db = getDb();

  await db
    .update(adminUsers)
    .set({
      totpSecret: generateTotpSecret(),
      totpEnabled: false,
      updatedAt: new Date(),
    })
    .where(eq(adminUsers.id, session.user.id));

  await writeAudit({
    actorUserId: session.user.id,
    actorRole: session.role,
    actorLabel: session.user.username ?? null,
    action: 'auth.totp_start',
    entity: 'admin_user',
    entityId: session.user.id,
  });

  redirect('/security?totp=setup');
}

export async function verifyTotpAction(
  formData: FormData,
): Promise<void> {
  const session = await requireStaff();
  const code = String(formData.get('code') ?? '').trim();
  const secret = session.user.totpSecret;

  if (!secret || session.user.totpEnabled) {
    redirect('/security?error=totp');
  }
  if (!verifyTotp(secret, code, Date.now())) {
    redirect('/security?totp=setup&error=code');
  }

  const db = getDb();
  await db
    .update(adminUsers)
    .set({ totpEnabled: true, updatedAt: new Date() })
    .where(eq(adminUsers.id, session.user.id));

  await writeAudit({
    actorUserId: session.user.id,
    actorRole: session.role,
    actorLabel: session.user.username ?? null,
    action: 'auth.totp_enable',
    entity: 'admin_user',
    entityId: session.user.id,
  });

  redirect('/security?ok=totp');
}

export async function disableTotpAction(
  formData: FormData,
): Promise<void> {
  const session = await requireStaff();
  const password = String(formData.get('password') ?? '');

  if (!verifyPassword(password, session.user.passwordHash)) {
    redirect('/security?error=current');
  }

  const db = getDb();
  await db
    .update(adminUsers)
    .set({
      totpSecret: null,
      totpEnabled: false,
      updatedAt: new Date(),
    })
    .where(eq(adminUsers.id, session.user.id));

  await writeAudit({
    actorUserId: session.user.id,
    actorRole: session.role,
    actorLabel: session.user.username ?? null,
    action: 'auth.totp_disable',
    entity: 'admin_user',
    entityId: session.user.id,
  });

  redirect('/security?ok=totp-off');
}
