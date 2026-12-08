import Link from 'next/link';
import { notFound } from 'next/navigation';
import { desc, eq } from 'drizzle-orm';
import { BookingStatusActions } from '@/components/booking-status-actions';
import { ArrowUpRight, CalendarIcon, UserIcon } from '@/components/icons';
import { getDb } from '@/db/client';
import { barbers, bookings, customers, services } from '@/db/schema';
import { formatDateKeyId, getZonedParts, toDateKey } from '@/lib/time';
import { requireStaff } from '@/server/auth/session';
import { saveCustomerNoteAction } from '../../actions';

export const dynamic = 'force-dynamic';

function dateTimeLabel(date: Date): string {
  const parts = getZonedParts(date);
  return `${formatDateKeyId(toDateKey(date))} · ${String(parts.hour).padStart(
    2,
    '0',
  )}:${String(parts.minute).padStart(2, '0')}`;
}

export default async function CustomerDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string }>;
}) {
  await requireStaff(['cashier', 'owner']);
  const { id } = await params;
  const { ok } = await searchParams;
  const db = getDb();

  const [customer] = await db
    .select()
    .from(customers)
    .where(eq(customers.id, id))
    .limit(1);

  if (!customer) notFound();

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
    .limit(30);

  const stats = {
    total: rows.length,
    completed: rows.filter((row) => row.status === 'completed').length,
    noShow: rows.filter((row) => row.status === 'no_show').length,
    cancelled: rows.filter((row) => row.status === 'cancelled').length,
  };

  return (
    <>
      <div className="app-page-head">
        <div>
          <h1>
            {customer.displayName ?? customer.waProfileName ?? 'Pelanggan'}.
          </h1>
          <p>
            {customer.waNumber} · sejak{' '}
            {formatDateKeyId(toDateKey(customer.firstSeenAt))}
          </p>
        </div>
        <Link className="btn btn-ghost btn-sm" href="/cashier">
          Kembali
        </Link>
      </div>

      {ok === 'note' ? (
        <p className="form-success" role="status">
          Catatan pelanggan disimpan.
        </p>
      ) : null}

      <div className="cashier-stats">
        <span>
          <strong>{stats.total}</strong> booking
        </span>
        <span>
          <strong>{stats.completed}</strong> selesai
        </span>
        <span>
          <strong>{stats.noShow}</strong> tidak hadir
        </span>
        <span>
          <strong>{stats.cancelled}</strong> batal
        </span>
      </div>

      <section className="app-panel">
        <div className="app-panel-head">
          <div>
            <span className="app-panel-icon">
              <UserIcon size={19} />
            </span>
            <div>
              <h2>Catatan pelanggan</h2>
              <p>Hanya terlihat oleh staf. Jangan tulis data sensitif.</p>
            </div>
          </div>
        </div>

        <form action={saveCustomerNoteAction} className="app-form-grid">
          <input type="hidden" name="id" value={customer.id} />
          <label className="field-span-2">
            Catatan
            <textarea
              name="note"
              rows={3}
              defaultValue={customer.notes ?? ''}
              placeholder="Preferensi potongan, alergi, catatan penting…"
              maxLength={1000}
            />
          </label>
          <div className="app-form-actions">
            <button className="btn btn-primary" type="submit">
              Simpan catatan
            </button>
          </div>
        </form>
      </section>

      <section className="app-panel">
        <div className="app-panel-head">
          <div>
            <span className="app-panel-icon">
              <CalendarIcon size={19} />
            </span>
            <div>
              <h2>Riwayat booking</h2>
              <p>{rows.length} terakhir.</p>
            </div>
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="app-empty">
            <CalendarIcon size={28} />
            <h3>Belum ada booking.</h3>
            <p>Pelanggan ini belum pernah booking.</p>
          </div>
        ) : (
          <div className="booking-list">
            {rows.map((row) => (
              <article className="booking-row" key={row.id}>
                <div className="booking-row-time">
                  <strong>{row.externalId ?? '—'}</strong>
                  <span>{row.serviceName}</span>
                </div>
                <div className="booking-row-main">
                  <div>
                    <strong>{dateTimeLabel(row.startAt)}</strong>
                    <span>Barber: {row.barberName}</span>
                  </div>
                  {row.note ? <p>{row.note}</p> : null}
                </div>
                <div className="booking-row-side">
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

      <Link className="text-link" href="/booking">
        Buka halaman booking
        <ArrowUpRight size={15} />
      </Link>
    </>
  );
}
