import type { Metadata } from 'next';
import Link from 'next/link';
import { Brand } from '@/components/brand';
import { requireStaff } from '@/server/auth/session';
import {
  ArrowUpRight,
  CheckIcon,
  ClockIcon,
  ShieldIcon,
} from '@/components/icons';

export const metadata: Metadata = {
  title: 'Status proyek',
  description:
    'Status implementasi BIMS Front Desk: fondasi, concierge, reminder, dan antrean.',
  robots: { index: false, follow: false },
};

const phases = [
  {
    id: 'Fase 0',
    name: 'Fondasi & discovery',
    detail: 'Audit sistem, dokumen, stack, database, dan deployment.',
    status: 'Selesai',
    state: 'done',
  },
  {
    id: 'Fase 1',
    name: 'Booking transparan',
    detail: 'Booking web + WA, slot per jam, slot penuh disabled, 2 barber.',
    status: 'Selesai',
    state: 'done',
  },
  {
    id: 'Fase 2',
    name: 'Peran & akun',
    detail: 'Owner, kasir, barber, akun pelanggan opsional, audit, 2FA.',
    status: 'Selesai',
    state: 'done',
  },
  {
    id: 'Fase 3',
    name: 'Operasional harian',
    detail: 'Walk-in, agenda, status flow, riwayat pelanggan, promo, blokir, export.',
    status: 'Selesai',
    state: 'done',
  },
  {
    id: 'Fase 4',
    name: 'Kasir & rekap',
    detail: 'Pembayaran, komisi, rekap harian/mingguan/bulanan, tutup kas, digest WA.',
    status: 'Selesai',
    state: 'done',
  },
  {
    id: 'Fase 5',
    name: 'Retensi',
    detail: 'Waitlist, repeat booking, laporan retensi.',
    status: 'Berikutnya',
    state: 'next',
  },
  {
    id: 'Fase 6',
    name: 'Hardening',
    detail: 'Performa, keamanan, backup, monitoring.',
    status: 'Belum',
    state: 'next',
  },
  {
    id: 'Fase 7',
    name: 'Pilot & serah terima',
    detail: '30 hari pilot, training, SOP, evaluasi.',
    status: 'Belum',
    state: 'next',
  },
];

const capabilities = [
  {
    name: 'Webhook WhatsApp',
    detail: 'Signature Meta, dedupe, ack cepat, pemrosesan async.',
    status: 'Selesai',
    state: 'done',
  },
  {
    name: 'Mesin ketersediaan',
    detail: 'Slot per jam 09.00–18.00; libur toko/barber dihormati, slot penuh tetap tampil.',
    status: 'Selesai',
    state: 'done',
  },
  {
    name: 'Bot booking',
    detail: 'Alur deterministik, tanpa AI: slot filling, create/reschedule/cancel.',
    status: 'Selesai',
    state: 'done',
  },
  {
    name: 'Inbox staf',
    detail: 'Ambil alih, balas via WhatsApp, kembalikan ke bot.',
    status: 'Selesai',
    state: 'done',
  },
  {
    name: 'Peran & akun',
    detail: 'Owner, kasir, barber, customer opsional; audit dan TOTP.',
    status: 'Selesai',
    state: 'done',
  },
  {
    name: 'Akun pelanggan',
    detail: 'Nomor + password; booking tanpa akun tetap jalan.',
    status: 'Selesai',
    state: 'done',
  },
  {
    name: 'Adapter Fonnte',
    detail: 'Fonnte (default). Meta tidak dipakai.',
    status: 'Siap',
    state: 'done',
  },
  {
    name: 'Operasional harian',
    detail: 'Walk-in, agenda, status flow, riwayat & catatan pelanggan, export CSV.',
    status: 'Selesai',
    state: 'done',
  },
  {
    name: 'Promo & blokir',
    detail: 'Promo hari/jam dan blokir jadwal per barber/shop.',
    status: 'Selesai',
    state: 'done',
  },
  {
    name: 'Kasir & rekap',
    detail: 'Cash/QRIS, komisi, rekap harian/mingguan/bulanan, tutup kas, print, digest WA.',
    status: 'Selesai',
    state: 'done',
  },
  {
    name: 'Reminder H-1',
    detail: 'Cron harian di Hobby (5 menit via cron eksternal), balasan YA/UBAH/BATAL.',
    status: 'Selesai',
    state: 'done',
  },
  {
    name: 'Antrean persisten',
    detail: 'Job Postgres, retry, dead letter, reclaim otomatis.',
    status: 'Selesai',
    state: 'done',
  },
  {
    name: 'Booking web',
    detail: 'Pilih layanan, barber, slot, dan kode booking tanpa akun.',
    status: 'Baru',
    state: 'done',
  },
  {
    name: 'Landing publik',
    detail: 'Halaman baru di /, memakai identitas BIMS yang sama.',
    status: 'Baru',
    state: 'done',
  },
];

const endpoints = [
  ['/', 'Landing publik'],
  ['/booking', 'Booking web'],
  ['/booking/manage', 'Kelola booking'],
  ['/login', 'Masuk staf & pelanggan'],
  ['/register', 'Daftar akun pelanggan'],
  ['/owner', 'Panel owner'],
  ['/cashier', 'Panel kasir'],
  ['/cashier/new', 'Walk-in'],
  ['/cashier/reports', 'Rekap harian & tutup kas'],
  ['/owner/reports', 'Rekap mingguan/bulanan'],
  ['/cashier/customers/[id]', 'Riwayat pelanggan'],
  ['/owner/blocks', 'Blokir jadwal'],
  ['/barber', 'Panel barber'],
  ['/account', 'Riwayat pelanggan'],
  ['/status', 'Halaman ini'],
  ['/admin', 'Inbox dan operasional'],
  ['/api/health', 'Kesiapan runtime'],
  ['/api/wa/webhook', 'Webhook WhatsApp'],
  ['/api/cron/tick', 'Reminder dan antrean'],
];

export default async function StatusPage() {
  await requireStaff(['owner']);
  const provider =
    process.env.WA_PROVIDER === 'meta' ? 'meta' : 'fonnte';
  const whatsappReady =
    provider === 'fonnte'
      ? Boolean(
          process.env.FONNTE_TOKEN &&
            process.env.FONNTE_WEBHOOK_SECRET,
        )
      : Boolean(
          process.env.WA_ACCESS_TOKEN &&
            process.env.WA_PHONE_NUMBER_ID &&
            process.env.WA_VERIFY_TOKEN &&
            process.env.WA_APP_SECRET,
        );
  const readiness = [
    { label: 'Database', ok: Boolean(process.env.DATABASE_URL) },
    { label: 'WhatsApp', ok: whatsappReady },
    { label: 'Cron', ok: Boolean(process.env.CRON_SECRET) },
    { label: 'Auth', ok: Boolean(process.env.ADMIN_SESSION_SECRET) },
    { label: 'Owner', ok: Boolean(process.env.ADMIN_PASSWORD) },
  ];
  const readyCount = readiness.filter((item) => item.ok).length;

  return (
    <div className="status-page">
      <a className="skip-link" href="#main">
        Lewati ke konten
      </a>

      <header className="site-header">
        <div className="container header-inner">
          <Brand />
          <nav className="site-nav" aria-label="Navigasi status">
            <Link href="/">Beranda</Link>
            <Link href="/admin">Admin</Link>
            <a href="/api/health">Health</a>
          </nav>
          <Link className="btn btn-dark btn-sm header-cta" href="/">
            Lihat landing
            <ArrowUpRight size={16} />
          </Link>
        </div>
      </header>

      <main id="main">
        <section className="status-hero">
          <div className="container">
            <h1>
              Kasir & rekap live.
              <br />
              Bayar, tutup kas, lihat angka.
            </h1>
            <p className="lede">
              BIMS Front Desk sekarang bisa menerima booking, mencatat
              walk-in, menerima pembayaran cash/QRIS, menghitung komisi, dan
              menutup kas harian. Berikutnya: retensi.
            </p>

            <div className="status-strip">
              <span className="status-strip-label">Kesiapan environment</span>
              {readiness.map((item) => (
                <span
                  className={`status-chip ${item.ok ? 'is-ready' : 'is-missing'}`}
                  key={item.label}
                >
                  <span className="status-dot" aria-hidden="true" />
                  {item.label}
                  <small>{item.ok ? 'siap' : 'belum'}</small>
                </span>
              ))}
              <span className="status-count">
                {readyCount}/{readiness.length} siap
              </span>
            </div>
          </div>
        </section>

        <section className="section section-timeline">
          <div className="container fate-split">
            <div className="section-intro">
              <h2>Perjalanan build.</h2>
              <p>
                Lima fase selesai; Fase 5 (retensi) berikutnya.
                Halaman ini membaca keberadaan environment, bukan status live.
              </p>
              <div className="inline-note">
                <ClockIcon size={18} />
                <span>
                  Untuk status runtime, buka{' '}
                  <a href="/api/health">/api/health</a>.
                </span>
              </div>
            </div>

            <ol className="timeline">
              {phases.map((phase) => (
                <li className={`timeline-item is-${phase.state}`} key={phase.id}>
                  <span className="timeline-marker" aria-hidden="true" />
                  <div className="timeline-meta">
                    <span>{phase.id}</span>
                    <span className="timeline-status">{phase.status}</span>
                  </div>
                  <div className="timeline-body">
                    <h3>{phase.name}</h3>
                    <p>{phase.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="section section-capabilities">
          <div className="container">
            <div className="section-head">
              <h2>Yang sudah jalan.</h2>
              <p>
                Status per 20 November 2026. 82 test, build lulus, dan alur
                utama teruji tanpa kredensial produksi.
              </p>
            </div>

            <div className="ledger">
              {capabilities.map((item) => (
                <div className={`ledger-row is-${item.state}`} key={item.name}>
                  <span className="ledger-name">{item.name}</span>
                  <span className="ledger-detail">{item.detail}</span>
                  <span className="ledger-status">
                    {item.state === 'done' ? (
                      <CheckIcon size={15} />
                    ) : (
                      <ShieldIcon size={15} />
                    )}
                    {item.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="section section-endpoints">
          <div className="container fate-split">
            <div className="section-intro">
              <h2>Endpoint.</h2>
              <p>
                Semua route berjalan di Next.js App Router. Cron membutuhkan
                header <code>Authorization: Bearer $CRON_SECRET</code>.
              </p>
            </div>
            <ul className="endpoint-list">
              {endpoints.map(([path, label]) => (
                <li key={path}>
                  <code>{path}</code>
                  <span>{label}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <Brand tone="light" />
            <p>Status implementasi BIMS Front Desk.</p>
          </div>
          <nav className="footer-nav" aria-label="Tautan status">
            <Link href="/">Landing</Link>
            <Link href="/admin">Admin</Link>
            <a href="/api/health">Health</a>
          </nav>
        </div>
        <div className="container footer-bottom">
          <span>© 2026 BIMS · Kasomalang, Subang Selatan</span>
          <span className="footer-note">Dokumen: docs/15-simplified-architecture.md</span>
        </div>
      </footer>
    </div>
  );
}
