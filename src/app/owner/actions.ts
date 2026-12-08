'use server';

import { eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getDb } from '@/db/client';
import {
  adminUsers,
  barbers,
  scheduleBlocks,
  services,
} from '@/db/schema';
import { normalizePhone } from '@/lib/phone';
import {
  isValidDateKey,
  timeStringToMinutes,
  zonedDateTimeToUtc,
} from '@/lib/time';
import { writeAudit } from '@/server/audit';
import {
  hashPassword,
  passwordError,
} from '@/server/auth/password';
import { requireStaff } from '@/server/auth/session';

const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9._-]{3,32}$/, 'Username tidak valid');

function isUniqueViolation(error: unknown): boolean {
  return (
    error !== null &&
    typeof error === 'object' &&
    'code' in error &&
    (error as { code?: string }).code === '23505'
  );
}

export async function createStaffAction(formData: FormData): Promise<void> {
  const session = await requireStaff(['owner']);
  const parsed = z
    .object({
      name: z.string().trim().min(2).max(80),
      username: usernameSchema,
      phone: z.string().trim().min(8).max(20),
      role: z.enum(['cashier', 'barber']),
      password: z.string().min(1).max(200),
      barberId: z.string().uuid().optional(),
    })
    .safeParse({
      name: formData.get('name'),
      username: formData.get('username'),
      phone: formData.get('phone'),
      role: formData.get('role'),
      password: formData.get('password'),
      barberId: String(formData.get('barberId') ?? '') || undefined,
    });

  if (!parsed.success) redirect('/owner/users?error=invalid');
  if (passwordError(parsed.data.password, 'staff')) {
    redirect('/owner/users?error=weak');
  }

  let phone: string;
  try {
    phone = normalizePhone(parsed.data.phone);
  } catch {
    redirect('/owner/users?error=phone');
  }

  if (parsed.data.role === 'barber' && !parsed.data.barberId) {
    redirect('/owner/users?error=barber');
  }

  const db = getDb();

  if (parsed.data.role === 'barber' && parsed.data.barberId) {
    const [barber] = await db
      .select({ id: barbers.id })
      .from(barbers)
      .where(eq(barbers.id, parsed.data.barberId))
      .limit(1);
    if (!barber) redirect('/owner/users?error=barber');
  }

  try {
    const [created] = await db
      .insert(adminUsers)
      .values({
        name: parsed.data.name,
        username: parsed.data.username,
        phone,
        role: parsed.data.role,
        passwordHash: hashPassword(parsed.data.password),
        barberId:
          parsed.data.role === 'barber' ? parsed.data.barberId : null,
        active: true,
      })
      .returning({ id: adminUsers.id });

    await writeAudit({
      actorUserId: session.user.id,
      actorRole: session.role,
      actorLabel: session.user.username ?? null,
      action: 'staff.create',
      entity: 'admin_user',
      entityId: created.id,
      diff: { role: parsed.data.role, username: parsed.data.username },
    });
  } catch (error) {
    if (isUniqueViolation(error)) {
      redirect('/owner/users?error=exists');
    }
    throw error;
  }

  revalidatePath('/owner/users');
  redirect('/owner/users?ok=created');
}

export async function toggleStaffAction(formData: FormData): Promise<void> {
  const session = await requireStaff(['owner']);
  const id = String(formData.get('id') ?? '');
  const active = String(formData.get('active') ?? '') === 'true';

  if (!id) redirect('/owner/users?error=invalid');
  if (id === session.user.id && !active) {
    redirect('/owner/users?error=self');
  }

  const db = getDb();
  const [updated] = await db
    .update(adminUsers)
    .set({ active, updatedAt: new Date() })
    .where(eq(adminUsers.id, id))
    .returning({ id: adminUsers.id });

  if (!updated) redirect('/owner/users?error=notfound');

  await writeAudit({
    actorUserId: session.user.id,
    actorRole: session.role,
    actorLabel: session.user.username ?? null,
    action: active ? 'staff.activate' : 'staff.deactivate',
    entity: 'admin_user',
    entityId: id,
  });

  revalidatePath('/owner/users');
}

export async function resetStaffPasswordAction(
  formData: FormData,
): Promise<void> {
  const session = await requireStaff(['owner']);
  const id = String(formData.get('id') ?? '');
  const password = String(formData.get('password') ?? '');

  if (!id || passwordError(password, 'staff')) {
    redirect('/owner/users?error=weak');
  }

  const db = getDb();
  const [updated] = await db
    .update(adminUsers)
    .set({
      passwordHash: hashPassword(password),
      updatedAt: new Date(),
    })
    .where(eq(adminUsers.id, id))
    .returning({ id: adminUsers.id });

  if (!updated) redirect('/owner/users?error=notfound');

  await writeAudit({
    actorUserId: session.user.id,
    actorRole: session.role,
    actorLabel: session.user.username ?? null,
    action: 'staff.reset_password',
    entity: 'admin_user',
    entityId: id,
  });

  revalidatePath('/owner/users');
  redirect('/owner/users?ok=reset');
}

export async function updateServiceAction(formData: FormData): Promise<void> {
  const session = await requireStaff(['owner']);
  const promoDays = formData
    .getAll('promoDays')
    .map((value) => Number(value))
    .filter((value) => Number.isInteger(value) && value >= 0 && value <= 6);
  const promoStartTime = String(
    formData.get('promoStartTime') ?? '',
  ).trim();
  const promoEndTime = String(formData.get('promoEndTime') ?? '').trim();

  if (Boolean(promoStartTime) !== Boolean(promoEndTime)) {
    redirect('/owner/catalog?error=promo_time');
  }
  if (promoStartTime && promoStartTime >= promoEndTime) {
    redirect('/owner/catalog?error=promo_time');
  }

  const parsed = z
    .object({
      id: z.string().uuid(),
      name: z.string().trim().min(2).max(80),
      durationMin: z.coerce.number().int().min(5).max(240),
      price: z.coerce.number().int().min(0).max(100_000_000),
      promoPrice: z
        .string()
        .optional()
        .transform((value) => (value?.trim() ? Number(value) : null))
        .pipe(z.number().int().min(0).max(100_000_000).nullable()),
      promoStartTime: z
        .string()
        .regex(/^\d{2}:\d{2}$/)
        .nullable(),
      promoEndTime: z
        .string()
        .regex(/^\d{2}:\d{2}$/)
        .nullable(),
      active: z.boolean(),
    })
    .safeParse({
      id: formData.get('id'),
      name: formData.get('name'),
      durationMin: formData.get('durationMin'),
      price: formData.get('price'),
      promoPrice: formData.get('promoPrice'),
      promoStartTime: promoStartTime || null,
      promoEndTime: promoEndTime || null,
      active: formData.get('active') === 'on',
    });

  if (!parsed.success) redirect('/owner/catalog?error=invalid');

  const db = getDb();
  const [updated] = await db
    .update(services)
    .set({
      name: parsed.data.name,
      durationMin: parsed.data.durationMin,
      price: parsed.data.price,
      promoPrice: parsed.data.promoPrice,
      promoDays: promoDays.length > 0 ? promoDays : null,
      promoStartTime: parsed.data.promoStartTime,
      promoEndTime: parsed.data.promoEndTime,
      active: parsed.data.active,
      updatedAt: new Date(),
    })
    .where(eq(services.id, parsed.data.id))
    .returning({ id: services.id });

  if (!updated) redirect('/owner/catalog?error=notfound');

  await writeAudit({
    actorUserId: session.user.id,
    actorRole: session.role,
    actorLabel: session.user.username ?? null,
    action: 'catalog.service_update',
    entity: 'service',
    entityId: parsed.data.id,
    diff: {
      name: parsed.data.name,
      durationMin: parsed.data.durationMin,
      price: parsed.data.price,
      promoPrice: parsed.data.promoPrice,
      promoDays: promoDays.length > 0 ? promoDays : null,
      promoStartTime: parsed.data.promoStartTime,
      promoEndTime: parsed.data.promoEndTime,
      active: parsed.data.active,
    },
  });

  revalidatePath('/owner/catalog');
  redirect('/owner/catalog?ok=service');
}

export async function updateBarberAction(formData: FormData): Promise<void> {
  const session = await requireStaff(['owner']);
  const parsed = z
    .object({
      id: z.string().uuid(),
      name: z.string().trim().min(2).max(80),
      active: z.boolean(),
      commissionType: z
        .string()
        .optional()
        .transform((value) => value?.trim() || null)
        .pipe(z.enum(['flat', 'percent']).nullable()),
      commissionValue: z
        .string()
        .optional()
        .transform((value) => (value?.trim() ? Number(value) : null))
        .pipe(z.number().int().min(0).max(1_000_000).nullable()),
    })
    .safeParse({
      id: formData.get('id'),
      name: formData.get('name'),
      active: formData.get('active') === 'on',
      commissionType: formData.get('commissionType'),
      commissionValue: formData.get('commissionValue'),
    });

  if (!parsed.success) redirect('/owner/catalog?error=invalid');

  const db = getDb();
  const [updated] = await db
    .update(barbers)
    .set({
      name: parsed.data.name,
      active: parsed.data.active,
      commissionType: parsed.data.commissionType,
      commissionValue: parsed.data.commissionValue,
      updatedAt: new Date(),
    })
    .where(eq(barbers.id, parsed.data.id))
    .returning({ id: barbers.id });

  if (!updated) redirect('/owner/catalog?error=notfound');

  await writeAudit({
    actorUserId: session.user.id,
    actorRole: session.role,
    actorLabel: session.user.username ?? null,
    action: 'catalog.barber_update',
    entity: 'barber',
    entityId: parsed.data.id,
    diff: {
      name: parsed.data.name,
      active: parsed.data.active,
      commissionType: parsed.data.commissionType,
      commissionValue: parsed.data.commissionValue,
    },
  });

  revalidatePath('/owner/catalog');
  redirect('/owner/catalog?ok=barber');
}

export async function createBlockAction(formData: FormData): Promise<void> {
  const session = await requireStaff(['owner']);
  const parsed = z
    .object({
      date: z.string().refine(isValidDateKey),
      startTime: z.string().regex(/^\d{2}:\d{2}$/),
      endTime: z.string().regex(/^\d{2}:\d{2}$/),
      barberId: z.string().uuid().optional(),
      reason: z.string().trim().max(160).optional(),
    })
    .safeParse({
      date: formData.get('date'),
      startTime: formData.get('startTime'),
      endTime: formData.get('endTime'),
      barberId: String(formData.get('barberId') ?? '') || undefined,
      reason: String(formData.get('reason') ?? '').trim() || undefined,
    });

  if (!parsed.success) redirect('/owner/blocks?error=invalid');
  if (
    timeStringToMinutes(parsed.data.endTime) <=
    timeStringToMinutes(parsed.data.startTime)
  ) {
    redirect('/owner/blocks?error=range');
  }

  const startAt = zonedDateTimeToUtc(
    parsed.data.date,
    timeStringToMinutes(parsed.data.startTime),
  );
  const endAt = zonedDateTimeToUtc(
    parsed.data.date,
    timeStringToMinutes(parsed.data.endTime),
  );

  if (startAt.getTime() < Date.now()) {
    redirect('/owner/blocks?error=past');
  }

  const db = getDb();
  const [created] = await db
    .insert(scheduleBlocks)
    .values({
      barberId: parsed.data.barberId ?? null,
      startAt,
      endAt,
      reason: parsed.data.reason ?? null,
      createdBy: session.user.id,
    })
    .returning({ id: scheduleBlocks.id });

  await writeAudit({
    actorUserId: session.user.id,
    actorRole: session.role,
    actorLabel: session.user.username ?? null,
    action: 'schedule.block_create',
    entity: 'schedule_block',
    entityId: created.id,
    diff: {
      date: parsed.data.date,
      start: parsed.data.startTime,
      end: parsed.data.endTime,
      barberId: parsed.data.barberId ?? null,
    },
  });

  revalidatePath('/owner/blocks');
  revalidatePath('/cashier');
  redirect('/owner/blocks?ok=created');
}

export async function deleteBlockAction(formData: FormData): Promise<void> {
  const session = await requireStaff(['owner']);
  const id = String(formData.get('id') ?? '');
  if (!id) redirect('/owner/blocks?error=invalid');

  const db = getDb();
  const [deleted] = await db
    .delete(scheduleBlocks)
    .where(eq(scheduleBlocks.id, id))
    .returning({ id: scheduleBlocks.id });

  if (!deleted) redirect('/owner/blocks?error=notfound');

  await writeAudit({
    actorUserId: session.user.id,
    actorRole: session.role,
    actorLabel: session.user.username ?? null,
    action: 'schedule.block_delete',
    entity: 'schedule_block',
    entityId: id,
  });

  revalidatePath('/owner/blocks');
  revalidatePath('/cashier');
  redirect('/owner/blocks?ok=deleted');
}
