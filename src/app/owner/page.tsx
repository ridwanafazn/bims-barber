import Link from 'next/link';
import { and, eq, gte, lt, sql } from 'drizzle-orm';
import {
  ActivityIcon,
  ArrowUpRight,
  CalendarIcon,
  InboxIcon,
  ScissorsIcon,
  ShieldIcon,
  UserIcon,
} from '@/components/icons';
import { getDb } from '@/db/client';
import {
  adminUsers,
  barbers,
  bookings,
  services,
} from '@/db/schema';
import {
  addDaysToDateKey,
  toDateKey,
  zonedDateTimeToUtc,
} from '@/lib/time';
import { requireStaff } from '@/server/auth/session';

export const dynamic = 'force-dynamic';

export default async function OwnerHomePage() {
  const session = await requireStaff(['owner']);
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
  ]);

  const stats = [
    {
      label: 'Booking hari ini',
      value: todayBookings[0]?.count ?? 0,
      hint: 'Semua sumber',
      icon: CalendarIcon,
    },
    {
      label: '7 hari ke depan',
      value: weekBookings[0]?.count ?? 0,
      hint: 'Termasuk hari ini',
      icon: CalendarIcon,
    },
    {
      label: 'Staf aktif',
      value: activeStaff[0]?.count ?? 0,
      hint: 'Owner, kasir, barber',
      icon: UserIcon,
    },
    {
      label: 'Layanan aktif',
      value: activeServices[0]?.count ?? 0,
      hint: `${activeBarbers[0]?.count ?? 0} barber aktif`,
      icon: ScissorsIcon,
    },
  ];

  return (
    <>
      <div className="app-page-head">
        <div>
          <h1>Ringkasan toko.</h1>
          <p>
            Angka booking dan tim. Rekap uang ada di menu Rekap.
          </p>
        </div>
        <Link className="btn btn-dark btn-sm" href="/cashier">
          Buka kasir
          <ArrowUpRight size={15} />
        </Link>
      </div>


      <section className="stat-grid" aria-label="Ringkasan">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <article className="stat-card" key={stat.label}>
              <span className="stat-icon">
                <Icon size={18} />
              </span>
              <strong>{stat.value}</strong>
              <span className="stat-label">{stat.label}</span>
              <small>{stat.hint}</small>
            </article>
          );
        })}
      </section>

      <section className="quick-grid" aria-label="Aksi cepat">
        <Link className="quick-card" href="/owner/catalog">
          <ScissorsIcon size={20} />
          <div>
            <strong>Katalog</strong>
            <span>Harga, durasi, layanan, barber.</span>
          </div>
          <ArrowUpRight size={16} />
        </Link>
        <Link className="quick-card" href="/owner/blocks">
          <CalendarIcon size={20} />
          <div>
            <strong>Jadwal</strong>
            <span>Blokir istirahat, acara, atau libur.</span>
          </div>
          <ArrowUpRight size={16} />
        </Link>
        <Link className="quick-card" href="/owner/reports">
          <ActivityIcon size={20} />
          <div>
            <strong>Rekap</strong>
            <span>Harian, mingguan, bulanan, tutup kas.</span>
          </div>
          <ArrowUpRight size={16} />
        </Link>
        <Link className="quick-card" href="/owner/users">
          <UserIcon size={20} />
          <div>
            <strong>Tim</strong>
            <span>Buat akun kasir & barber, reset password.</span>
          </div>
          <ArrowUpRight size={16} />
        </Link>
        <Link className="quick-card" href="/security">
          <ShieldIcon size={20} />
          <div>
            <strong>Keamanan</strong>
            <span>Password akun.</span>
          </div>
          <ArrowUpRight size={16} />
        </Link>
      </section>
    </>
  );
}
