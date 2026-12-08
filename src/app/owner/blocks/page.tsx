import Link from 'next/link';
import { asc, eq, gte } from 'drizzle-orm';
import { CalendarIcon, ClockIcon } from '@/components/icons';
import { SubmitButton } from '@/components/submit-button';
import { getDb } from '@/db/client';
import { barbers, scheduleBlocks } from '@/db/schema';
import { formatDateKeyId, getZonedParts, toDateKey } from '@/lib/time';
import { requireStaff } from '@/server/auth/session';
import { createBlockAction, deleteBlockAction } from '../actions';

export const dynamic = 'force-dynamic';

function timeLabel(date: Date): string {
  const parts = getZonedParts(date);
  return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(
    2,
    '0',
  )}`;
}

export default async function OwnerBlocksPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  await requireStaff(['owner']);
  const { error, ok } = await searchParams;
  const db = getDb();
  const today = toDateKey(new Date());

  const [rows, barberOptions] = await Promise.all([
    db
      .select({
        id: scheduleBlocks.id,
        startAt: scheduleBlocks.startAt,
        endAt: scheduleBlocks.endAt,
        reason: scheduleBlocks.reason,
        barberName: barbers.name,
      })
      .from(scheduleBlocks)
      .leftJoin(barbers, eq(barbers.id, scheduleBlocks.barberId))
      .where(gte(scheduleBlocks.endAt, new Date()))
      .orderBy(asc(scheduleBlocks.startAt))
      .limit(50),
    db
      .select({ id: barbers.id, name: barbers.name })
      .from(barbers)
      .orderBy(asc(barbers.name)),
  ]);

  const errorLabel: Record<string, string> = {
    invalid: 'Data blokir belum valid.',
    range: 'Jam selesai harus setelah jam mulai.',
    past: 'Tidak bisa memblokir waktu yang sudah lewat.',
    notfound: 'Blokir tidak ditemukan.',
  };

  return (
    <>
      <div className="app-page-head">
        <div>
          <p className="app-kicker">Owner</p>
          <h1>Blokir jadwal</h1>
          <p>
            Untuk istirahat, acara, atau libur khusus. Slot yang terblokir
            otomatis tidak bisa dipesan.
          </p>
        </div>
        <Link className="btn btn-ghost btn-sm" href="/owner">
          Kembali
        </Link>
      </div>

      {error ? (
        <p className="form-error" role="alert">
          {errorLabel[error] ?? 'Aksi gagal. Coba lagi.'}
        </p>
      ) : null}
      {ok ? (
        <p className="form-success" role="status">
          {ok === 'deleted' ? 'Blokir dihapus.' : 'Blokir disimpan.'}
        </p>
      ) : null}

      <section className="app-panel">
        <div className="app-panel-head">
          <div>
            <span className="app-panel-icon">
              <CalendarIcon size={19} />
            </span>
            <div>
              <h2>Tambah blokir</h2>
              <p>Kosongkan barber untuk memblokir seluruh toko.</p>
            </div>
          </div>
        </div>

        <form action={createBlockAction} className="app-form-grid">
          <label>
            Tanggal
            <input type="date" name="date" defaultValue={today} required />
          </label>
          <label>
            Barber (opsional)
            <select name="barberId" defaultValue="">
              <option value="">Semua barber / toko</option>
              {barberOptions.map((barber) => (
                <option key={barber.id} value={barber.id}>
                  {barber.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Mulai
            <input type="time" name="startTime" defaultValue="12:00" required />
          </label>
          <label>
            Selesai
            <input type="time" name="endTime" defaultValue="13:00" required />
          </label>
          <label>
            Alasan
            <input
              name="reason"
              maxLength={160}
              placeholder="Istirahat / acara / libur"
            />
          </label>
          <div className="app-form-actions">
            <SubmitButton pendingLabel="Menyimpan…">
              Simpan blokir
            </SubmitButton>
          </div>
        </form>
      </section>

      <section className="app-panel">
        <div className="app-panel-head">
          <div>
            <span className="app-panel-icon">
              <ClockIcon size={19} />
            </span>
            <div>
              <h2>Blokir mendatang</h2>
              <p>{rows.length} blokir aktif.</p>
            </div>
          </div>
        </div>

        {rows.length === 0 ? (
          <div className="app-empty">
            <CalendarIcon size={28} />
            <h3>Belum ada blokir</h3>
            <p>Jadwal toko dan barber berjalan normal.</p>
          </div>
        ) : (
          <div className="block-list">
            {rows.map((row) => (
              <article className="block-row" key={row.id}>
                <div>
                  <strong>{formatDateKeyId(toDateKey(row.startAt))}</strong>
                  <span>
                    {timeLabel(row.startAt)}–{timeLabel(row.endAt)}
                    {row.barberName ? ` · ${row.barberName}` : ' · Semua barber'}
                  </span>
                </div>
                <p>{row.reason ?? 'Tanpa alasan'}</p>
                <form action={deleteBlockAction}>
                  <input type="hidden" name="id" value={row.id} />
                  <SubmitButton pendingLabel="Menghapus…" className="btn btn-ghost btn-sm">
                    Hapus
                  </SubmitButton>
                </form>
              </article>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
