'use server';

import { eq } from 'drizzle-orm';
import { redirect } from 'next/navigation';
import { getDb } from '@/db/client';
import { customers } from '@/db/schema';
import { normalizePhone } from '@/lib/phone';
import { maskPhone, writeAudit } from '@/server/audit';
import {
  hashPassword,
  passwordError,
} from '@/server/auth/password';
import { startCustomerSession } from '@/server/auth/session';

export async function registerAction(formData: FormData): Promise<void> {
  const name = String(formData.get('name') ?? '').trim();
  const phoneInput = String(formData.get('phone') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const confirm = String(formData.get('confirm') ?? '');

  if (name.length < 2) redirect('/register?error=name');

  let phone: string;
  try {
    phone = normalizePhone(phoneInput);
  } catch {
    redirect('/register?error=phone');
  }

  const weak = passwordError(password, 'customer');
  if (weak) redirect('/register?error=weak');
  if (password !== confirm) redirect('/register?error=mismatch');

  const db = getDb();
  const [existing] = await db
    .select()
    .from(customers)
    .where(eq(customers.waNumber, phone))
    .limit(1);

  if (existing?.passwordHash) {
    redirect('/register?error=exists');
  }

  let customerId: string;

  if (existing) {
    const [updated] = await db
      .update(customers)
      .set({
        displayName: existing.displayName ?? name,
        passwordHash: hashPassword(password),
        lastLoginAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(customers.id, existing.id))
      .returning({ id: customers.id });
    customerId = updated.id;
  } else {
    const [created] = await db
      .insert(customers)
      .values({
        waNumber: phone,
        displayName: name,
        passwordHash: hashPassword(password),
        lastLoginAt: new Date(),
      })
      .returning({ id: customers.id });
    customerId = created.id;
  }

  await startCustomerSession(customerId);
  await writeAudit({
    actorRole: 'customer',
    actorLabel: maskPhone(phone),
    action: existing ? 'customer.account_created' : 'customer.register',
    entity: 'customer',
    entityId: customerId,
    diff: { had_guest_history: Boolean(existing) },
  });

  redirect('/account');
}
