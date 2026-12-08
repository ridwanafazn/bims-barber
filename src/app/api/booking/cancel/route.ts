import { after } from 'next/server';
import { z } from 'zod';
import { canCustomerChange, type BookingStatus } from '@/lib/booking-status';
import { normalizePhone } from '@/lib/phone';
import {
  cancelBooking,
  findBookingByCode,
} from '@/server/booking/service';
import { sendBookingRecap } from '@/server/booking/recap';

export const runtime = 'nodejs';

const schema = z.object({
  code: z.string().trim().min(4).max(40),
  phone: z.string().trim().min(8).max(20),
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

  const allowed = canCustomerChange({
    status: booking.status as BookingStatus,
    startAt: booking.startAt,
    now: new Date(),
  });
  if (!allowed.ok) {
    return Response.json({ error: allowed.reason }, { status: 400 });
  }

  await cancelBooking(code);
  after(() => sendBookingRecap('cancelled', code));

  return Response.json({ ok: true });
}
