# 10 — Fase 1: Fondasi (Implementation Notes)

| | |
|---|---|
| Status | Selesai (kode) — menunggu kredensial untuk uji end-to-end |
| Tanggal | 20 Nov 2026 |
| Lingkup | M1 — Fondasi |
| Dokumen terkait | [PRD](./02-prd.md) · [ERD](./03-erd.md) · [TRD](./04-trd.md) · [Tasks](./08-tasks.md) |

---

## 1. Apa yang dibangun

Fase 1 membuat sistem bisa **menerima pesan WhatsApp, menyimpannya, membalas, dan membaca jadwal** — tanpa agent dan tanpa menulis booking.

| Kapabilitas | Status |
|---|---|
| Webhook Meta: verifikasi, signature, dedupe, ack cepat | Selesai |
| Simpan pelanggan, percakapan, pesan | Selesai |
| Balasan deterministik (placeholder Fase 2) | Selesai |
| Mesin ketersediaan sadar durasi | Selesai + 13 test |
| Bridge Apps Script (HMAC, `catalog.get`, `bookings.list`) | Selesai (referensi) |
| Skema database 18 tabel + migrasi | Selesai |
| Health check & structured log | Selesai |
| Agent + booking + reminder | **Belum** (Fase 2–3) |

---

## 2. Peta file

```
src/
  app/
    api/health/route.ts          health check
    api/wa/webhook/route.ts      GET verifikasi, POST pesan
    page.tsx                     status page
    globals.css                  design token
  db/
    schema.ts                    18 tabel Drizzle
    client.ts                    koneksi lazy postgres.js
  lib/
    availability.ts              mesin slot (pure)
    time.ts                      Asia/Jakarta ↔ UTC
    signature.ts                 verifikasi Meta
    hmac.ts                      HMAC bridge Apps Script
    phone.ts                     normalisasi E.164
    logger.ts                    log JSON + redaksi PII
    http.ts                      retry + timeout
    wa/normalize.ts              parser payload Meta
    wa/client.ts                 kirim teks, mark read, chunking
    apps-script.ts               klien bridge + tipe katalog
    config.ts                    env & aturan booking
  server/
    handle-inbound.ts            pipeline pesan masuk
    conversations.ts             upsert pelanggan & percakapan
    reply.ts                     balasan placeholder
drizzle/
  0000_*.sql                     skema + exclusion constraint
apps-script/
  Code.gs                        modul bridge untuk project klien
  README.md                      cara deploy
scripts/
  apps-script-smoke.mjs          uji bridge
tests/                           39 test
```

---

## 3. Menjalankan

```powershell
npm install
Copy-Item .env.example .env.local
# isi DATABASE_URL, WA_*, APPS_SCRIPT_*
npm run db:migrate
npm run dev
```

Buka `http://localhost:3000` untuk status page, dan:

```powershell
Invoke-RestMethod http://localhost:3000/api/health
```

Health akan `503` sampai semua env terisi dan database bisa dihubungi. Itu disengaja.

### Webhook lokal

Meta membutuhkan HTTPS publik. Pilihan:

1. Deploy preview ke Vercel, daftarkan `https://.../api/wa/webhook`.
2. Tunnel (`cloudflared tunnel --url http://localhost:3000`).
3. Uji tanpa Meta memakai signature palsu yang dihitung dengan `WA_APP_SECRET`.

---

## 4. Kontrak endpoint

### `GET /api/wa/webhook`

Meta mengirim `hub.mode`, `hub.verify_token`, `hub.challenge`. Balas challenge jika token cocok.

### `POST /api/wa/webhook`

1. Verifikasi `X-Hub-Signature-256` terhadap body mentah.
2. Insert `inbound_event` (unique `wa_message_id`).
3. `after()` → proses.
4. Balas `{ "received": true }`.

Pesan duplikat, status delivery, dan payload tanpa pesan tetap dibalas 200.

### `GET /api/health`

```json
{
  "ok": false,
  "phase": "1",
  "checks": { "database": "not_configured", "whatsapp": "missing", "appsScript": "missing" }
}
```

### Apps Script

Lihat [apps-script/README.md](../apps-script/README.md). Urutan signing:

```
requestId + ts + JSON.stringify(payload)
```

---

## 5. Database

18 tabel. Yang penting untuk Fase 1:

| Tabel | Fungsi |
|---|---|
| `inbound_event` | dedupe + replay |
| `customer` | identitas nomor WA |
| `conversation` | state percakapan (satu aktif per pelanggan) |
| `message` | riwayat masuk/keluar |
| `analytics_event` | event produk |

Constraint yang tidak terlihat di Drizzle, ditambahkan di migrasi:

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE booking ADD CONSTRAINT booking_no_overlap
  EXCLUDE USING gist (
    barber_id WITH =,
    tstzrange(start_at, blocked_until) WITH &&
  )
  WHERE (status IN ('pending', 'confirmed'));

CREATE UNIQUE INDEX conversation_one_open
  ON conversation (customer_id)
  WHERE status <> 'closed';
```

**Catatan:** migrasi belum dijalankan ke database nyata karena `DATABASE_URL` belum tersedia. Jalankan `npm run db:migrate` setelah database dibuat.

---

## 6. Penyimpangan dari TRD (disengaja)

| TRD | Implementasi Fase 1 | Alasan |
|---|---|---|
| Queue asynchronous | `after()` dari Next.js | Volume pilot kecil; queue ditunda ke Fase 3. ADR-011. |
| `availability.get` di Apps Script | `bookings.list` + mesin slot di layanan | Slot harus bisa diuji tanpa akses ke Sheet. ADR-006. |
| Agent + LLM | Balasan deterministik | Fase 1 harus bisa diverifikasi tanpa model. |
| Admin console | Belum ada | Fase 2. |

Semua penyimpangan dicatat di [Decisions](./09-decisions.md).

---

## 7. Hasil verifikasi

| Pemeriksaan | Hasil |
|---|---|
| `npm test` | **39 test, 6 file — lulus** |
| `npm run typecheck` | lulus |
| `npm run build` | lulus (Next.js 16.4.6) |
| Migrasi SQL | dihasilkan; belum diterapkan ke DB |
| Uji end-to-end WhatsApp | belum — butuh kredensial Meta |

Cakupan test:

- timezone & konversi tanggal (8)
- mesin slot: durasi, buffer, overlap, libur, blokir, horizon, min advance (13)
- signature Meta (5)
- HMAC bridge (3)
- normalisasi nomor (6)
- parser payload WhatsApp (4)

---

## 8. Yang belum & risiko

| # | Hal | Dampak | Rencana |
|---|---|---|---|
| 1 | `DATABASE_URL` belum ada | migrasi belum diuji | Provision Neon, jalankan migrasi |
| 2 | Meta Business belum terverifikasi | tidak bisa kirim pesan nyata | M0, mulai sekarang |
| 3 | Nama sheet/kolom aktual belum dipetakan | `catalog.get` bisa kosong | Uji dengan salinan Sheet, sesuaikan `CONFIG` |
| 4 | Kolom durasi layanan belum ada | slot default 30 menit | Tambah kolom `Durasi` |
| 5 | Auto-reply lama masih aktif | dua suara | Matikan saat cutover |
| 6 | Tidak ada queue/retry persisten | pesan bisa hilang jika proses gagal | Fase 3 |

---

## 9. Checklist acceptance Fase 1

- [x] Webhook menolak signature salah.
- [x] Webhook men-dedupe `wa_message_id`.
- [x] Pelanggan & percakapan dibuat otomatis.
- [x] Pesan masuk/keluar tercatat.
- [x] Balasan placeholder terkirim (kode).
- [x] Mesin slot lulus 13 skenario.
- [x] Constraint anti-overlap ada di migrasi.
- [x] Bridge Apps Script punya referensi + smoke test.
- [x] Health check & log tanpa PII.
- [ ] Uji dengan nomor WhatsApp nyata.
- [ ] `catalog.get` tervalidasi dengan Sheet asli.

Dua item terakhir adalah gerbang masuk Fase 2.

---

## 10. Roadmap fase

| Fase | Nama | Fokus | Status |
|---|---|---|---|
| 0 | Discovery & baseline | Audit, dokumen, 5 metrik | Selesai (baseline menunggu data) |
| 1 | Fondasi | Kanal, DB, slot, bridge | **Selesai (kode)** |
| 2 | Concierge | Agent, booking, reschedule, cancel, handoff, inbox | Berikutnya |
| 3 | Reminder & keandalan | Cron, template H-1, queue, retry, dashboard | Rencana |
| 4 | Waitlist & demand | Isi ulang slot, kampanye slot kosong | Rencana |
| 5 | Brand & pilot | Landing, domain, laporan, 30 hari pilot | Rencana |

---

## 11. Langkah berikutnya (Fase 2)

1. Deploy `apps-script/Code.gs` di akun klien dan jalankan `npm run smoke:bridge`.
2. Validasi hasil `catalog.get` terhadap Sheet asli; tambahkan kolom `Durasi`.
3. Provision database dan jalankan migrasi.
4. Daftarkan webhook Meta dan uji `ping` dari WhatsApp.
5. Baru masuk agent + `booking.create`.

Tanpa langkah 1–4, Fase 2 hanya bisa diuji dengan mock.
