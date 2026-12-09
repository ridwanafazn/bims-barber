import type { Metadata } from 'next';
import Link from 'next/link';
import { Brand } from '@/components/brand';
import { LineComb, LineScissors } from '@/components/line-art';
import { SiteHeader } from '@/components/site-header';
import { ManageBookingForm } from '@/components/manage-booking-form';

export const metadata: Metadata = {
  title: 'Kelola booking',
  description:
    'Lihat atau batalkan booking BIMS dengan kode dan nomor WhatsApp.',
};

export default async function ManageBookingPage({
  searchParams,
}: {
  searchParams: Promise<{
    code?: string | string[];
    phone?: string | string[];
  }>;
}) {
  const { code, phone } = await searchParams;
  const initialCode = typeof code === 'string' ? code.slice(0, 40) : '';
  const initialPhone = typeof phone === 'string' ? phone.slice(0, 20) : '';
  return (
    <div className="booking-page">
      <a className="skip-link" href="#manage-main">
        Lewati ke konten
      </a>

      <SiteHeader current="manage" />

      <main className="container booking-shell" id="manage-main">
        <section className="booking-intro">
          <div className="section-art booking-art" aria-hidden="true">
            <LineScissors />
            <LineComb />
          </div>

          <h1>Kelola booking.</h1>
          <p>
            Masukkan kode booking dan nomor WhatsApp yang dipakai saat booking.
            Tidak perlu akun.
          </p>

          <div className="booking-help">
            <strong>Kode ada di halaman konfirmasi.</strong>
            <p>
              Contoh format: <code>BK261121A1B2C3D4</code>. Kalau kode hilang,
              hubungi admin BIMS.
            </p>
          </div>
        </section>

        <ManageBookingForm
          initialCode={initialCode}
          initialPhone={initialPhone}
        />
      </main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Brand tone="light" />
            <p>Konsultasi dulu, baru potong.</p>
          </div>
          <nav className="footer-nav" aria-label="Tautan booking">
            <Link href="/">Beranda</Link>
            <Link href="/booking">Booking baru</Link>
          </nav>
        </div>
        <div className="container footer-bottom">
          <span>© 2026 BIMS · Kasomalang, Subang Selatan</span>
          <span className="footer-note">
            Butuh bantuan? Hubungi admin BIMS.
          </span>
        </div>
      </footer>
    </div>
  );
}
