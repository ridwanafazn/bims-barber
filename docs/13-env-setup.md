# 13 — Environment & Setup

| | |
|---|---|
| Status | DB + WhatsApp test aktif; token permanen & domain production menyusul |
| Tanggal | 21 Nov 2026 |
| Terkait | [Arsitektur sederhana](./15-simplified-architecture.md) · [Managed](./14-managed-service.md) |

---

## 1. Yang sudah disiapkan

| Resource | Nilai |
|---|---|
| Neon project | `bims-front-desk` · Singapura · Postgres 18 |
| Database | `neondb` · **19 tabel** + `booking_no_overlap` |
| Migrasi | Drizzle `0000` + `0001` applied |
| Seed katalog | 3 layanan · 2 barber (Alin, Krisman) · 14 jadwal · 7 jam toko |
| Vercel project | `bims-front-desk` (Hobby) · production live |
| Production URL | `https://bims-front-desk.vercel.app` |
| Env Vercel | DB, WhatsApp test, cron, admin, katalog |
| `.env.local` | Ditarik dari Vercel |
| WhatsApp test | Nomor `+1 555-139-0521` · Connected · quality GREEN |
| WABA | ID disimpan di dashboard Meta (tidak dicatat di repo publik) · Approved |
| Webhook | App + WABA subscribed; verifikasi Meta 200 |
| Template `reminder_h1` | Dibuat · **PENDING** review Meta; opsional jika Fonnte dipakai |

> **Catatan channel:** keputusan 21 Nov 2026 adalah Fonnte (ADR-021). Template Meta tidak lagi blocker utama; produksi masih Meta sampai adapter Fonnte selesai.

Health lokal:

```bash
curl http://localhost:3000/api/health
```

Saat ini: `database: ok`, `whatsapp: ok`, `cron: ok`, `admin: ok`. `ok: true` setelah semua env inti terisi.

---

## 2. Env

### Sudah terisi

| Key | Catatan |
|---|---|
| `DATABASE_URL` | Neon pooled |
| `WA_PROVIDER` | `meta` sekarang; ganti `fonnte` setelah token siap |
| `WA_ACCESS_TOKEN` | System User permanent (tidak kedaluwarsa) |
| `WA_PHONE_NUMBER_ID` | `1468775709650980` (test) |
| `WA_BUSINESS_ACCOUNT_ID` | (lihat dashboard Meta; jangan dicatat di repo) |
| `WA_APP_SECRET` | valid |
| `WA_VERIFY_TOKEN` | dipakai webhook Meta |
| `WA_REMINDER_TEMPLATE` | `reminder_h1` (pending approval) |
| `CRON_SECRET` | Vercel cron / external cron |
| `ADMIN_PASSWORD` | bootstrap owner; **baca dari `.env.local`** (sudah dirotasi) |
| `ADMIN_SESSION_SECRET` | cookie sesi 8 jam |
| `AGENT_MODE` | `live` — bot membalas otomatis |
| `REMINDER_HOUR` | 10 |
| `BOOKING_*` | 60 / 0 / 60 / 30 (slot per jam, tanpa buffer) |
| `SHOP_*` | alamat & Maps |
| `NEXT_PUBLIC_*` | site, Maps; WhatsApp opsional |

### Masih perlu

| Key | Dari mana |
|---|---|
| `FONNTE_TOKEN` | dashboard Fonnte setelah device terhubung |
| `FONNTE_WEBHOOK_SECRET` | dibuat sendiri; dipakai validasi webhook |
| `WA_PROVIDER=fonnte` | setelah uji staging lulus |
| `ADMIN_WA_NUMBER` | nomor WhatsApp admin, format `628...` |
| `NEXT_PUBLIC_WHATSAPP_URL` | opsional, link `wa.me` |
| `WA_REMINDER_TEMPLATE` approved | opsional; exit plan Meta |

Tidak ada `APPS_SCRIPT_*` dan `AI_*` — sudah dihapus.

---

## 3. WhatsApp

> **Keputusan channel (21 Nov 2026):** Fonnte via adapter (ADR-021). Adapter kode **sudah ada**; production masih Meta test number sampai token/nomor Fonnte disiapkan.

### Test number

- Nomor: `+1 555-139-0521`
- Phone number ID: `1468775709650980`
- Hanya bisa mengirim ke nomor yang ditambahkan di daftar penerima uji.
- Token akses: System User permanent (`expires_at = 0`), scope `whatsapp_business_messaging` + `whatsapp_business_management`.

### Produksi

1. Tambahkan nomor BIMS asli di **WhatsApp → Langkah 2. Penyiapan produk**.
2. Selesaikan **verifikasi bisnis** (Langkah 3).
3. Tambahkan payment method di WhatsApp Business Account.
4. **Token akses:** sudah memakai System User permanent. Saat rotasi:

   - `business.facebook.com/settings` → Users → System Users
   - Assign app BIMS + WhatsApp account
   - Generate token: `whatsapp_business_messaging`, `whatsapp_business_management`

5. Ganti `WA_ACCESS_TOKEN` di Vercel + `.env.local` jika token dirotasi.

### Webhook

Saat ini: `https://bims-front-desk.vercel.app/api/wa/webhook`

1. Callback URL diset lewat Graph API (`/{app-id}/subscriptions`) dengan app access token.
2. Verify token tetap `WA_VERIFY_TOKEN`.
3. Field `messages` aktif; app + WABA subscribed.
4. Saat domain BIMS tersedia, ganti callback ke `https://<domain>/api/wa/webhook` dan verifikasi ulang.

### Adapter Fonnte (siap, belum aktif)

Env yang akan ditambahkan saat adapter dibuat:

| Key | Fungsi |
|---|---|
| `WA_PROVIDER` | `meta` (sekarang) atau `fonnte` |
| `FONNTE_TOKEN` | Token API Fonnte |
| `FONNTE_WEBHOOK_SECRET` | Validasi webhook masuk |

Yang perlu disiapkan: nomor khusus, device Fonnte terhubung, webhook URL `https://<domain>/api/wa/webhook`, dan uji kirim/terima di staging sebelum produksi.

---

## 4. Katalog

```bash
npm run seed:catalog
```

Seed berisi:

- Layanan: Konsultasi, Cukur Saja, Cukur + Cuci — **semua diestimasi 60 menit**.
- Barber: Alin (libur Kamis) dan Krisman (setiap hari).
- Slot: per jam, 09.00–18.00; slot penuh tetap tampil sebagai “Penuh”.
- Jam: 09.00–19.00 setiap hari.
- Harga: `0` → UI “Dikonfirmasi saat booking”.

Ganti harga/layanan lewat `/owner/catalog` atau SQL.

---

## 5. Route utama

| Route | Fungsi |
|---|---|
| `/booking` | Pilih layanan, barber, tanggal, slot, data |
| `/booking/manage` | Cari dengan kode + nomor; batalkan |
| `/login`, `/register` | Login staf/pelanggan, akun pelanggan opsional |
| `/owner`, `/owner/catalog`, `/owner/users` | Ringkasan, katalog, tim |
| `/owner/blocks`, `/owner/reports` | Blokir jadwal, rekap |
| `/cashier`, `/cashier/new` | Agenda, walk-in, status, pembayaran |
| `/cashier/reports` | Rekap harian + tutup kas |
| `/barber`, `/account`, `/security` | Jadwal barber, akun pelanggan, keamanan |
| `/api/booking/*` | Katalog, slot, booking, manage, cancel |
| `/api/staff/bookings` | Walk-in |
| `/api/staff/payments` | Pembayaran + komisi |
| `/api/staff/export/bookings` | Export CSV |
| `/api/cron/tick`, `/api/cron/report` | Reminder/antrean, digest rekap |

---

## 6. Staf & keamanan

- Login di `/login`. Owner memakai username `owner` + `ADMIN_PASSWORD` dari `.env.local`.
- Owner membuat akun kasir/barber di `/owner/users`.
- 2FA diaktifkan per akun di `/security` (tanpa `ADMIN_TOTP_SECRET`).
- Customer opsional daftar di `/register`; booking tanpa akun tetap jalan.
- `.env.local`, `.env`, `.vercel/` jangan di-commit.

---

## 7. Cron di Hobby

Hobby hanya cron harian. `vercel.json` memakai:

- `0 3 * * *` → `/api/cron/tick` (10.00 WIB)
- `0 13 * * *` → `/api/cron/report` (20.00 WIB, digest rekap)

Digest WA butuh `ADMIN_WA_NUMBER`. Untuk reminder tepat waktu, pasang cron eksternal 5 menit:

- URL: `https://<domain>/api/cron/tick`
- Header: `Authorization: Bearer <CRON_SECRET>` (dari `.env.local`)

Di Pro, ubah `vercel.json` ke `*/5 * * * *` untuk tick.

---

## 8. Perintah harian

```bash
vercel env pull .env.local --environment=development --yes
npm run db:migrate
npm run seed:catalog
npm run bootstrap:owner
npm run dev
npm run typecheck
npm test
npm run build
npm run smoke:web
npm run cleanup:test
```

---

## 9. Checklist

- [x] Neon + migrasi
- [x] Vercel + env
- [x] WhatsApp test + webhook
- [x] Template dibuat (pending)
- [x] Katalog seed
- [x] Booking core Postgres
- [x] Uji `/booking` end-to-end (lokal + production)
- [x] Deploy production + webhook production
- [x] Permanent System User token
- [x] Peran, akun & channel (owner/cashier/barber/customer + adapter Fonnte)
- [x] Adapter Fonnte + `WA_PROVIDER` (kode; production masih Meta)
- [x] Walk-in + agenda + status flow
- [x] Riwayat pelanggan + catatan
- [x] Promo hari/jam
- [x] Blokir jadwal
- [x] Export CSV
- [x] Pembayaran cash/QRIS + komisi
- [x] Rekap harian/mingguan/bulanan + tutup kas
- [x] Print view rekap
- [x] `ADMIN_WA_NUMBER` + uji digest WA (lokal, 8 Des 2026)
- [ ] Owner & kasir mengaktifkan 2FA di `/security`
- [x] Fonnte device + token + env production + webhook (8 Des 2026)
- Meta WhatsApp tidak dipakai lagi (template Meta dibatalkan)
- [ ] Rekap harian/mingguan/bulanan + digest WA
- [ ] Domain BIMS
- [ ] 10 booking nyata
- [x] `AGENT_MODE=live`

---

## Hosting & repositori (8 Des 2026)

| Item | Nilai |
|---|---|
| Repo kode | https://github.com/ridwanafazn/bims-barber (publik; lihat [ADR-025](./09-decisions.md)) |
| Production | https://bims-front-desk.vercel.app (proyek Vercel `bims-front-desk`) |
| Wilayah fungsi | `sin1` (Singapura), dekat Neon `ap-southeast-1` — diatur di `vercel.json`, lihat [ADR-024](./09-decisions.md) |
| Deploy | `npx vercel deploy --prod` dari folder proyek |
| Rahasia | Hanya di Vercel Environment Variables dan `.env.local` (di-ignore git). Jangan taruh token/password di repo atau docs |

Setelah mengubah wilayah database, sesuaikan `regions` di `vercel.json`.
