'use server';

import { and, eq } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { getDb } from '@/db/client';
import {
  bookingEvents,
  bookings,
  cashCloses,
  customers,
  payments,
} from '@/db/schema';
import {
  canTransitionBookingStatus,
  type BookingStatus,
} from '@/lib/booking-status';
import { getReport, resolveReportRange } from '@/server/reports';
import { isValidDateKey, toDateKey } from '@/lib/time';
import { writeAudit } from '@/server/audit';
import { getStaffSession } from '@/server/auth/session';

const statusSchema = z.enum([
  'pending',
  'confirmed',
  'completed',
  'cancelled',
  'no_show',
]);

export async function updateBookingStatusAction(input: {
  bookingId: string;
  status: string;
}): Promise<{ ok: boolean; error?: string }> {
  const session = await getStaffSession();
  if (!session) {
    return { ok: false, error: 'Sesi tidak valid. Silakan masuk ulang.' };
  }
  const isBarber = session.role === 'barber';
  if (!isBarber && session.role !== 'cashier' && session.role !== 'owner') {
    return { ok: false, error: 'Tidak punya akses.' };
  }

  const parsed = z
    .object({
      bookingId: z.string().uuid(),
      status: statusSchema,
    })
    .safeParse(input);

  if (!parsed.success) {
    return { ok: false, error: 'Status tidak valid.' };
  }

  const db = getDb();
  const [booking] = await db
    .select({
      id: bookings.id,
      externalId: bookings.externalId,
      status: bookings.status,
      startAt: bookings.startAt,
      barberId: bookings.barberId,
    })
    .from(bookings)
    .where(eq(bookings.id, parsed.data.bookingId))
    .limit(1);

  if (!booking) {
    return { ok: false, error: 'Booking tidak ditemukan.' };
  }

  // Barber hanya boleh menandai kunjungan miliknya: selesai atau tidak hadir.
  if (isBarber) {
    if (!session.user.barberId || booking.barberId !== session.user.barberId) {
      return { ok: false, error: 'Booking ini bukan jadwal Anda.' };
    }
    if (parsed.data.status !== 'completed' && parsed.data.status !== 'no_show') {
      return { ok: false, error: 'Barber hanya bisa menandai selesai atau tidak hadir.' };
    }
  }

  const from = booking.status as BookingStatus;
  const to = parsed.data.status;
  const check = canTransitionBookingStatus({
    from,
    to,
    startAt: booking.startAt,
    now: new Date(),
  });

  if (!check.ok) return { ok: false, error: check.reason };

  await db
    .update(bookings)
    .set({ status: to, updatedAt: new Date() })
    .where(eq(bookings.id, booking.id));

  await db.insert(bookingEvents).values({
    bookingId: booking.id,
    type: 'status_changed',
    actor: session.role,
    payload: { from, to },
  });

  await writeAudit({
    actorUserId: session.user.id,
    actorRole: session.role,
    actorLabel: session.user.username ?? null,
    action: 'booking.status_change',
    entity: 'booking',
    entityId: booking.id,
    diff: { from, to, code: booking.externalId },
  });

  revalidatePath('/cashier');
  revalidatePath('/admin');
  revalidatePath('/barber');
  revalidatePath('/account');

  return { ok: true };
}

export async function saveCustomerNoteAction(
  formData: FormData,
): Promise<void> {
  const session = await getStaffSession();
  if (!session || (session.role !== 'cashier' && session.role !== 'owner')) {
    redirect('/login');
  }

  const parsed = z
    .object({
      id: z.string().uuid(),
      note: z.string().trim().max(1000),
    })
    .safeParse({
      id: formData.get('id'),
      note: formData.get('note'),
    });

  if (!parsed.success) {
    redirect('/cashier?error=customer');
  }

  const db = getDb();
  const [updated] = await db
    .update(customers)
    .set({ notes: parsed.data.note || null, updatedAt: new Date() })
    .where(eq(customers.id, parsed.data.id))
    .returning({ id: customers.id });

  if (!updated) redirect('/cashier?error=customer');

  await writeAudit({
    actorUserId: session.user.id,
    actorRole: session.role,
    actorLabel: session.user.username ?? null,
    action: 'customer.note_update',
    entity: 'customer',
    entityId: parsed.data.id,
    diff: { length: parsed.data.note.length },
  });

  revalidatePath(`/cashier/customers/${parsed.data.id}`);
  revalidatePath('/cashier');
  redirect(`/cashier/customers/${parsed.data.id}?ok=note`);
}

export async function closeCashAction(formData: FormData): Promise<void> {
  const session = await getStaffSession();
  if (!session || (session.role !== 'cashier' && session.role !== 'owner')) {
    redirect('/login');
  }

  const parsed = z
    .object({
      date: z.string().refine(isValidDateKey),
      countedCash: z.coerce.number().int().min(0).max(1_000_000_000),
      note: z.string().trim().max(300).optional(),
      returnTo: z.string().optional(),
    })
    .safeParse({
      date: formData.get('date'),
      countedCash: formData.get('countedCash'),
      note: formData.get('note'),
      returnTo: formData.get('returnTo'),
    });

  if (!parsed.success) {
    redirect('/cashier/reports?error=invalid');
  }

  const report = await getReport(
    resolveReportRange('day', parsed.data.date),
  );
  const expectedCash = report.revenue.cash;
  const variance = parsed.data.countedCash - expectedCash;

  const db = getDb();
  await db
    .insert(cashCloses)
    .values({
      businessDate: parsed.data.date,
      expectedCash,
      countedCash: parsed.data.countedCash,
      variance,
      note: parsed.data.note ?? null,
      closedBy: session.user.id,
    })
    .onConflictDoUpdate({
      target: cashCloses.businessDate,
      set: {
        expectedCash,
        countedCash: parsed.data.countedCash,
        variance,
        note: parsed.data.note ?? null,
        closedBy: session.user.id,
        closedAt: new Date(),
      },
    });

  await writeAudit({
    actorUserId: session.user.id,
    actorRole: session.role,
    actorLabel: session.user.username ?? null,
    action: 'cash.close',
    entity: 'cash_close',
    entityId: parsed.data.date,
    diff: { expectedCash, countedCash: parsed.data.countedCash, variance },
  });

  revalidatePath('/cashier/reports');
  revalidatePath('/owner/reports');

  const returnTo = parsed.data.returnTo?.startsWith('/')
    ? parsed.data.returnTo
    : '/cashier/reports';
  const separator = returnTo.includes('?') ? '&' : '?';
  redirect(`${returnTo}${separator}date=${parsed.data.date}&ok=closed`);
}

const voidSchema = z.object({
  bookingId: z.string().uuid(),
  reason: z.string().trim().min(3, 'Alasan minimal 3 huruf.').max(200),
});

/**
 * Batalkan (void) pembayaran yang salah input. Pembayaran dihapus dari
 * rekap, booking kembali "terkonfirmasi" agar bisa dibayar ulang, dan
 * jejaknya (nominal, metode, alasan, pelaku) tersimpan di audit log.
 */
export async function voidPaymentAction(input: {
  bookingId: string;
  reason: string;
}): Promise<{ ok: boolean; error?: string }> {
  const session = await getStaffSession();
  if (!session || (session.role !== 'cashier' && session.role !== 'owner')) {
    return { ok: false, error: 'Sesi tidak valid. Silakan masuk ulang.' };
  }

  const parsed = voidSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Data tidak valid.' };
  }

  const db = getDb();
  const [row] = await db
    .select({
      paymentId: payments.id,
      amount: payments.amount,
      method: payments.method,
      paidAt: payments.paidAt,
      bookingStatus: bookings.status,
      code: bookings.externalId,
    })
    .from(payments)
    .innerJoin(bookings, eq(bookings.id, payments.bookingId))
    .where(eq(payments.bookingId, parsed.data.bookingId))
    .limit(1);

  if (!row) return { ok: false, error: 'Pembayaran tidak ditemukan.' };

  const businessDate = toDateKey(row.paidAt);
  const [closed] = await db
    .select({ id: cashCloses.id })
    .from(cashCloses)
    .where(eq(cashCloses.businessDate, businessDate))
    .limit(1);

  if (closed) {
    return {
      ok: false,
      error: 'Kas hari itu sudah ditutup. Hubungi owner untuk koreksi.',
    };
  }

  await db.delete(payments).where(eq(payments.id, row.paymentId));

  if (row.bookingStatus === 'completed') {
    await db
      .update(bookings)
      .set({ status: 'confirmed', updatedAt: new Date() })
      .where(and(eq(bookings.id, parsed.data.bookingId)));

    await db.insert(bookingEvents).values({
      bookingId: parsed.data.bookingId,
      type: 'status_changed',
      actor: session.role,
      payload: { from: 'completed', to: 'confirmed', reason: 'payment_void' },
    });
  }

  await writeAudit({
    actorUserId: session.user.id,
    actorRole: session.role,
    actorLabel: session.user.username ?? null,
    action: 'payment.void',
    entity: 'payment',
    entityId: row.paymentId,
    diff: {
      booking: row.code,
      amount: row.amount,
      method: row.method,
      reason: parsed.data.reason,
    },
  });

  revalidatePath('/cashier');
  revalidatePath('/cashier/reports');
  revalidatePath('/owner/reports');
  revalidatePath('/barber');

  return { ok: true };
}
