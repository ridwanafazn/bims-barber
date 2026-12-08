'use client';

import { useRouter } from 'next/navigation';
import type { MouseEvent } from 'react';
import { Brand } from './brand';
import { ArrowUpRight } from './icons';
import { MobileMenu } from './mobile-menu';

// Tautan yang sama dengan .float-nav, ditampilkan di menu hamburger (mobile).
const MENU_LINKS = [
  { href: '#layanan', label: 'Layanan' },
  { href: '#cara', label: 'Cara booking' },
  { href: '#lokasi', label: 'Lokasi' },
  { href: '/booking/manage', label: 'Kelola booking' },
];

// Klik 3x di ruang kosong bagian tengah navbar -> /dashboard
// (sudah masuk: beranda perannya; belum: halaman masuk).
export function LandingHeader({
  ctaHref,
  ctaLabel,
}: {
  ctaHref: string;
  ctaLabel: string;
}) {
  const router = useRouter();

  function onClick(event: MouseEvent<HTMLDivElement>) {
    if (event.detail < 3) return;
    if ((event.target as HTMLElement).closest('a, button')) return;
    const box = event.currentTarget.getBoundingClientRect();
    const fromCentre = Math.abs(event.clientX - (box.left + box.width / 2));
    if (fromCentre > box.width * 0.2) return;
    router.push('/dashboard');
  }

  return (
    <header className="float-header">
      {/* Ruang kosong ini sengaja bisa diklik 3x oleh staf. */}
      <div className="float-pill" onClick={onClick}>
        <Brand compact />
        <span className="float-gap" aria-hidden="true" />
        <nav className="float-nav" aria-label="Navigasi utama">
          <a href="#layanan">Layanan</a>
          <a href="#cara">Cara booking</a>
          <a href="#lokasi">Lokasi</a>
          <a href="/booking/manage">Kelola booking</a>
        </nav>
        <a className="btn btn-dark btn-sm" href={ctaHref}>
          {ctaLabel}
          <ArrowUpRight size={16} />
        </a>
        <MobileMenu variant="float" links={MENU_LINKS} />
      </div>
    </header>
  );
}
