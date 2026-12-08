# 15 — Arsitektur Sederhana (Postgres + WhatsApp)

| | |
|---|---|
| Status | Dipilih: **tanpa Apps Script, tanpa AI** |
| Tanggal | 21 Nov 2026 |
| Menggantikan | Bridge Sheets (Fase 1–3) · LLM fallback (ADR-012) |

---

## 1. Keputusan

Sistem ini adalah **booking system biasa**:

- Pelanggan booking lewat **web** atau **WhatsApp**.
- Semua data booking, pelanggan, layanan, barber, dan jadwal hidup di **Postgres**.
- WhatsApp dipakai untuk percakapan dan reminder.
- **Tidak ada Apps Script**, **tidak ada bridge dua arah**, **tidak ada AI/RAG**.

Tujuannya: lebih sedikit vendor, lebih sedikit yang bisa rusak, lebih mudah dijual sebagai managed service.

---

## 2. Arsitektur

```mermaid
flowchart LR
  WEB[Landing + /booking] --> API[Next.js API]
  WA[WhatsApp provider] --> WH[Webhook]
  WH --> BOT[Bot deterministik]
  API --> DB[(Postgres)]
  BOT --> DB
  DB --> ADMIN[Admin dashboard]
  CRON[Cron] --> DB
  CRON --> WA
  API --> WA
```

| Komponen | Peran |
|---|---|
| Next.js | Landing, booking web, admin, API, webhook |
| Postgres | Sumber kebenaran booking, pelanggan, katalog, antrean |
| WhatsApp provider | Pesan masuk, konfirmasi, reminder. Keputusan: **Fonnte** (ADR-021), dengan adapter Meta sebagai exit plan |
| Bot deterministik | Aturan + state machine; **tanpa LLM** |
| Cron | Reminder H-1, antrean, reclaim job |

**Status channel:** produksi saat ini masih Meta test number. Fonnte sudah diputuskan (ADR-021) dan akan diimplementasikan lewat adapter; web tetap sumber kebenaran.

---

## 3. Yang dihapus

| Item | Alasan |
|---|---|
| `apps-script/Code.gs` | Bridge tidak diperlukan; DB jadi sumber data |
| `src/lib/apps-script.ts` | Klien bridge |
| `src/server/agent/llm.ts` | Tidak ada AI |
| `AI_GATEWAY_API_KEY`, `AI_MODEL` | Tidak dipakai |
| `APPS_SCRIPT_URL`, `APPS_SCRIPT_SECRET` | Tidak dipakai |
| `NEXT_PUBLIC_BOOKING_URL` (blogspot) | Booking pindah ke `/booking` |

Historis: dokumen Fase 1–3 masih menjelaskan bridge/LLM. Itu catatan masa lalu, bukan arsitektur sekarang.

---

## 4. Alur booking web

1. `/booking` memuat katalog dari `GET /api/booking/catalog`.
2. Pilih layanan, barber, tanggal → `GET /api/booking/availability`.
3. Pilih slot; slot penuh/lewat tetap tampil dengan warna berbeda dan tidak bisa diklik.
4. Isi nama + nomor WhatsApp, lalu `POST /api/booking`:
   - upsert pelanggan berdasarkan nomor;
   - `createBooking` menulis ke Postgres;
   - exclusion constraint mencegah double booking;
   - kode booking `BK...`.
5. Halaman sukses menampilkan kode.
6. `/booking/manage` mencari booking dengan kode + nomor; bisa membatalkan.

## 5. Alur WhatsApp

1. Webhook menerima pesan.
2. Bot deterministik: FAQ, slot filling, create/reschedule/cancel, handoff.
3. Booking ditulis ke Postgres yang sama dengan web.
4. Reminder H-1 memakai template WhatsApp.
5. Balasan `YA` mengonfirmasi booking; `UBAH` reschedule; `BATAL` cancel.

Tidak ada perbedaan data antara web dan WhatsApp.

---

## 6. Katalog

Sumber: tabel `service`, `barber`, `barber_schedule`, `shop_hours`.

Seed awal:

```bash
npm run seed:catalog
```

Isi seed: 3 layanan (semua estimasi 60 menit), 2 barber (Alin libur Kamis; Krisman setiap hari), jam 09.00–19.00. Slot booking per jam; slot penuh tetap terlihat dan tidak bisa dipilih.

Harga seed masih `0` → UI menampilkan “Dikonfirmasi saat booking”. Ganti dengan harga asli lewat SQL/admin managed. Belum ada UI CRUD katalog; untuk managed service, perubahan katalog dilakukan oleh kita.

---

## 7. Batasan saat ini

| Batasan | Dampak |
|---|---|
| Belum ada UI CRUD katalog | Perubahan layanan/barber/harga lewat SQL atau kita |
| Belum ada tabel libur khusus | Baru mendukung libur rutin mingguan + toko tutup |
| WhatsApp produksi butuh payment method + verifikasi | Nomor uji gratis; pelanggan nyata perlu biaya kecil |
| Reminder template `PENDING` | Menunggu review Meta |
| Webhook production memakai domain Vercel | Bisa diganti ke domain BIMS setelah tersedia |
| Belum ada waitlist | Fase berikutnya |
| Belum ada rate limit/captcha di booking web | Risiko spam slot; tambahkan sebelum promosi luas |
| Nomor web belum diverifikasi OTP | Siapa pun bisa memasukkan nomor orang lain; mitigasi: kode + nomor untuk kelola, dan admin bisa membatalkan |
| Cron Hobby harian | Reminder H-1 tetap jalan; antrean cepat butuh cron eksternal 5 menit |

---

## 8. Migrasi dari Sheets

1. Ekspor `Layanan`, `Barber`, `Pelanggan` dari Sheets.
2. Import ke Postgres (seed/SQL).
3. Booking lama tidak wajib diimpor; mulai dari booking baru.
4. Kasir/pembukuan lama tetap berjalan terpisah.
5. Kalau perlu, tambah export harian booking ke Sheets — opsional, satu arah.

---

## 9. Env minimal

```
DATABASE_URL
WA_PROVIDER=meta|fonnte
WA_ACCESS_TOKEN
WA_PHONE_NUMBER_ID
WA_APP_SECRET
WA_VERIFY_TOKEN
WA_REMINDER_TEMPLATE
FONNTE_TOKEN
FONNTE_WEBHOOK_SECRET
CRON_SECRET
ADMIN_PASSWORD
ADMIN_SESSION_SECRET
```

`WA_PROVIDER`, `FONNTE_TOKEN`, dan `FONNTE_WEBHOOK_SECRET` sudah didukung kode; production masih memakai Meta sampai token/nomor Fonnte disiapkan.

Tidak ada `APPS_SCRIPT_*`, tidak ada `AI_*`.

---

## 10. Verifikasi

- `npm run typecheck` — lulus
- `npm test` — 113 test lulus
- `npm run seed:catalog` — 3 layanan, 2 barber, 14 jadwal
- `npm run build` — lulus
- `npm run smoke:web` — lulus di lokal dan production
- Production: `https://bims-front-desk.vercel.app`
- Booking web end-to-end — create / manage / cancel lulus
- WhatsApp end-to-end — pesan masuk diproses; booking via chat perlu uji ulang setelah token permanen

## 11. Langkah berikutnya

Arah fase dan gate ada di [00 — Nakhoda Pengembangan](./00-nakhoda.md).

1. Owner & kasir mengaktifkan 2FA di `/security`.
2. Finalkan katalog dan harga; semua layanan 60 menit.
3. Jalankan operasional: walk-in, agenda, status, pembayaran, tutup kas, export.
4. Fase 5: waitlist, repeat booking, laporan retensi.
5. Set `ADMIN_WA_NUMBER`, uji digest rekap.
6. Siapkan nomor/token Fonnte; uji staging sebelum `WA_PROVIDER=fonnte`.
7. Pilot 30 hari.
