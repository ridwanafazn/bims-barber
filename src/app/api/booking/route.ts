import { randomUUID } from 'node:crypto';
import { after } from 'next/server';
import { sql } from 'drizzle-orm';
import { z } from 'zod';
import { getDb } from '@/db/client';
import { customers } from '@/db/schema';
import { normalizePhone } from '@/lib/phone';
import {
  BookingError,
  createBooking,
  countActiveBookings,
  MAX_ACTIVE_BOOKINGS,
} from '@/server/booking/service';
import { sendBookingRecap } from '@/server/booking/recap';

export const runtime = 'nodejs';

const schema = z.object({
  service: z.string().min(1).max(80),
  barber: z.string().min(1).max(80),
  startAt: z.string().datetime({ offset: true }),
  name: z.string().trim().min(2).max(80),
  phone: z.string().min(8).max(20),
  note: z.string().trim().max(500).optional(),
  idempotencyKey: z.string().uuid().optional(),
});

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Body harus JSON.' }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: 'Data booking belum lengkap atau tidak valid.' },
      { status: 400 },
    );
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
      .values({
        waNumber: phone,
        displayName: parsed.data.name,
      })
      .onConflictDoUpdate({
        target: customers.waNumber,
        set: {
          displayName: sql`coalesce(${customers.displayName}, ${parsed.data.name})`,
          updatedAt: new Date(),
        },
      })
      .returning({ id: customers.id });

    if ((await countActiveBookings(customer.id)) >= MAX_ACTIVE_BOOKINGS) {
      return Response.json(
        {
          error: `Maksimal ${MAX_ACTIVE_BOOKINGS} booking aktif per nomor. Batalkan salah satu atau hubungi kasir.`,
          code: 'TOO_MANY_ACTIVE',
        },
        { status: 429 },
      );
    }

    const booking = await createBooking({
      customerId: customer.id,
      serviceExternalId: parsed.data.service,
      barberExternalId: parsed.data.barber,
      startAt: parsed.data.startAt,
      note: parsed.data.note,
      idempotencyKey: parsed.data.idempotencyKey ?? randomUUID(),
      source: 'web',
    });

    after(() => sendBookingRecap('created', booking.externalId));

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
