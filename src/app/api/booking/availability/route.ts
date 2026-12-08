import { BookingError, getSlots } from '@/server/booking/service';
import { isValidDateKey } from '@/lib/time';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const service = url.searchParams.get('service');
  const barber = url.searchParams.get('barber');
  const date = url.searchParams.get('date');

  if (!service || !barber || !date || !isValidDateKey(date)) {
    return Response.json(
      { error: 'Parameter service, barber, dan date wajib valid.' },
      { status: 400 },
    );
  }

  try {
    const slots = await getSlots({
      serviceExternalId: service,
      barberExternalId: barber,
      dateFrom: date,
      dateTo: date,
      includeUnavailable: true,
    });

    return Response.json({
      slots: slots.map((slot) => ({
        startAt: slot.startAt,
        label: slot.label,
        localDate: slot.localDate,
        available: slot.available,
        reason: slot.reason ?? null,
      })),
    });
  } catch (error) {
    if (error instanceof BookingError) {
      return Response.json({ error: error.message }, { status: 400 });
    }
    return Response.json(
      { error: 'Gagal memuat ketersediaan.' },
      { status: 500 },
    );
  }
}
