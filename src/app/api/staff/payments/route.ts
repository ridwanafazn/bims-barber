import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/db/client';
import {
  barbers,
  bookingEvents,
  bookings,
  payments,
} from '@/db/schema';
import { commissionFor } from '@/lib/commission';
import { writeAudit } from '@/server/audit';
import { getStaffSession } from '@/server/auth/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  bookingId: z.string().uuid(),
  amount: z.coerce.number().int().min(1).max(100_000_000),
  method: z.enum(['cash', 'qris']),
  note: z.string().trim().max(300).optional(),
});

export async function POST(request: Request): Promise<Response> {
  const session = await getStaffSession();
  if (!session) {
    return Response.json({ error: 'Silakan masuk.' }, { status: 401 });
  }
  if (session.role !== 'cashier' && session.role !== 'owner') {
    return Response.json({ error: 'Tidak punya akses.' }, { status: 403 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Body harus JSON.' }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: 'Data pembayaran tidak valid.' }, { status: 400 });
  }

  const db = getDb();
  const [booking] = await db
    .select({
      id: bookings.id,
      externalId: bookings.externalId,
      status: bookings.status,
      priceSnapshot: bookings.priceSnapshot,
      barberId: bookings.barberId,
      commissionType: barbers.commissionType,
      commissionValue: barbers.commissionValue,
    })
    .from(bookings)
    .innerJoin(barbers, eq(barbers.id, bookings.barberId))
    .where(eq(bookings.id, parsed.data.bookingId))
    .limit(1);

  if (!booking) {
    return Response.json({ error: 'Booking tidak ditemukan.' }, { status: 404 });
  }
  if (booking.status === 'cancelled' || booking.status === 'no_show') {
    return Response.json(
      { error: 'Booking ini tidak bisa dibayar.' },
      { status: 400 },
    );
  }

  const [existing] = await db
    .select({ id: payments.id })
    .from(payments)
    .where(eq(payments.bookingId, booking.id))
    .limit(1);

  if (existing) {
    return Response.json(
      { error: 'Booking ini sudah dibayar.' },
      { status: 409 },
    );
  }

  const commissionAmount = commissionFor(parsed.data.amount, {
    commissionType: booking.commissionType,
    commissionValue: booking.commissionValue,
  });

  try {
    const [payment] = await db
      .insert(payments)
      .values({
        bookingId: booking.id,
        amount: parsed.data.amount,
        method: parsed.data.method,
        commissionAmount,
        note: parsed.data.note ?? null,
        recordedBy: session.user.id,
      })
      .returning();

    if (booking.status === 'pending' || booking.status === 'confirmed') {
      await db
        .update(bookings)
        .set({ status: 'completed', updatedAt: new Date() })
        .where(eq(bookings.id, booking.id));

      await db.insert(bookingEvents).values({
        bookingId: booking.id,
        type: 'status_changed',
        actor: session.role,
        payload: { from: booking.status, to: 'completed', reason: 'payment' },
      });
    }

    await writeAudit({
      actorUserId: session.user.id,
      actorRole: session.role,
      actorLabel: session.user.username ?? null,
      action: 'payment.record',
      entity: 'payment',
      entityId: payment.id,
      diff: {
        booking: booking.externalId,
        amount: parsed.data.amount,
        method: parsed.data.method,
        commission: commissionAmount,
      },
    });

    return Response.json({ ok: true, payment }, { status: 201 });
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      (error as { code?: string }).code === '23505'
    ) {
      return Response.json(
        { error: 'Booking ini sudah dibayar.' },
        { status: 409 },
      );
    }
    return Response.json(
      { error: 'Pembayaran gagal disimpan.' },
      { status: 500 },
    );
  }
}
