import { and, asc, eq, gte, inArray, lt } from 'drizzle-orm';
import { BarberStatusActions } from '@/components/barber-status-actions';
import { CalendarIcon } from '@/components/icons';
import { getDb } from '@/db/client';
import { barbers, bookings, customers, services } from '@/db/schema';
import {
  addDaysToDateKey,
  formatDateKeyId,
  getZonedParts,
  toDateKey,
  zonedDateTimeToUtc,
} from '@/lib/time';
import { requireStaff } from '@/server/auth/session';

export const dynamic = 'force-dynamic';

const STATUS_LABEL: Record<string, string> = {
  pending: 'Menunggu',
  confirmed: 'Terkonfirmasi',
  completed: 'Selesai',
  cancelled: 'Batal',
  no_show: 'Tidak hadir',
};

function clock(date: Date): string {
  const parts = getZonedParts(date);
  return `${String(parts.hour).padStart(2, '0')}:${String(
    parts.minute,
  ).padStart(2, '0')}`;
}

export default async function BarberPage() {
  const session = await requireStaff(['barber']);
  const db = getDb();

  if (!session.user.barberId) {
    return (
      <>
        <div className="app-page-head">
          <div>
            <p className="app-kicker">Barber</p>
            <h1>Jadwal</h1>
            <p>Akun ini belum terhubung ke barber.</p>
          </div>
        </div>
        <div className="app-empty">
          <CalendarIcon size={28} />
          <h3>Hubungi owner</h3>
          <p>
            Owner perlu memilih nama barber di menu Tim agar jadwal muncul di
            sini.
          </p>
        </div>
      </>
    );
  }

  const [barber] = await db
    .select()
    .from(barbers)
    .where(eq(barbers.id, session.user.barberId))
    .limit(1);

  const today = toDateKey(new Date());
  const start = zonedDateTimeToUtc(today, 0);
  const end = zonedDateTimeToUtc(addDaysToDateKey(today, 7), 0);

  const rows = await db
    .select({
      id: bookings.id,
      startAt: bookings.startAt,
      status: bookings.status,
      note: bookings.note,
      customerName: customers.displayName,
      customerProfile: customers.waProfileName,
      serviceName: services.name,
    })
    .from(bookings)
    .innerJoin(customers, eq(customers.id, bookings.customerId))
    .innerJoin(services, eq(services.id, bookings.serviceId))
    .where(
      and(
        eq(bookings.barberId, session.user.barberId),
        inArray(bookings.status, ['pending', 'confirmed']),
        gte(bookings.startAt, start),
        lt(bookings.startAt, end),
      ),
    )
    .orderBy(asc(bookings.startAt));

  const byDate = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = toDateKey(row.startAt);
    const list = byDate.get(key) ?? [];
    list.push(row);
    byDate.set(key, list);
  }

  const todayRows = byDate.get(today) ?? [];
  const nextRow = rows.find((row) => row.startAt.getTime() >= Date.now());
  const nextName = nextRow
    ? (nextRow.customerName ?? nextRow.customerProfile ?? 'Pelanggan')
    : null;
  const commission =
    barber?.commissionType && barber.commissionValue
      ? barber.commissionType === 'percent'
        ? `Komisi ${barber.commissionValue}% per layanan`
        : `Komisi Rp ${barber.commissionValue.toLocaleString('id-ID')} per layanan`
      : 'booking terjadwal';

  return (
    <>
      <div className="app-page-head">
        <div>
          <p className="app-kicker">Barber</p>
          <h1>{barber?.name ?? 'Jadwal'}</h1>
          <p>
            Jadwal 7 hari ke depan. Tandai selesai setelah potong; pembayaran
            dicatat kasir.
          </p>
        </div>
      </div>

      <section className="kpi-row kpi-row-3" aria-label="Ringkasan">
        <div className="kpi is-lead">
          <span>Berikutnya</span>
          <strong>{nextRow ? clock(nextRow.startAt) : '—'}</strong>
          <small>
            {nextRow
              ? `${nextName} · ${nextRow.serviceName}`
              : 'belum ada booking menunggu'}
          </small>
        </div>
        <div className="kpi">
          <span>Hari ini</span>
          <strong>{todayRows.length}</strong>
          <small>booking belum selesai</small>
        </div>
        <div className="kpi">
          <span>7 hari ke depan</span>
          <strong>{rows.length}</strong>
          <small>{commission}</small>
        </div>
      </section>

      {byDate.size === 0 ? (
        <div className="app-empty">
          <CalendarIcon size={28} />
          <h3>Belum ada jadwal</h3>
          <p>Booking yang masuk akan muncul di sini.</p>
        </div>
      ) : (
        <div className="agenda">
          {[...byDate.entries()].map(([date, items]) => (
            <section className="agenda-day" key={date}>
              <h2>
                {date === today ? 'Hari ini · ' : ''}
                {formatDateKeyId(date)}
              </h2>
              <div className="booking-list">
                {items.map((row) => (
                  <article
                    className={`booking-row is-${row.status}`}
                    key={row.id}
                  >
                    <div className="booking-row-time">
                      <strong>{clock(row.startAt)}</strong>
                    </div>
                    <div className="booking-row-main">
                      <strong>
                        {row.customerName ?? row.customerProfile ?? 'Pelanggan'}
                      </strong>
                      <p className="booking-row-line">{row.serviceName}</p>
                      {row.note ? (
                        <p className="booking-row-note">Catatan: {row.note}</p>
                      ) : null}
                    </div>
                    <div className="booking-row-side">
                      <span className={`status-pill is-${row.status}`}>
                        {STATUS_LABEL[row.status] ?? row.status}
                      </span>
                      <BarberStatusActions
                        bookingId={row.id}
                        startAt={row.startAt.toISOString()}
                      />
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
