import Link from 'next/link';
import {
  and,
  asc,
  eq,
  gte,
  ilike,
  lt,
  or,
} from 'drizzle-orm';
import { ArrowUpRight, CalendarIcon, InboxIcon } from '@/components/icons';
import { BookingStatusActions } from '@/components/booking-status-actions';
import { PaymentForm } from '@/components/payment-form';
import { getDb } from '@/db/client';
import {
  barbers,
  bookings,
  customers,
  payments,
  services,
} from '@/db/schema';
import {
  addDaysToDateKey,
  formatDateKeyId,
  getZonedParts,
  isValidDateKey,
  toDateKey,
  zonedDateTimeToUtc,
} from '@/lib/time';
import { requireStaff } from '@/server/auth/session';

export const dynamic = 'force-dynamic';

const SOURCE_LABEL: Record<string, string> = {
  web: 'Web',
  whatsapp: 'WhatsApp',
  walkin: 'Walk-in',
  admin: 'Kasir',
};

function clock(date: Date): string {
  const parts = getZonedParts(date);
  return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(
    2,
    '0',
  )}`;
}

export default async function CashierPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; date?: string }>;
}) {
  await requireStaff(['cashier', 'owner']);
  const { q, date: dateParam } = await searchParams;
  const query = q?.trim() ?? '';
  const db = getDb();

  const realToday = toDateKey(new Date());
  const today =
    dateParam && isValidDateKey(dateParam) ? dateParam : realToday;
  const isToday = today === realToday;
  const prevDay = addDaysToDateKey(today, -1);
  const nextDay = addDaysToDateKey(today, 1);
  const start = zonedDateTimeToUtc(today, 0);
  const end = zonedDateTimeToUtc(addDaysToDateKey(today, 1), 0);
  const pattern = `%${query}%`;

  const filters = [
    gte(bookings.startAt, start),
    lt(bookings.startAt, end),
  ];

  if (query) {
    const search = or(
      ilike(bookings.externalId, pattern),
      ilike(customers.waNumber, pattern),
      ilike(customers.displayName, pattern),
      ilike(customers.waProfileName, pattern),
    );
    if (search) filters.push(search);
  }

  const rows = await db
    .select({
      id: bookings.id,
      externalId: bookings.externalId,
      startAt: bookings.startAt,
      status: bookings.status,
      source: bookings.source,
      note: bookings.note,
      priceSnapshot: bookings.priceSnapshot,
      customerName: customers.displayName,
      customerProfile: customers.waProfileName,
      customerPhone: customers.waNumber,
      customerId: customers.id,
      serviceName: services.name,
      barberName: barbers.name,
      paymentAmount: payments.amount,
      paymentMethod: payments.method,
    })
    .from(bookings)
    .innerJoin(customers, eq(customers.id, bookings.customerId))
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .innerJoin(barbers, eq(barbers.id, bookings.barberId))
    .leftJoin(payments, eq(payments.bookingId, bookings.id))
    .where(and(...filters))
    .orderBy(asc(bookings.startAt))
    .limit(100);

  const counts = {
    pending: rows.filter((row) => row.status === 'pending').length,
    confirmed: rows.filter((row) => row.status === 'confirmed').length,
    completed: rows.filter((row) => row.status === 'completed').length,
    no_show: rows.filter((row) => row.status === 'no_show').length,
  };

  return (
    <>
      <div className="app-page-head">
        <div>
          <h1>{isToday ? 'Hari ini.' : `${formatDateKeyId(today)}.`}</h1>
          <p>
            {rows.length} booking untuk {formatDateKeyId(today)}. Konfirmasi,
            selesaikan, atau tandai tidak hadir.
          </p>
        </div>
        <div className="app-head-actions">
          <Link className="btn btn-primary btn-sm" href="/cashier/new">
            Tambah walk-in
          </Link>
          <a
            className="btn btn-ghost btn-sm"
            href={`/api/staff/export/bookings?from=${today}&to=${today}`}
          >
            Export {isToday ? 'hari ini' : 'tanggal ini'}
          </a>
          <Link className="btn btn-ghost btn-sm" href="/cashier/reports">
            Rekap
          </Link>
        </div>
      </div>

      <nav className="date-nav" aria-label="Pilih tanggal">
        <Link
          className="btn btn-ghost btn-sm"
          href={`/cashier?date=${prevDay}`}
        >
          ← Sebelumnya
        </Link>
        <form action="/cashier" method="get" className="date-nav-form">
          <input
            type="date"
            name="date"
            defaultValue={today}
            aria-label="Tanggal"
          />
          <button className="btn btn-primary btn-sm" type="submit">
            Lihat
          </button>
        </form>
        <Link
          className="btn btn-ghost btn-sm"
          href={`/cashier?date=${nextDay}`}
        >
          Berikutnya →
        </Link>
        {!isToday ? (
          <Link className="btn btn-ghost btn-sm" href="/cashier">
            Hari ini
          </Link>
        ) : null}
      </nav>

      <div className="cashier-stats" aria-label="Ringkasan hari ini">
        <span>
          <strong>{counts.pending}</strong> pending
        </span>
        <span>
          <strong>{counts.confirmed}</strong> terkonfirmasi
        </span>
        <span>
          <strong>{counts.completed}</strong> selesai
        </span>
        <span>
          <strong>{counts.no_show}</strong> tidak hadir
        </span>
      </div>

      <section className="app-panel">
        <div className="app-panel-head">
          <div>
            <span className="app-panel-icon">
              <CalendarIcon size={19} />
            </span>
            <div>
              <h2>Cari & lihat</h2>
              <p>Kode booking, nomor HP, atau nama pelanggan.</p>
            </div>
          </div>
        </div>

        <form className="search-form" action="/cashier" method="get">
          {isToday ? null : <input type="hidden" name="date" value={today} />}
          <input
            name="q"
            defaultValue={query}
            placeholder="BK... / 08... / nama"
            aria-label="Cari booking pada tanggal ini"
          />
          <button className="btn btn-primary btn-sm" type="submit">
            Cari
          </button>
          {query ? (
            <Link
              className="btn btn-ghost btn-sm"
              href={isToday ? '/cashier' : `/cashier?date=${today}`}
            >
              Reset
            </Link>
          ) : null}
        </form>

        {rows.length === 0 ? (
          <div className="app-empty">
            <InboxIcon size={28} />
            <h3>Tidak ada booking.</h3>
            <p>
              {query
                ? 'Coba kata kunci lain.'
                : isToday
                  ? 'Hari ini belum ada booking yang masuk.'
                  : 'Tidak ada booking di tanggal ini.'}
            </p>
          </div>
        ) : (
          <div className="booking-list">
            {rows.map((row) => (
              <article className="booking-row" key={row.id}>
                <div className="booking-row-time">
                  <strong>{clock(row.startAt)}</strong>
                  <span>{SOURCE_LABEL[row.source] ?? row.source}</span>
                </div>
                <div className="booking-row-main">
                  <div>
                    <Link
                      className="customer-link"
                      href={`/cashier/customers/${row.customerId}`}
                    >
                      {row.customerName ?? row.customerProfile ?? 'Pelanggan'}
                    </Link>
                    <span>{row.customerPhone}</span>
                  </div>
                  <div>
                    <span>{row.serviceName}</span>
                    <span>Barber: {row.barberName}</span>
                  </div>
                  {row.note ? <p>{row.note}</p> : null}
                </div>
                <div className="booking-row-side">
                  <code>{row.externalId ?? '—'}</code>
                  <PaymentForm
                    bookingId={row.id}
                    defaultAmount={row.priceSnapshot}
                    payment={
                      row.paymentAmount
                        ? {
                            amount: row.paymentAmount,
                            method: row.paymentMethod ?? 'cash',
                          }
                        : null
                    }
                    status={row.status}
                  />
                  <BookingStatusActions
                    bookingId={row.id}
                    initialStatus={row.status}
                    startAt={row.startAt.toISOString()}
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

    </>
  );
}
