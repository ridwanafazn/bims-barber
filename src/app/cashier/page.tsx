import Link from 'next/link';
import { and, asc, eq, gte, ilike, lt, or } from 'drizzle-orm';
import { InboxIcon } from '@/components/icons';
import { DateNav } from '@/components/date-nav';
import { rupiah } from '@/lib/pricing';
import { BookingStatusActions } from '@/components/booking-status-actions';
import { PaymentForm } from '@/components/payment-form';
import { getDb } from '@/db/client';
import { barbers, bookings, customers, payments, services } from '@/db/schema';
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
  return `${String(parts.hour).padStart(2, '0')}:${String(
    parts.minute,
  ).padStart(2, '0')}`;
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
  const today = dateParam && isValidDateKey(dateParam) ? dateParam : realToday;
  const isToday = today === realToday;
  const start = zonedDateTimeToUtc(today, 0);
  const end = zonedDateTimeToUtc(addDaysToDateKey(today, 1), 0);
  const pattern = `%${query}%`;

  const filters = [gte(bookings.startAt, start), lt(bookings.startAt, end)];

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

  const active = rows.filter(
    (row) => row.status !== 'cancelled' && row.status !== 'no_show',
  );
  const counts = {
    waiting: rows.filter(
      (row) => row.status === 'pending' || row.status === 'confirmed',
    ).length,
    completed: rows.filter((row) => row.status === 'completed').length,
    no_show: rows.filter((row) => row.status === 'no_show').length,
  };
  const waiting = rows.filter(
    (row) => row.status === 'pending' || row.status === 'confirmed',
  );
  const nextRow =
    waiting.find((row) => row.startAt.getTime() >= Date.now() - 30 * 60000) ??
    waiting[0] ??
    null;
  const cashIn = rows.reduce(
    (sum, row) =>
      row.paymentMethod === 'cash' ? sum + (row.paymentAmount ?? 0) : sum,
    0,
  );
  const qrisIn = rows.reduce(
    (sum, row) =>
      row.paymentMethod === 'qris' ? sum + (row.paymentAmount ?? 0) : sum,
    0,
  );
  const paidCount = rows.filter((row) => row.paymentAmount).length;
  const unpaidRows = rows.filter(
    (row) => row.status === 'completed' && !row.paymentAmount,
  );
  const income = rows.reduce((sum, row) => sum + (row.paymentAmount ?? 0), 0);
  const unpaid = rows.filter(
    (row) => row.status === 'completed' && !row.paymentAmount,
  ).length;

  return (
    <>
      <div className="app-page-head">
        <div>
          <p className="app-kicker">Kasir</p>
          <h1>{isToday ? 'Hari ini' : formatDateKeyId(today)}</h1>
          <p>
            {isToday
              ? formatDateKeyId(today)
              : 'Melihat booking tanggal lain. Kembali ke hari ini lewat tombol hijau.'}
          </p>
        </div>
        <div className="app-head-actions">
          <Link className="btn btn-primary" href="/cashier/new">
            + Tambah walk-in
          </Link>
          <Link className="btn btn-ghost" href="/cashier/reports">
            Rekap & tutup kas
          </Link>
        </div>
      </div>

      <DateNav
        basePath="/cashier"
        date={today}
        today={realToday}
        params={{ q: query || undefined }}
      />

      <div className="kpi-row" aria-label="Ringkasan">
        <div className="kpi is-lead">
          <span>Menunggu dilayani</span>
          <strong>{counts.waiting}</strong>
          <small>dari {active.length} booking aktif</small>
        </div>
        <div className="kpi">
          <span>Selesai</span>
          <strong>{counts.completed}</strong>
          <small>
            {unpaid > 0 ? `${unpaid} belum dibayar` : 'semua sudah dibayar'}
          </small>
        </div>
        <div className="kpi">
          <span>Tidak hadir</span>
          <strong>{counts.no_show}</strong>
          <small>pelanggan tidak datang</small>
        </div>
        <div className="kpi">
          <span>Pemasukan</span>
          <strong>{rupiah(income)}</strong>
          <small>tercatat tanggal ini</small>
        </div>
      </div>

      <div className="cashier-layout">
        <section className="app-panel">
          <div className="app-panel-head">
            <div>
              <div>
                <h2>Antrean {isToday ? 'hari ini' : 'tanggal ini'}</h2>
                <p>{rows.length} booking, urut dari jam paling awal.</p>
              </div>
            </div>
            <form
              className="search-form search-inline"
              action="/cashier"
              method="get"
            >
              {isToday ? null : (
                <input type="hidden" name="date" value={today} />
              )}
              <input
                name="q"
                defaultValue={query}
                placeholder="Cari nama, nomor HP, atau kode"
                aria-label="Cari booking pada tanggal ini"
              />
              <button className="btn btn-ghost btn-sm" type="submit">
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
          </div>

          {rows.length === 0 ? (
            <div className="app-empty">
              <InboxIcon size={28} />
              <h3>{query ? 'Tidak ada yang cocok' : 'Belum ada booking'}</h3>
              <p>
                {query
                  ? 'Coba kata kunci lain, atau tekan Reset.'
                  : isToday
                    ? 'Booking dari web atau walk-in akan muncul di sini.'
                    : 'Tidak ada booking di tanggal ini.'}
              </p>
              {!query && isToday ? (
                <Link className="btn btn-primary btn-sm" href="/cashier/new">
                  + Tambah walk-in
                </Link>
              ) : null}
            </div>
          ) : (
            <div className="booking-list">
              {rows.map((row) => {
                const name =
                  row.customerName ?? row.customerProfile ?? 'Pelanggan';
                return (
                  <article
                    className={`booking-row is-${row.status}`}
                    key={row.id}
                  >
                    <div className="booking-row-time">
                      <strong>{clock(row.startAt)}</strong>
                      <span>{SOURCE_LABEL[row.source] ?? row.source}</span>
                    </div>
                    <div className="booking-row-main">
                      <Link
                        className="customer-link"
                        href={`/cashier/customers/${row.customerId}`}
                      >
                        {name}
                      </Link>
                      <p className="booking-row-line">
                        {row.serviceName} · bersama {row.barberName}
                      </p>
                      <p className="booking-row-meta">
                        <a href={`tel:+${row.customerPhone}`}>
                          {row.customerPhone}
                        </a>
                        {row.externalId ? <code>{row.externalId}</code> : null}
                      </p>
                      {row.note ? (
                        <p className="booking-row-note">Catatan: {row.note}</p>
                      ) : null}
                    </div>
                    <div className="booking-row-side">
                      <BookingStatusActions
                        bookingId={row.id}
                        initialStatus={row.status}
                        startAt={row.startAt.toISOString()}
                      />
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
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <aside className="cashier-rail" aria-label="Ringkasan samping">
          <section className="next-card">
            <p className="next-label">
              {isToday ? 'Giliran berikutnya' : 'Booking pertama'}
            </p>
            {nextRow ? (
              <>
                <strong className="next-time">{clock(nextRow.startAt)}</strong>
                <p className="next-name">
                  {nextRow.customerName ??
                    nextRow.customerProfile ??
                    'Pelanggan'}
                </p>
                <p className="next-meta">
                  {nextRow.serviceName} · bersama {nextRow.barberName}
                </p>
                <div className="next-actions">
                  <a
                    className="btn btn-primary btn-sm"
                    href={`tel:+${nextRow.customerPhone}`}
                  >
                    Telepon
                  </a>
                  <span className={`status-pill is-${nextRow.status}`}>
                    {nextRow.status === 'pending'
                      ? 'Menunggu'
                      : 'Terkonfirmasi'}
                  </span>
                </div>
              </>
            ) : (
              <p className="next-empty">Tidak ada antrean yang menunggu.</p>
            )}
          </section>

          <section className="rail-card">
            <h2>Kas tanggal ini</h2>
            <dl className="rail-list">
              <div>
                <dt>Cash</dt>
                <dd>{rupiah(cashIn)}</dd>
              </div>
              <div>
                <dt>QRIS</dt>
                <dd>{rupiah(qrisIn)}</dd>
              </div>
              <div>
                <dt>Transaksi</dt>
                <dd>{paidCount}</dd>
              </div>
            </dl>
            {unpaidRows.length > 0 ? (
              <div className="rail-warn">
                <strong>Belum dibayar</strong>
                <ul>
                  {unpaidRows.slice(0, 4).map((row) => (
                    <li key={row.id}>
                      {clock(row.startAt)} ·{' '}
                      {row.customerName ?? row.customerProfile ?? 'Pelanggan'}
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="rail-ok">Semua booking selesai sudah dibayar.</p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
