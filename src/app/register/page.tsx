import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '@/components/brand';
import { UserIcon } from '@/components/icons';
import { SubmitButton } from '@/components/submit-button';
import { getAppSession, sessionHome } from '@/server/auth/session';
import { registerAction } from './actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Daftar akun',
  description: 'Buat akun BIMS untuk melihat riwayat booking.',
  robots: { index: false, follow: false },
};

const ERROR_MESSAGES: Record<string, string> = {
  name: 'Nama minimal 2 karakter.',
  phone: 'Nomor WhatsApp tidak valid.',
  weak: 'Password minimal 8 karakter, berisi huruf dan angka.',
  mismatch: 'Konfirmasi password tidak sama.',
  exists: 'Nomor ini sudah punya akun. Silakan masuk.',
};

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getAppSession();
  if (session) redirect(sessionHome(session));

  const { error } = await searchParams;

  return (
    <main className="login-page">
      <section className="login-brand">
        <div className="login-brand-top">
          <Brand tone="light" href="/" />
        </div>

        <div className="login-brand-copy">
          <h1>Simpan riwayatmu.</h1>
          <p>
            Akun opsional. Booking tetap bisa tanpa akun; akun hanya membuat
            riwayat dan booking berikutnya lebih cepat.
          </p>
        </div>

        <nav className="login-brand-links" aria-label="Tautan BIMS">
          <Link href="/">Beranda</Link>
          <Link href="/booking">Booking</Link>
          <Link href="/booking/manage">Kelola booking</Link>
        </nav>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <div className="login-card-head">
            <span className="login-icon">
              <UserIcon size={20} />
            </span>
            <div>
              <h2>Buat akun</h2>
              <p>Nomor WhatsApp + password.</p>
            </div>
          </div>

          {error ? (
            <p className="form-error" role="alert">
              {ERROR_MESSAGES[error] ?? 'Pendaftaran gagal. Coba lagi.'}
            </p>
          ) : null}

          <form action={registerAction} className="login-form">
            <div className="login-row">
              <div className="login-field">
                <label htmlFor="name">Nama</label>
                <input
                  id="name"
                  name="name"
                  autoComplete="name"
                  placeholder="Nama kamu"
                  required
                />
              </div>
              <div className="login-field">
                <label htmlFor="phone">Nomor WhatsApp</label>
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="08xxxxxxxxxx"
                  required
                />
              </div>
            </div>

            <div className="login-row">
              <div className="login-field">
                <label htmlFor="password">Password</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  required
                />
              </div>
              <div className="login-field">
                <label htmlFor="confirm">Ulangi password</label>
                <input
                  id="confirm"
                  name="confirm"
                  type="password"
                  autoComplete="new-password"
                  required
                />
              </div>
            </div>
            <p className="login-hint">
              Password minimal 8 karakter, kombinasi huruf dan angka.
            </p>

            <SubmitButton
              pendingLabel="Mendaftar…"
              className="btn btn-primary btn-block"
            >
              Daftar
            </SubmitButton>
          </form>

          <div className="login-alt">
            <p>
              Sudah punya akun?
              <Link href="/login">Masuk</Link>
            </p>
            <p>
              Hanya mau booking?
              <Link href="/booking">Booking tanpa akun</Link>
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
