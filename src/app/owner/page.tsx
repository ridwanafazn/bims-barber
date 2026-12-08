import Link from 'next/link';
import { and, asc, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { ArrowUpRight, InboxIcon } from '@/components/icons';
import { getDb } from '@/db/client';
import {
  adminUsers,
  barbers,
  bookings,
  customers,
  payments,
  services,
} from '@/db/schema';
import { rupiah } from '@/lib/pricing';
import {
  addDaysToDateKey,
  getZonedParts,
  toDateKey,
  zonedDateTimeToUtc,
} from '@/lib/time';
import { requireStaff } from '@/server/auth/session';

export const dynamic = 'force-dynamic';

function clock(date: Date): string {
  const parts = getZonedParts(date);
  return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
}

export default async function OwnerHomePage() {
  await requireStaff(['owner']);
  const db = getDb();
  const today = toDateKey(new Date());
  const start = zonedDateTimeToUtc(today, 0);
  const end = zonedDateTimeToUtc(addDaysToDateKey(today, 1), 0);
  const weekEnd = zonedDateTimeToUtc(addDaysToDateKey(today, 7), 0);

  const [
    todayBookings,
    weekBookings,
    activeStaff,
    activeServices,
    activeBarbers,
    incomeToday,
    upcoming,
  ] = await Promise.all([
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(bookings)
      .where(and(gte(bookings.startAt, start), lt(bookings.startAt, end))),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(bookings)
      .where(and(gte(bookings.startAt, start), lt(bookings.startAt, weekEnd))),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(adminUsers)
      .where(eq(adminUsers.active, true)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(services)
      .where(eq(services.active, true)),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(barbers)
      .where(eq(barbers.active, true)),
    db
      .select({
        total: sql<number>`coalesce(sum(${payments.amount}), 0)::int`,
      })
      .from(payments)
      .where(
        and(
          eq(payments.status, 'paid'),
          gte(payments.paidAt, start),
          lt(payments.paidAt, end),
        ),
      ),
    db
      .select({
        id: bookings.id,
        startAt: bookings.startAt,
        status: bookings.status,
        customerName: customers.displayName,
        serviceName: services.name,
        barberName: barbers.name,
      })
      .from(bookings)
      .innerJoin(customers, eq(customers.id, bookings.customerId))
      .innerJoin(services, eq(services.id, bookings.serviceId))
      .innerJoin(barbers, eq(barbers.id, bookings.barberId))
      .where(
        and(
          gte(bookings.startAt, start),
          lt(bookings.startAt, end),
          inArray(bookings.status, ['pending', 'confirmed']),
        ),
      )
      .orderBy(asc(bookings.startAt))
      .limit(5),
  ]);

  const stats = [
    {
      label: 'Booking hari ini',
      value: String(todayBookings[0]?.count ?? 0),
      hint:
        upcoming.length > 0
          ? `${upcoming.length} masih menunggu`
          : 'tidak ada antrean tersisa',
      lead: true,
    },
    {
      label: 'Pemasukan hari ini',
      value: rupiah(incomeToday[0]?.total ?? 0),
      hint: 'cash + QRIS tercatat',
      lead: false,
    },
    {
      label: '7 hari ke depan',
      value: String(weekBookings[0]?.count ?? 0),
      hint: 'booking, termasuk hari ini',
      lead: false,
    },
    {
      label: 'Tim aktif',
      value: String(activeStaff[0]?.count ?? 0),
      hint: `${activeBarbers[0]?.count ?? 0} barber · ${activeServices[0]?.count ?? 0} layanan`,
      lead: false,
    },
  ];

  return (
    <>
      <div className="app-page-head">
        <div>
          <p className="app-kicker">Owner</p>
          <h1>Ringkasan toko</h1>
          <p>Gambaran hari ini. Detail uang ada di menu Rekap.</p>
        </div>
        <div className="app-head-actions">
          <Link className="btn btn-primary" href="/cashier">
            Buka kasir
            <ArrowUpRight size={15} />
          </Link>
          <Link className="btn btn-ghost" href="/owner/reports">
            Lihat rekap
          </Link>
        </div>
      </div>

      <section className="kpi-row" aria-label="Ringkasan">
        {stats.map((stat) => (
          <div className={`kpi ${stat.lead ? 'is-lead' : ''}`} key={stat.label}>
            <span>{stat.label}</span>
            <strong>{stat.value}</strong>
            <small>{stat.hint}</small>
          </div>
        ))}
      </section>

      <section className="app-panel" aria-label="Antrean berikutnya">
        <div className="app-panel-head">
          <div>
            <div>
              <h2>Antrean berikutnya</h2>
              <p>Booking hari ini yang belum selesai.</p>
            </div>
          </div>
          <Link className="btn btn-ghost btn-sm" href="/cashier">
            Lihat semua
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <div className="app-empty">
            <InboxIcon size={26} />
            <h3>Antrean kosong</h3>
            <p>Tidak ada booking menunggu untuk hari ini.</p>
          </div>
        ) : (
          <ul className="mini-queue">
            {upcoming.map((row) => (
              <li key={row.id}>
                <strong>{clock(row.startAt)}</strong>
                <span>
                  <b>{row.customerName ?? 'Pelanggan'}</b>
                  {row.serviceName} · {row.barberName}
                </span>
                <em className={`status-pill is-${row.status}`}>
                  {row.status === 'pending' ? 'Menunggu' : 'Terkonfirmasi'}
                </em>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
