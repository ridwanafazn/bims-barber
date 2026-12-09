import type { Metadata } from 'next';
import Link from 'next/link';
import { Brand } from '@/components/brand';
import { SiteHeader } from '@/components/site-header';
import { BookingForm } from '@/components/booking-form';
import { ClockIcon, MapPinIcon, ScissorsIcon } from '@/components/icons';
import { LineChair, LineScissors } from '@/components/line-art';

export const metadata: Metadata = {
  title: 'Booking',
  description:
    'Pilih layanan, barber, dan jam. Booking BIMS langsung dari web.',
};

export default function BookingPage() {
  return (
    <div className="booking-page">
      <a className="skip-link" href="#booking-main">
        Lewati ke konten
      </a>

      <SiteHeader current="booking" />

      <main className="container booking-shell" id="booking-main">
        <section className="booking-intro">
          <h1>Pilih waktu. Datang. Selesai.</h1>
          <p>
            Booking langsung dari web. Slot penuh tetap terlihat dan diberi
            tanda, jadi kamu tahu jam mana yang masih kosong.
          </p>

          <ol className="booking-steps">
            <li>
              <span>01</span>
              <div>
                <strong>Pilih layanan dan barber</strong>
                <p>Durasi dan harga mengikuti katalog BIMS.</p>
              </div>
            </li>
            <li>
              <span>02</span>
              <div>
                <strong>Ambil slot</strong>
                <p>Sistem menghormati jam buka, libur, dan booking lain.</p>
              </div>
            </li>
            <li>
              <span>03</span>
              <div>
                <strong>Konfirmasi</strong>
                <p>Simpan kode booking untuk melihat atau membatalkan.</p>
              </div>
            </li>
          </ol>

          <dl className="booking-info">
            <div>
              <dt>
                <ClockIcon size={17} />
                Jam
              </dt>
              <dd>09.00–19.00</dd>
            </div>
            <div>
              <dt>
                <MapPinIcon size={17} />
                Lokasi
              </dt>
              <dd>Kasomalang</dd>
            </div>
            <div>
              <dt>
                <ScissorsIcon size={17} />
                Bayar
              </dt>
              <dd>Di tempat</dd>
            </div>
          </dl>

          <div className="section-art booking-art" aria-hidden="true">
            <LineChair />
            <LineScissors />
          </div>

          <p className="booking-note">
            Harga yang belum tercantum akan dikonfirmasi saat booking. Tidak ada
            biaya tersembunyi.
          </p>
        </section>

        <BookingForm />
      </main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Brand tone="light" />
            <p>Konsultasi dulu, baru potong.</p>
          </div>
          <nav className="footer-nav" aria-label="Tautan booking">
            <Link href="/">Beranda</Link>
            <Link href="/booking/manage">Kelola booking</Link>
          </nav>
        </div>
        <div className="container footer-bottom">
          <span>© 2026 BIMS · Kasomalang, Subang Selatan</span>
          <span className="footer-note">
            Booking web BIMS. Pembayaran dilakukan di shop.
          </span>
        </div>
      </footer>
    </div>
  );
}
