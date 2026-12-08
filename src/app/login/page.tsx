import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Brand } from '@/components/brand';
import { ChatArtifact } from '@/components/chat-artifact';
import { ShieldIcon } from '@/components/icons';
import { SubmitButton } from '@/components/submit-button';
import { getAppSession, sessionHome } from '@/server/auth/session';
import { loginAction } from './actions';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Masuk',
  description: 'Masuk ke akun BIMS.',
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; retry?: string; ok?: string }>;
}) {
  const session = await getAppSession();
  if (session) redirect(sessionHome(session));

  const { error, retry, ok } = await searchParams;

  return (
    <main className="login-page">
      <section className="login-brand">
        <div className="login-brand-top">
          <Brand tone="light" href="/" />
          <Link href="/">Landing</Link>
        </div>

        <div className="login-brand-copy">
          <h1>Kembali ke kursi.</h1>
          <p>
            Satu pintu untuk pelanggan, barber, kasir, dan pemilik. Booking
            tetap bisa tanpa akun.
          </p>
        </div>

        <ChatArtifact compact />

        <p className="login-brand-note">BIMS · Kasomalang, Subang Selatan</p>
      </section>

      <section className="login-panel">
        <div className="login-card">
          <div className="login-card-head">
            <span className="login-icon">
              <ShieldIcon size={22} />
            </span>
            <h2>Masuk</h2>
            <p>Gunakan username atau nomor HP.</p>
          </div>

          {ok === 'password' ? (
            <p className="form-success" role="status">
              Password diganti. Silakan masuk dengan password baru.
            </p>
          ) : null}

          {error ? (
            <p className="form-error" role="alert">
              {error === 'rate'
                ? `Terlalu banyak percobaan. Coba lagi dalam ${
                    retry ?? '15 menit'
                  } detik.`
                : error === 'empty'
                  ? 'Isi username/nomor dan password.'
                  : 'Username, nomor, atau password salah.'}
            </p>
          ) : null}

          <form action={loginAction} className="login-form">
            <label htmlFor="identifier">Username atau nomor HP</label>
            <input
              id="identifier"
              name="identifier"
              autoComplete="username"
              placeholder="owner / 08xxxxxxxxxx"
              required
            />

            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
            />

            <label htmlFor="code">Kode verifikasi (jika diaktifkan)</label>
            <input
              id="code"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={6}
              placeholder="6 digit"
            />
            <p className="login-hint">
              Kosongkan jika belum diaktifkan.
            </p>

            <SubmitButton pendingLabel="Masuk…" className="btn btn-primary btn-block">
              Masuk
            </SubmitButton>
          </form>

          <div className="login-alt">
            <p>
              Belum punya akun?
              <Link href="/register">Daftar sekarang</Link>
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
