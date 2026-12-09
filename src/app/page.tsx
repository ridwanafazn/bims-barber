import type { Metadata } from 'next';
import { Brand } from '@/components/brand';
import { LandingHeader } from '@/components/landing-header';
import { StaticMap } from '@/components/static-map';
import {
  ArrowUpRight,
  CalendarIcon,
  ChairIcon,
  ClockIcon,
  InstagramIcon,
  MapPinIcon,
  ScissorsIcon,
  WhatsAppIcon,
} from '@/components/icons';
import {
  LineChair,
  LineComb,
  LineMirror,
  LineScissors,
} from '@/components/line-art';

export const metadata: Metadata = {
  title: {
    absolute: 'BIMS — Konsultan Rambut di Kasomalang',
  },
};

const WHATSAPP_URL = process.env.NEXT_PUBLIC_WHATSAPP_URL;
const MAPS_URL =
  process.env.NEXT_PUBLIC_MAPS_URL ??
  'https://maps.app.goo.gl/jhMZGRNH6SkSmPBH6';
// Kode plus 8P4H+65 (Kasomalang Kulon), dari halaman Google Maps toko.
const SHOP_LAT = -6.6944375;
const SHOP_LNG = 107.7279375;
const INSTAGRAM_URL = 'https://www.instagram.com/bimsbarber_/';

const primaryUrl = '/booking';
const primaryLabel = 'Booking sekarang';

export default function LandingPage() {
  return (
    <div className="landing">
      <a className="skip-link" href="#main">
        Lewati ke konten
      </a>

      <LandingHeader ctaHref={primaryUrl} ctaLabel={primaryLabel} />

      <main id="main">
        <section className="hero">
          <div className="section-art hero-line" aria-hidden="true">
            <LineScissors />
            <LineComb />
          </div>
          <span className="hero-mark" aria-hidden="true">
            BIMS
          </span>
          <div className="container hero-grid">
            <div className="hero-copy">
              <p className="eyebrow">Barbershop · Kasomalang, Subang Selatan</p>
              <h1>Konsultasi dulu, baru potong.</h1>
              <p className="lede">
                Pilih layanan, barber, dan jam langsung dari web. Tanpa antre,
                tanpa menebak.
              </p>
              <div className="hero-actions">
                <a className="btn btn-primary" href={primaryUrl}>
                  {primaryLabel}
                  <ArrowUpRight size={18} />
                </a>
                <a className="btn btn-ghost" href="#cara">
                  Lihat cara booking
                </a>
              </div>

              <dl className="hero-facts">
                <div>
                  <dt>Jam buka</dt>
                  <dd>09.00–19.00</dd>
                </div>
                <div>
                  <dt>Lokasi</dt>
                  <dd>Kasomalang</dd>
                </div>
                <div>
                  <dt>Konsultasi</dt>
                  <dd>Gratis</dd>
                </div>
              </dl>
            </div>

            <div className="hero-art">
              <div className="pick">
                <h2 className="pick-title">Pilih layanan</h2>
                <ul className="pick-list">
                  <li>
                    <a href={primaryUrl}>
                      <span className="pick-main">
                        <strong>Konsultasi</strong>
                        <span>
                          Bentuk wajah, tekstur, dan rutinitas rambutmu.
                        </span>
                      </span>
                      <span className="pick-meta">
                        60 menit
                        <ArrowUpRight size={16} />
                      </span>
                    </a>
                  </li>
                  <li>
                    <a href={primaryUrl}>
                      <span className="pick-main">
                        <strong>Cukur Saja</strong>
                        <span>Potong sesuai hasil konsultasi, tanpa cuci.</span>
                      </span>
                      <span className="pick-meta">
                        60 menit
                        <ArrowUpRight size={16} />
                      </span>
                    </a>
                  </li>
                  <li>
                    <a href={primaryUrl}>
                      <span className="pick-main">
                        <strong>Cukur + Cuci</strong>
                        <span>Potong, cuci, lalu rapikan sebelum pulang.</span>
                      </span>
                      <span className="pick-meta">
                        60 menit
                        <ArrowUpRight size={16} />
                      </span>
                    </a>
                  </li>
                </ul>
                <p className="pick-foot">
                  Harga dikonfirmasi sebelum potong. Tidak ada kejutan di kasir.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="section section-steps" id="cara">
          <div className="section-art steps-art" aria-hidden="true">
            <LineScissors />
            <LineComb />
          </div>
          <div className="container split">
            <div className="section-intro">
              <h2>Tiga langkah, tanpa antre.</h2>
              <p>
                Kamu tidak perlu datang untuk bertanya. Pilih sendiri dari web,
                bukti booking langsung masuk ke WhatsApp-mu.
              </p>
            </div>

            <ol className="steps">
              <li>
                <span className="step-num">01</span>
                <ScissorsIcon className="step-icon" size={24} />
                <div>
                  <h3>Pilih layanan</h3>
                  <p>
                    Konsultasi, cukur, atau cukur dan cuci. Lihat durasi dan
                    harganya sebelum memesan.
                  </p>
                </div>
              </li>
              <li>
                <span className="step-num">02</span>
                <CalendarIcon className="step-icon" size={24} />
                <div>
                  <h3>Pilih barber dan jam</h3>
                  <p>
                    Sistem tahu siapa yang masuk, siapa yang libur, dan berapa
                    lama layanannya. Kamu dapat slot yang benar-benar kosong.
                  </p>
                </div>
              </li>
              <li>
                <span className="step-num">03</span>
                <ChairIcon className="step-icon" size={24} />
                <div>
                  <h3>Datang, duduk, selesai</h3>
                  <p>
                    Pengingat dikirim sehari sebelumnya. Kalau berubah pikiran,
                    ganti jadwal atau batalkan lewat halaman Kelola booking.
                  </p>
                </div>
              </li>
            </ol>
          </div>
        </section>

        <section className="section section-manifesto">
          <div className="section-art manifesto-art" aria-hidden="true">
            <LineChair />
            <LineMirror />
          </div>
          <div className="container manifesto">
            <h2>Rambut yang tepat dimulai dari pertanyaan yang tepat.</h2>
            <div className="manifesto-body">
              <p>
                Kami tidak mulai dari gunting. Kami mulai dari melihat
                kebiasaanmu: seberapa sering kamu styling, bagaimana rambut
                jatuh setelah bangun, dan seberapa rajin kamu mau merawatnya.
              </p>
              <ul className="manifesto-list">
                <li>Bentuk wajah dan arah rambut</li>
                <li>Kebiasaan styling di rumah</li>
                <li>Ritme cukur yang realistis</li>
              </ul>
            </div>
          </div>
        </section>

        <section className="section section-visit" id="lokasi">
          <div className="container visit">
            <div className="visit-copy">
              <h2>Mampir ke Kasomalang.</h2>
              <p>
                Buka setiap hari. Kalau mau jam tertentu, booking dulu supaya
                kursi dan barber-nya benar-benar siap.
              </p>

              <dl className="visit-list">
                <div>
                  <dt>
                    <ClockIcon size={18} />
                    Jam buka
                  </dt>
                  <dd>Setiap hari · 09.00–19.00</dd>
                </div>
                <div>
                  <dt>
                    <MapPinIcon size={18} />
                    Lokasi
                  </dt>
                  <dd>Jalan Raya Subang–Sumedang, Kasomalang</dd>
                </div>
                <div>
                  <dt>
                    <ScissorsIcon size={18} />
                    Booking
                  </dt>
                  <dd>Lewat web, bukti dikirim ke WhatsApp</dd>
                </div>
              </dl>

              <a className="btn btn-primary" href={primaryUrl}>
                {primaryLabel}
                <ArrowUpRight size={18} />
              </a>
            </div>

            <StaticMap
              lat={SHOP_LAT}
              lng={SHOP_LNG}
              href={MAPS_URL}
              name="BIMS Barber"
              place="Jalan Raya Subang–Sumedang, Kasomalang"
            />
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Brand tone="light" />
            <p>Konsultasi dulu, baru potong.</p>
          </div>
          <nav className="footer-nav" aria-label="Tautan BIMS">
            <a href="/booking">Booking</a>
            <a href="/booking/manage">Kelola booking</a>
            <a href="/dashboard">Akun</a>
          </nav>
          <div className="footer-icons">
            {WHATSAPP_URL ? (
              <a
                href={WHATSAPP_URL}
                target="_blank"
                rel="noreferrer"
                aria-label="WhatsApp BIMS"
                title="WhatsApp"
              >
                <WhatsAppIcon size={20} />
              </a>
            ) : null}
            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram BIMS"
              title="Instagram"
            >
              <InstagramIcon size={20} />
            </a>
            <a
              href={MAPS_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="Lokasi BIMS di Google Maps"
              title="Google Maps"
            >
              <MapPinIcon size={20} />
            </a>
          </div>
        </div>
        <div className="container footer-bottom">
          <span>© 2026 BIMS · Kasomalang, Subang Selatan</span>
          <span className="footer-note">
            Harga dan jadwal final dikonfirmasi saat booking.
          </span>
        </div>
      </footer>
    </div>
  );
}
