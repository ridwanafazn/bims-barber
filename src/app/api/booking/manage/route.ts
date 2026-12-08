import { normalizePhone } from '@/lib/phone';
import { findBookingByCode } from '@/server/booking/service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const code = url.searchParams.get('code')?.trim().toUpperCase();
  const phoneInput = url.searchParams.get('phone')?.trim();

  if (!code || !phoneInput) {
    return Response.json(
      { error: 'Kode booking dan nomor WhatsApp wajib diisi.' },
      { status: 400 },
    );
  }

  let phone: string;
  try {
    phone = normalizePhone(phoneInput);
  } catch {
    return Response.json({ error: 'Nomor tidak valid.' }, { status: 400 });
  }

  const booking = await findBookingByCode(code);
  if (!booking || booking.customerPhone !== phone) {
    return Response.json(
      { error: 'Booking tidak ditemukan. Periksa kode dan nomor.' },
      { status: 404 },
    );
  }

  return Response.json({
    booking: {
      externalId: booking.externalId,
      status: booking.status,
      startAt: booking.startAt,
      serviceName: booking.serviceName,
      serviceExternalId: booking.serviceExternalId,
      barberName: booking.barberName,
      barberExternalId: booking.barberExternalId,
      customerName: booking.customerName,
      note: booking.note,
    },
  });
}
