import Link from 'next/link';
import type { ReactNode } from 'react';
import { LogOutIcon } from './icons';
import { SiteHeader } from './site-header';
import { logoutAction } from '@/app/login/actions';
import { formatPhone } from '@/lib/phone';

export function CustomerShell({
  name,
  phone,
  section,
  children,
}: {
  name: string;
  phone: string;
  section: 'riwayat' | 'keamanan';
  children: ReactNode;
}) {
  return (
    <div className="account-page">
      <a className="skip-link" href="#account-main">
        Lewati ke konten
      </a>

      <SiteHeader
        current="account"
        action={
          <form action={logoutAction}>
            <button
              className="btn btn-ghost btn-sm"
              type="submit"
              aria-label="Keluar"
            >
              <LogOutIcon size={15} />
              <span className="btn-label">Keluar</span>
            </button>
          </form>
        }
      />

      <main className="container account-main" id="account-main">
        <header className="account-head">
          <span className="account-avatar" aria-hidden="true">
            {name.trim().charAt(0).toUpperCase() || 'B'}
          </span>
          <div>
            <h1 className="account-title">{name}</h1>
            <p className="account-phone">{formatPhone(phone)}</p>
          </div>
        </header>

        <nav className="account-tabs" aria-label="Menu akun">
          <Link
            href="/account"
            aria-current={section === 'riwayat' ? 'page' : undefined}
          >
            Booking saya
          </Link>
          <Link
            href="/security"
            aria-current={section === 'keamanan' ? 'page' : undefined}
          >
            Keamanan
          </Link>
        </nav>

        {children}
      </main>

      <footer className="site-footer">
        <div className="container footer-bottom">
          <span>© 2026 BIMS · Kasomalang, Subang Selatan</span>
          <span className="footer-note">
            Akun opsional. Booking tetap bisa tanpa login.
          </span>
        </div>
      </footer>
    </div>
  );
}
