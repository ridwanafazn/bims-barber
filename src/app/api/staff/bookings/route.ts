import { randomUUID } from 'node:crypto';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { customers } from '@/db/schema';
import { normalizePhone } from '@/lib/phone';
import { writeAudit } from '@/server/audit';
import { getStaffSession } from '@/server/auth/session';
import {
  BookingError,
  createBooking,
} from '@/server/booking/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().min(8).max(20),
  service: z.string().min(1).max(80),
  barber: z.string().min(1).max(80),
  startAt: z.string().datetime({ offset: true }),
  note: z.string().trim().max(500).optional(),
  idempotencyKey: z.string().uuid().optional(),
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
    return Response.json({ error: 'Data walk-in belum lengkap.' }, { status: 400 });
  }

  let phone: string;
  try {
    phone = normalizePhone(parsed.data.phone);
  } catch {
    return Response.json(
      { error: 'Nomor WhatsApp tidak valid.' },
      { status: 400 },
    );
  }

  try {
    const db = getDb();
    const [customer] = await db
      .insert(customers)
      .values({ waNumber: phone, displayName: parsed.data.name })
      .onConflictDoUpdate({
        target: customers.waNumber,
        set: {
          displayName: sql`coalesce(${customers.displayName}, ${parsed.data.name})`,
          updatedAt: new Date(),
        },
      })
      .returning({ id: customers.id });

    const booking = await createBooking({
      customerId: customer.id,
      serviceExternalId: parsed.data.service,
      barberExternalId: parsed.data.barber,
      startAt: parsed.data.startAt,
      note: parsed.data.note,
      idempotencyKey: parsed.data.idempotencyKey ?? randomUUID(),
      source: 'walkin',
    });

    await writeAudit({
      actorUserId: session.user.id,
      actorRole: session.role,
      actorLabel: session.user.username ?? null,
      action: 'booking.walkin_create',
      entity: 'booking',
      entityId: booking.externalId,
      diff: {
        service: parsed.data.service,
        barber: parsed.data.barber,
        startAt: parsed.data.startAt,
      },
    });

    return Response.json({ ok: true, booking }, { status: 201 });
  } catch (error) {
    if (error instanceof BookingError) {
      const status =
        error.code === 'SLOT_TAKEN'
          ? 409
          : error.code === 'BOOKING_FAILED'
            ? 500
            : 400;
      return Response.json(
        { error: error.message, code: error.code },
        { status },
      );
    }
    return Response.json(
      { error: 'Booking gagal disimpan. Coba lagi.' },
      { status: 500 },
    );
  }
}
