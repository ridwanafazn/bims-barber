# BIMS Front Desk

Resepsionis digital + mesin retensi untuk **BIMS Barber** (Kasomalang, Subang Selatan).

Bukan menggantikan kasir yang sudah ada. Booking dan data pelanggan sekarang hidup di **PostgreSQL**; panel kasir/pembukuan lama tetap berjalan terpisah sampai pengganti ringannya terbukti di Fase 4. Yang dibangun di sini adalah **pintu depan**: booking web, percakapan WhatsApp, pengingat, peran staf, dan rekap.

## Status

| Item | Status |
|---|---|
| Discovery | Selesai — [docs/01-discovery.md](./docs/01-discovery.md) |
| Dokumentasi produk & teknis | Living — [Nakhoda](./docs/00-nakhoda.md) |
| Kode | **Fase 0–4 selesai** dari roadmap 8 fase — [Nakhoda](./docs/00-nakhoda.md) · [Arsitektur](./docs/15-simplified-architecture.md) |
| Repo | Publik: https://github.com/ridwanafazn/bims-barber |
| Uji end-to-end | Production live di `https://bims-front-desk.vercel.app`; booking web lulus; WhatsApp test number aktif |
| Pilot | Belum dijadwalkan |

Environment dan langkah setup: [docs/13-env-setup.md](./docs/13-env-setup.md).
Model bisnis: **Managed service** — [docs/14-managed-service.md](./docs/14-managed-service.md).

## Mulai dari mana

1. [Nakhoda pengembangan](./docs/00-nakhoda.md) — arah, 8 fase, gate, metrik
2. [Peta dokumen](./docs/README.md)
3. [PRD](./docs/02-prd.md) — kenapa & apa
4. [ERD](./docs/03-erd.md) — data
5. [Arsitektur baru](./docs/15-simplified-architecture.md) — tanpa Apps Script, tanpa AI
6. [PRODUCT.md](./PRODUCT.md) — product truth
7. [DESIGN.md](./DESIGN.md) — sistem visual

## Tiga prinsip proyek

1. **Postgres adalah sumber kebenaran booking & pelanggan.** Kasir lama tetap terpisah; jangan hidupkan dua sumber untuk data yang sama.
2. **Web booking dulu, WhatsApp untuk percakapan dan pengingat.** Pelanggan boleh datang dari dua pintu, tetapi slotnya satu.
3. **Sederhana dan bisa dirawat.** Tanpa AI, tanpa bridge dua arah, tanpa dependensi yang tidak perlu.

## Halaman

| Route | Fungsi |
|---|---|
| `/` | Landing publik BIMS |
| `/booking` | Booking web |
| `/booking/manage` | Lihat/batalkan booking dengan kode + nomor (tautan WhatsApp `?code=&phone=` langsung mencari) |
| `/login` | Login staf & pelanggan (nomor/username + password) |
| `/register` | Akun pelanggan opsional |
| `/owner` | Panel owner: ringkasan toko, antrean berikutnya, katalog (tab Layanan \| Barber), tim |
| `/cashier` | Panel kasir: KPI hari ini, antrean, status, pembayaran |
| `/cashier/new` | Walk-in |
| `/cashier/reports` | Rekap harian, tutup kas, export CSV |
| `/cashier/customers/[id]` | Riwayat & catatan pelanggan |
| `/barber` | Panel barber: jadwal sendiri |
| `/account` | Riwayat booking pelanggan |
| `/security` | Ganti password & 2FA |
| `/owner/reports` | Rekap mingguan/bulanan |
| `/status` | Status implementasi untuk klien |
| `/admin` | Inbox dan operasional (owner/kasir) |

CTA landing sekarang mengarah ke `/booking`. `NEXT_PUBLIC_WHATSAPP_URL` hanya untuk tautan kontak WhatsApp, bukan jalur booking utama.

## Stack

- Next.js 16 (App Router) · TypeScript
- PostgreSQL (Neon) · Drizzle ORM
- WhatsApp provider: Fonnte via adapter (Meta hanya exit plan)
- Vitest
- Logo & merek: BIMS "Barber and Shop" (`public/brand/`); gaya panel staf di `src/app/panel.css`; lapisan visual di `src/app/depth.css`
- Font: Bebas Neue (judul) + Poppins (isi) lewat `@fontsource`; ilustrasi garis di `src/components/line-art.tsx`

## Menjalankan

```powershell
vercel link
vercel env pull .env.local --environment=development --yes
npm run db:migrate
npm run seed:catalog
npm run bootstrap:owner
npm run dev
```

Password owner ada di `.env.local` (`ADMIN_PASSWORD`). Jangan commit file itu.

Tes: `npm test` (Vitest, 134 tes); cek tipe `npx tsc --noEmit`; build `npm run build`.

Status lokal: `http://localhost:3000` · Production: `https://bims-front-desk.vercel.app` · Booking: `/booking` · Login: `/login` · Health: `/api/health` · Admin: `/admin`.

Panduan: [Arsitektur baru](./docs/15-simplified-architecture.md) · [Env](./docs/13-env-setup.md) · [Managed](./docs/14-managed-service.md).
