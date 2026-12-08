import Link from 'next/link';
import { desc, eq } from 'drizzle-orm';
import { ArrowUpRight, CalendarIcon } from '@/components/icons';
import { getDb } from '@/db/client';
import { barbers, bookings, services } from '@/db/schema';
import { requireCustomer } from '@/server/auth/session';

export const dynamic = 'force-dynamic';

const STATUS_LABEL: Record<string, string> = {
  pending: 'Menunggu konfirmasi',
  confirmed: 'Terkonfirmasi',
  completed: 'Selesai',
  cancelled: 'Dibatalkan',
  no_show: 'Tidak hadir',
};

function part(date: Date, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    ...options,
  }).format(date);
}

const dayLabel = (d: Date) => part(d, { day: 'numeric' });
const monthLabel = (d: Date) => part(d, { month: 'short' });
const weekdayLabel = (d: Date) => part(d, { weekday: 'long' });
const timeLabel = (d: Date) =>
  part(d, { hour: '2-digit', minute: '2-digit', hour12: false }).replace(
    ':',
    '.',
  );
const shortDateLabel = (d: Date) =>
  part(d, { day: 'numeric', month: 'short', year: 'numeric' });

export default async function AccountPage() {
  const session = await requireCustomer();
  const customer = session.customer;
  const db = getDb();

  const rows = await db
    .select({
      id: bookings.id,
      externalId: bookings.externalId,
      startAt: bookings.startAt,
      status: bookings.status,
      note: bookings.note,
      serviceName: services.name,
      barberName: barbers.name,
    })
    .from(bookings)
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .innerJoin(barbers, eq(barbers.id, bookings.barberId))
    .where(eq(bookings.customerId, customer.id))
    .orderBy(desc(bookings.startAt))
    .limit(50);

  const now = Date.now();
  const upcoming = rows
    .filter(
      (row) =>
        row.startAt.getTime() >= now &&
        (row.status === 'pending' || row.status === 'confirmed'),
    )
    .sort((a, b) => a.startAt.getTime() - b.startAt.getTime());
  const past = rows.filter((row) => !upcoming.includes(row));
  const completed = rows.filter((row) => row.status === 'completed').length;

  return (
    <>
      <dl className="acc-summary" aria-label="Ringkasan booking">
        <div>
          <dt>Aktif</dt>
          <dd>{upcoming.length}</dd>
        </div>
        <div>
          <dt>Selesai</dt>
          <dd>{completed}</dd>
        </div>
        <div>
          <dt>Total</dt>
          <dd>{rows.length}</dd>
        </div>
      </dl>

      <div className="account-actions">
        <Link className="btn btn-primary" href="/booking">
          Booking baru
          <ArrowUpRight size={16} />
        </Link>
        <Link className="btn btn-ghost" href="/booking/manage">
          Kelola dengan kode
        </Link>
      </div>

      <section className="account-section">
        <div className="account-section-head">
          <h2>Booking aktif</h2>
          <span className="app-chip">{upcoming.length}</span>
        </div>

        {upcoming.length === 0 ? (
          <div className="acc-empty">
            <CalendarIcon size={22} />
            <p>
              <strong>Belum ada booking aktif.</strong> Pilih slot di halaman
              booking.
            </p>
          </div>
        ) : (
          <div className="acc-tickets">
            {upcoming.map((row) => (
              <article className="acc-ticket" key={row.id}>
                <div className="acc-ticket-stub">
                  <span className="acc-ticket-day">
                    {dayLabel(row.startAt)}
                  </span>
                  <span className="acc-ticket-month">
                    {monthLabel(row.startAt)}
                  </span>
                  <span className="acc-ticket-time">
                    {timeLabel(row.startAt)}
                  </span>
                </div>
                <div className="acc-ticket-body">
                  <strong>{row.serviceName}</strong>
                  <span>
                    {weekdayLabel(row.startAt)} · Barber {row.barberName}
                  </span>
                  <code>{row.externalId ?? '—'}</code>
                </div>
                <div className="acc-ticket-side">
                  <span className={`status-pill is-${row.status}`}>
                    {STATUS_LABEL[row.status] ?? row.status}
                  </span>
                  <Link
                    className="btn btn-ghost btn-sm"
                    href={`/booking/manage?code=${encodeURIComponent(
                      row.externalId ?? '',
                    )}`}
                  >
                    Kelola
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="account-section">
        <div className="account-section-head">
          <h2>Riwayat</h2>
          <span className="app-chip">{past.length}</span>
        </div>

        {past.length === 0 ? (
          <p className="app-note">Belum ada riwayat booking.</p>
        ) : (
          <ul className="acc-history">
            {past.map((row) => (
              <li key={row.id}>
                <time dateTime={row.startAt.toISOString()}>
                  {shortDateLabel(row.startAt)}
                  <span>{timeLabel(row.startAt)}</span>
                </time>
                <div>
                  <strong>{row.serviceName}</strong>
                  <span>Barber {row.barberName}</span>
                </div>
                <span className={`status-pill is-${row.status}`}>
                  {STATUS_LABEL[row.status] ?? row.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
