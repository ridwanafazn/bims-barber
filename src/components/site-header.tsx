import Link from 'next/link';
import type { ReactNode } from 'react';
import { Brand } from './brand';
import { MobileMenu } from './mobile-menu';

// Satu header untuk semua halaman publik & akun pelanggan, supaya menu
// selalu sama. "Akun" mengarah ke /dashboard: belum masuk -> halaman masuk,
// pelanggan -> riwayat, staf -> beranda perannya.
export type SiteSection = 'home' | 'booking' | 'manage' | 'account';

const LINKS: { key: SiteSection; href: string; label: string }[] = [
  { key: 'home', href: '/', label: 'Beranda' },
  { key: 'booking', href: '/booking', label: 'Booking' },
  { key: 'manage', href: '/booking/manage', label: 'Kelola booking' },
  { key: 'account', href: '/dashboard', label: 'Akun' },
];

export function SiteHeader({
  current,
  action,
}: {
  current?: SiteSection;
  action?: ReactNode;
}) {
  return (
    <header className="site-header pub-header">
      <div className="container header-inner">
        <Brand />
        <nav className="pub-nav" aria-label="Navigasi utama">
          {LINKS.map((link) => (
            <Link
              key={link.key}
              href={link.href}
              aria-current={current === link.key ? 'page' : undefined}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        {action ? <div className="pub-action">{action}</div> : null}
        <MobileMenu
          variant="bar"
          links={LINKS.map((link) => ({
            href: link.href,
            label: link.label,
            current: current === link.key,
          }))}
        />
      </div>
    </header>
  );
}
