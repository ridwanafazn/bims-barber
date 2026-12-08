import Link from 'next/link';
import { ShieldIcon } from '@/components/icons';
import { CustomerShell } from '@/components/customer-shell';
import { StaffShell } from '@/components/staff-shell';
import { SubmitButton } from '@/components/submit-button';
import { roleLabel } from '@/server/auth/permissions';
import { requireSession } from '@/server/auth/session';
import { buildTotpUri } from '@/server/totp';
import {
  changePasswordAction,
  disableTotpAction,
  startTotpAction,
  verifyTotpAction,
} from './actions';

export const dynamic = 'force-dynamic';

const ERROR_LABEL: Record<string, string> = {
  weak: 'Password baru belum kuat. Minimal 8 karakter (staf 10), huruf dan angka.',
  mismatch: 'Konfirmasi password tidak sama.',
  current: 'Password saat ini salah.',
  code: 'Kode 2FA salah. Coba lagi.',
  totp: 'Sesi 2FA tidak valid. Mulai ulang.',
};

function groupedSecret(secret: string): string {
  return secret.match(/.{1,4}/g)?.join(' ') ?? secret;
}

export default async function SecurityPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; ok?: string; totp?: string }>;
}) {
  const session = await requireSession();
  const { error, ok } = await searchParams;

  const isStaff = session.kind === 'staff';
  const name = isStaff
    ? session.user.name ?? session.user.username ?? 'Staf BIMS'
    : session.customer.displayName ??
      session.customer.waProfileName ??
      'Pelanggan BIMS';
  const identity = isStaff
    ? `@${session.user.username ?? '—'}`
    : session.customer.waNumber;
  const roleText = isStaff ? roleLabel(session.role) : 'Pelanggan';
  const home = isStaff
    ? session.role === 'owner'
      ? '/owner'
      : session.role === 'cashier'
        ? '/cashier'
        : '/barber'
    : '/account';

  const content = (
    <>
      <div className="app-page-head">
        <div>
          <p className="app-kicker">Akun</p>
          <h1>Akun &amp; password</h1>
          <p>
            {name} · {identity} · {roleText}
          </p>
        </div>
        <Link className="btn btn-ghost btn-sm" href={home}>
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
          {ok === 'password'
            ? 'Password diganti. Silakan masuk lagi.'
            : ok === 'totp'
              ? '2FA aktif.'
              : ok === 'totp-off'
                ? '2FA dimatikan.'
                : 'Perubahan disimpan.'}
        </p>
      ) : null}

      <section className="app-panel">
        <div className="app-panel-head">
          <div>
            <span className="app-panel-icon">
              <ShieldIcon size={19} />
            </span>
            <div>
              <h2>Ganti password</h2>
              <p>Setelah diganti, semua sesi diminta masuk ulang.</p>
            </div>
          </div>
        </div>

        <form action={changePasswordAction} className="app-form-grid">
          <label>
            Password saat ini
            <input
              name="current"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <label>
            Password baru
            <input
              name="password"
              type="password"
              autoComplete="new-password"
              required
            />
          </label>
          <label>
            Ulangi password baru
            <input
              name="confirm"
              type="password"
              autoComplete="new-password"
              required
            />
          </label>
          <div className="app-form-actions">
            <SubmitButton pendingLabel="Menyimpan…">
              Simpan password
            </SubmitButton>
          </div>
        </form>
      </section>

      {isStaff ? (
        <section className="app-panel">
          <div className="app-panel-head">
            <div>
              <span className="app-panel-icon">
                <ShieldIcon size={19} />
              </span>
              <div>
                <h2>2FA</h2>
                <p>
                  {session.user.totpEnabled
                    ? 'Aktif. Kode diminta saat login.'
                    : 'Belum aktif. Dianjurkan untuk owner dan kasir.'}
                </p>
              </div>
            </div>
          </div>

          {session.user.totpEnabled ? (
            <form action={disableTotpAction} className="app-form-grid">
              <label>
                Password untuk mematikan 2FA
                <input
                  name="password"
                  type="password"
                  autoComplete="current-password"
                  required
                />
              </label>
              <div className="app-form-actions">
                <SubmitButton pendingLabel="Mematikan…" className="btn btn-ghost">
                  Matikan 2FA
                </SubmitButton>
              </div>
            </form>
          ) : session.user.totpSecret ? (
            <div className="totp-setup">
              <p>
                Masukkan secret ini ke aplikasi authenticator (Google
                Authenticator, Authy, 1Password, dsb), lalu masukkan kode 6
                digit.
              </p>
              <code className="totp-secret">
                {groupedSecret(session.user.totpSecret)}
              </code>
              <details className="totp-uri">
                <summary>URI otpauth</summary>
                <code>
                  {buildTotpUri({
                    secret: session.user.totpSecret,
                    label: session.user.username ?? session.user.id,
                  })}
                </code>
              </details>
              <form action={verifyTotpAction} className="app-form-grid">
                <label>
                  Kode 6 digit
                  <input
                    name="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]*"
                    maxLength={6}
                    required
                  />
                </label>
                <div className="app-form-actions">
                  <SubmitButton pendingLabel="Memeriksa…">
                    Aktifkan 2FA
                  </SubmitButton>
                </div>
              </form>
            </div>
          ) : (
            <form action={startTotpAction}>
              <SubmitButton pendingLabel="Menyiapkan…">
                Aktifkan 2FA
              </SubmitButton>
            </form>
          )}
        </section>
      ) : (
        <p className="app-note">
          2FA tersedia untuk akun staf. Akun pelanggan memakai nomor + password;
          jangan bagikan password ke siapa pun.
        </p>
      )}
    </>
  );

  if (isStaff) {
    return (
      <StaffShell
        role={session.role}
        name={name}
        username={session.user.username ?? 'staff'}
      >
        {content}
      </StaffShell>
    );
  }

  return (
    <CustomerShell
      name={name}
      phone={session.customer.waNumber}
      section="keamanan"
    >
      {content}
    </CustomerShell>
  );
}
