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

function dateTimeLabel(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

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
  const upcoming = rows.filter(
    (row) =>
      row.startAt.getTime() >= now &&
      (row.status === 'pending' || row.status === 'confirmed'),
  );
  const past = rows.filter((row) => !upcoming.includes(row));

  return (
    <>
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
          <div>
            <h2>Booking aktif</h2>
          </div>
          <span className="app-chip">{upcoming.length}</span>
        </div>

        {upcoming.length === 0 ? (
          <div className="app-empty">
            <CalendarIcon size={28} />
            <h3>Belum ada booking aktif.</h3>
            <p>Pilih slot di halaman booking, atau hubungi admin BIMS.</p>
          </div>
        ) : (
          <div className="booking-list">
            {upcoming.map((row) => (
              <article className="booking-row booking-row-account" key={row.id}>
                <div className="booking-row-time">
                  <strong>{row.externalId ?? '—'}</strong>
                </div>
                <div className="booking-row-main">
                  <div>
                    <strong>{row.serviceName}</strong>
                    <span>Barber: {row.barberName}</span>
                  </div>
                  <p>{dateTimeLabel(row.startAt)}</p>
                </div>
                <div className="booking-row-side">
                  <span className={`status-pill is-${row.status}`}>
                    {STATUS_LABEL[row.status] ?? row.status}
                  </span>
                  <Link
                    className="admin-top-link"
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
          <div>
            <h2>Booking lalu</h2>
          </div>
          <span className="app-chip">{past.length}</span>
        </div>

        {past.length === 0 ? (
          <p className="app-note">Belum ada riwayat booking.</p>
        ) : (
          <div className="booking-list">
            {past.map((row) => (
              <article className="booking-row booking-row-account" key={row.id}>
                <div className="booking-row-time">
                  <strong>{row.externalId ?? '—'}</strong>
                </div>
                <div className="booking-row-main">
                  <div>
                    <strong>{row.serviceName}</strong>
                    <span>Barber: {row.barberName}</span>
                  </div>
                  <p>{dateTimeLabel(row.startAt)}</p>
                </div>
                <div className="booking-row-side">
                  <span className={`status-pill is-${row.status}`}>
                    {STATUS_LABEL[row.status] ?? row.status}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
