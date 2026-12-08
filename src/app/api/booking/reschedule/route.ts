import { after } from 'next/server';
import { z } from 'zod';
import { canCustomerChange, type BookingStatus } from '@/lib/booking-status';
import { normalizePhone } from '@/lib/phone';
import { sendBookingRecap } from '@/server/booking/recap';
import {
  BookingError,
  findBookingByCode,
  rescheduleBooking,
} from '@/server/booking/service';

export const runtime = 'nodejs';

const schema = z.object({
  code: z.string().trim().min(4).max(40),
  phone: z.string().trim().min(8).max(20),
  startAt: z.string().datetime({ offset: true }),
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
    return Response.json({ error: 'Data tidak valid.' }, { status: 400 });
  }

  let phone: string;
  try {
    phone = normalizePhone(parsed.data.phone);
  } catch {
    return Response.json({ error: 'Nomor tidak valid.' }, { status: 400 });
  }

  const code = parsed.data.code.toUpperCase();
  const booking = await findBookingByCode(code);

  if (!booking || booking.customerPhone !== phone) {
    return Response.json(
      { error: 'Booking tidak ditemukan. Periksa kode dan nomor.' },
      { status: 404 },
    );
  }

  // Aturan sama dengan batal: paling lambat 1 jam sebelum jadwal lama.
  const allowed = canCustomerChange({
    status: booking.status as BookingStatus,
    startAt: booking.startAt,
    now: new Date(),
  });
  if (!allowed.ok) {
    return Response.json({ error: allowed.reason }, { status: 400 });
  }

  try {
    const result = await rescheduleBooking(code, parsed.data.startAt);
    after(() => sendBookingRecap('rescheduled', code));
    return Response.json({ ok: true, booking: result });
  } catch (error) {
    if (error instanceof BookingError) {
      const status = error.code === 'SLOT_TAKEN' ? 409 : 400;
      return Response.json(
        { error: error.message, code: error.code },
        { status },
      );
    }
    return Response.json(
      { error: 'Ganti jadwal gagal. Coba lagi.' },
      { status: 500 },
    );
  }
}
