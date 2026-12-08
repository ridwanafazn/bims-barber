import Link from 'next/link';
import { eq } from 'drizzle-orm';
import { ShieldIcon, UserIcon } from '@/components/icons';
import { SubmitButton } from '@/components/submit-button';
import { getDb } from '@/db/client';
import { adminUsers, barbers } from '@/db/schema';
import { requireStaff } from '@/server/auth/session';
import { createStaffAction, resetStaffPasswordAction, toggleStaffAction } from '../actions';

export const dynamic = 'force-dynamic';

const ROLE_LABEL: Record<string, string> = {
  owner: 'Owner',
  cashier: 'Kasir',
  barber: 'Barber',
  admin: 'Owner',
};

const ERROR_LABEL: Record<string, string> = {
  invalid: 'Data belum valid. Periksa nama, username, dan role.',
  weak: 'Password minimal 10 karakter, berisi huruf dan angka.',
  phone: 'Nomor HP tidak valid.',
  barber: 'Pilih barber untuk akun barber.',
  exists: 'Username atau nomor HP sudah dipakai.',
  notfound: 'Akun tidak ditemukan.',
  self: 'Tidak bisa menonaktifkan akun sendiri.',
};

export default async function OwnerUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const session = await requireStaff(['owner']);
  const { error, ok } = await searchParams;
  const db = getDb();

  const staff = await db
    .select({
      id: adminUsers.id,
      name: adminUsers.name,
      username: adminUsers.username,
      phone: adminUsers.phone,
      role: adminUsers.role,
      active: adminUsers.active,
      totpEnabled: adminUsers.totpEnabled,
      barberName: barbers.name,
    })
    .from(adminUsers)
    .leftJoin(barbers, eq(barbers.id, adminUsers.barberId))
    .orderBy(adminUsers.createdAt);

  const barberOptions = await db
    .select({ id: barbers.id, name: barbers.name, active: barbers.active })
    .from(barbers)
    .orderBy(barbers.name);

  return (
    <>
      <div className="app-page-head">
        <div>
          <p className="app-kicker">Owner</p>
          <h1>Akun staf</h1>
          <p>Owner membuat akun kasir dan barber. Tidak ada password bersama.</p>
        </div>
        <Link className="btn btn-ghost btn-sm" href="/owner">
          Kembali
        </Link>
      </div>

      {error ? (
        <p className="form-error" role="alert">
          {ERROR_LABEL[error] ?? 'Aksi gagal. Coba lagi.'}
        </p>
      ) : null}
      {ok ? (
        <p className="form-success" role="status">
          {ok === 'created'
            ? 'Akun staf dibuat.'
            : ok === 'reset'
              ? 'Password direset. Minta staf menggantinya setelah login.'
              : 'Perubahan disimpan.'}
        </p>
      ) : null}

      <section className="app-panel">
        <div className="app-panel-head">
          <div>
            <span className="app-panel-icon">
              <UserIcon size={19} />
            </span>
            <div>
              <h2>Buat akun</h2>
              <p>Kasir atau barber. Owner tidak membuat owner kedua dari sini.</p>
            </div>
          </div>
        </div>

        <form action={createStaffAction} className="app-form-grid">
          <label>
            Nama
            <input name="name" placeholder="Nama staf" required />
          </label>
          <label>
            Username
            <input
              name="username"
              placeholder="kasir1 / alin"
              pattern="[a-z0-9._-]{3,32}"
              required
            />
          </label>
          <label>
            Nomor HP
            <input name="phone" type="tel" placeholder="08xxxxxxxxxx" required />
          </label>
          <label>
            Role
            <select name="role" defaultValue="cashier">
              <option value="cashier">Kasir</option>
              <option value="barber">Barber</option>
            </select>
          </label>
          <label>
            Barber (jika role barber)
            <select name="barberId" defaultValue="">
              <option value="">—</option>
              {barberOptions.map((barber) => (
                <option key={barber.id} value={barber.id}>
                  {barber.name}
                  {barber.active ? '' : ' (nonaktif)'}
                </option>
              ))}
            </select>
          </label>
          <label>
            Password awal
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              required
            />
          </label>
          <div className="app-form-actions">
            <SubmitButton pendingLabel="Membuat…">
              Buat akun
            </SubmitButton>
          </div>
        </form>
      </section>

      <section className="app-panel">
        <div className="app-panel-head">
          <div>
            <span className="app-panel-icon">
              <ShieldIcon size={19} />
            </span>
            <div>
              <h2>Daftar akun</h2>
              <p>{staff.length} akun terdaftar.</p>
            </div>
          </div>
        </div>

        <div className="staff-list">
          {staff.map((row) => (
            <article className="staff-card" key={row.id}>
              <div className="staff-card-main">
                <div>
                  <strong>{row.name ?? row.username ?? 'Tanpa nama'}</strong>
                  <span>
                    @{row.username ?? '—'} · {row.phone ?? 'tanpa HP'}
                  </span>
                </div>
                <div className="staff-meta">
                  <span className={`role-badge is-${row.role}`}>
                    {ROLE_LABEL[row.role] ?? row.role}
                  </span>
                  <span className={`status-badge ${row.active ? 'is-ok' : 'is-off'}`}>
                    {row.active ? 'Aktif' : 'Nonaktif'}
                  </span>
                  <span className={`status-badge ${row.totpEnabled ? 'is-ok' : 'is-warn'}`}>
                    2FA {row.totpEnabled ? 'aktif' : 'belum'}
                  </span>
                </div>
              </div>

              <div className="staff-card-foot">
                <span className="staff-barber">
                  {row.barberName ? `Barber: ${row.barberName}` : 'Tidak terhubung barber'}
                </span>

                <form action={resetStaffPasswordAction} className="inline-form">
                  <input type="hidden" name="id" value={row.id} />
                  <input
                    name="password"
                    type="password"
                    placeholder="Password baru"
                    autoComplete="new-password"
                    required
                  />
                  <SubmitButton pendingLabel="Reset…" className="btn btn-ghost btn-sm">
                    Reset
                  </SubmitButton>
                </form>

                {row.id === session.user.id ? (
                  <span className="staff-self">Akun kamu</span>
                ) : (
                  <form action={toggleStaffAction} className="inline-form">
                    <input type="hidden" name="id" value={row.id} />
                    <input
                      type="hidden"
                      name="active"
                      value={row.active ? 'false' : 'true'}
                    />
                    <button className="btn btn-ghost btn-sm" type="submit">
                      {row.active ? 'Nonaktifkan' : 'Aktifkan'}
                    </button>
                  </form>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      <p className="app-note">
        Staf mengaktifkan 2FA sendiri di <Link href="/security">Keamanan akun</Link>{' '}
        setelah login pertama. Owner bisa memantau statusnya di sini.
      </p>
    </>
  );
}
