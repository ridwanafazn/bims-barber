import { and, asc, eq, gte, lt } from 'drizzle-orm';
import { getDb } from '@/db/client';
import {
  barbers,
  bookings,
  customers,
  services,
} from '@/db/schema';
import { toCsv } from '@/lib/csv';
import {
  addDaysToDateKey,
  getZonedParts,
  isValidDateKey,
  toDateKey,
  zonedDateTimeToUtc,
} from '@/lib/time';
import { getStaffSession } from '@/server/auth/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function clock(date: Date): string {
  const parts = getZonedParts(date);
  return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(
    2,
    '0',
  )}`;
}

export async function GET(request: Request): Promise<Response> {
  const session = await getStaffSession();
  if (!session) {
    return Response.json({ error: 'Silakan masuk.' }, { status: 401 });
  }
  if (session.role !== 'cashier' && session.role !== 'owner') {
    return Response.json({ error: 'Tidak punya akses.' }, { status: 403 });
  }

  const url = new URL(request.url);
  const today = toDateKey(new Date());
  const from = url.searchParams.get('from') ?? today;
  const to = url.searchParams.get('to') ?? from;

  if (!isValidDateKey(from) || !isValidDateKey(to) || from > to) {
    return Response.json({ error: 'Rentang tanggal tidak valid.' }, { status: 400 });
  }

  const start = zonedDateTimeToUtc(from, 0);
  const end = zonedDateTimeToUtc(addDaysToDateKey(to, 1), 0);

  const db = getDb();
  const rows = await db
    .select({
      code: bookings.externalId,
      startAt: bookings.startAt,
      status: bookings.status,
      source: bookings.source,
      price: bookings.priceSnapshot,
      note: bookings.note,
      customerName: customers.displayName,
      customerProfile: customers.waProfileName,
      customerPhone: customers.waNumber,
      serviceName: services.name,
      barberName: barbers.name,
    })
    .from(bookings)
    .innerJoin(customers, eq(customers.id, bookings.customerId))
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .innerJoin(barbers, eq(barbers.id, bookings.barberId))
    .where(and(gte(bookings.startAt, start), lt(bookings.startAt, end)))
    .orderBy(asc(bookings.startAt));

  const csv = toCsv(
    [
      'kode',
      'tanggal',
      'jam',
      'nama',
      'telepon',
      'layanan',
      'barber',
      'status',
      'sumber',
      'harga',
      'catatan',
    ],
    rows.map((row) => [
      row.code,
      toDateKey(row.startAt),
      clock(row.startAt),
      row.customerName ?? row.customerProfile ?? '',
      row.customerPhone,
      row.serviceName,
      row.barberName,
      row.status,
      row.source,
      row.price,
      row.note ?? '',
    ]),
  );

  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="bims-bookings-${from}-${to}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
