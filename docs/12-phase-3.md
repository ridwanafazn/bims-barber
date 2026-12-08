# 12 — Fase 3: Reminder & Keandalan

| | |
|---|---|
| Status | Selesai (kode) — menunggu template Meta & uji live |
| Tanggal | 20 Nov 2026 |
| Lingkup | M3 — Queue, cron, reminder H-1, dashboard, 2FA |
| Dokumen terkait | [Fase 2](./11-phase-2.md) · [TRD](./04-trd.md) · [Analytics](./07-analytics.md) |

---

## 1. Apa yang berubah

Fase 2 memakai `after()` — cukup untuk demo, tetapi **tidak tahan gagal**. Kalau proses mati setelah webhook dijawab, pesan hilang.

Fase 3 memindahkan semua pekerjaan ke antrean persisten:

```mermaid
flowchart LR
  WA[Webhook] --> IE[(inbound_event)]
  IE --> J[(job)]
  J --> W[Worker]
  W --> A[Agent]
  A --> WA
  CRON[Vercel Cron 5 menit] --> J
  CRON --> R[Reminder H-1]
  R --> J
  W --> REM[Kirim reminder]
  REM --> WA
  J --> DASH[Admin dashboard]
```

| Kapabilitas | Status |
|---|---|
| Tabel `job` + klaim `FOR UPDATE SKIP LOCKED` | Selesai |
| Retry backoff + dead letter | Selesai |
| Reclaim job macet > 5 menit | Selesai |
| Cron `/api/cron/tick` + `CRON_SECRET` | Selesai |
| Pembuatan reminder H-1 idempoten | Selesai |
| Kirim reminder via teks / template | Selesai (template butuh approval) |
| Balasan YA / UBAH / BATAL | Selesai |
| Dashboard kesehatan antrean & reminder | Selesai |
| 2FA TOTP untuk admin | Selesai (opsional via env) |
| Sinkronisasi booking dari panel lama | **Belum** (Fase 4) |

---

## 2. Antrean

### 2.1 Siklus job

```
queued ──claim──► running ──sukses──► done
   ▲                 │
   └──retry──────────┘
                     └──attempts habis──► dead
```

- Klaim:
  ```sql
  UPDATE job SET status='running', locked_at=now(), attempts=attempts+1
  WHERE id IN (
    SELECT id FROM job
    WHERE status='queued' AND run_at <= now()
    ORDER BY run_at
    FOR UPDATE SKIP LOCKED
    LIMIT $1
  )
  RETURNING ...;
  ```
- Backoff: 1 menit → 5 menit → 15 menit → 60 menit.
- `dedupe_key` unik mencegah job ganda.
- Job `running` yang lebih dari 5 menit dikembalikan ke `queued` (proses mati).
- Job `dead` terlihat di dashboard; reminder yang dead ditandai `failed`.

### 2.2 Dua jalur pemrosesan

| Jalur | Kapan | Tujuan |
|---|---|---|
| Fast path | Setelah webhook, `after(processJobs(5))` | Balasan cepat |
| Safety net | Cron 5 menit | Menyelamatkan job yang gagal/tertunda |

Webhook tetap menjawab < 1 detik. Jika enqueue gagal, webhook mengembalikan 503 agar Meta retry.

---

## 3. Reminder H-1

### 3.1 Pembuatan

Setiap tick cron:

1. Ambil booking besok (status `pending`/`confirmed`).
2. Buat `reminder` dengan `dedupe_key = h1:{bookingId}`.
3. Enqueue `reminder.send` pada jam `REMINDER_HOUR` (default 10:00 WIB), atau segera jika sudah lewat.

Idempoten: tick berikutnya tidak membuat reminder ganda.

Jika reminder sudah ada tetapi job-nya hilang (mis. enqueue gagal), tick berikutnya membuat job baru dengan `dedupe_key` yang sama.

### 3.2 Pengiriman

| Kondisi | Yang dikirim |
|---|---|
| Window 24 jam terbuka | Teks bebas |
| Window tertutup + `WA_REMINDER_TEMPLATE` | Template utility |
| Window tertutup tanpa template | **Skip** (`TEMPLATE_REQUIRED`), dicatat |

Template menerima 4 parameter:

`{{1}}` nama · `{{2}}` tanggal · `{{3}}` jam · `{{4}}` barber

Contoh isi template yang perlu disetujui Meta:

> Halo {{1}}, besok {{2}} jam {{3}} kamu ada jadwal di BIMS sama {{4}}. Masih jadi? Balas YA / UBAH / BATAL.

### 3.3 Balasan

Saat reminder terkirim, `conversation.state` diubah ke `reminder_confirm` **hanya jika** percakapan sedang idle. Balasan:

| Balasan | Aksi |
|---|---|
| `YA` | Booking ditandai `confirmed` di mirror + `booking_event` |
| `UBAH` | Masuk alur reschedule untuk booking tersebut |
| `BATAL` | Langsung dibatalkan (sesuai yang ditawarkan template) |

**Catatan:** status di Google Sheets tetap `Pending`. Konfirmasi dicatat di Postgres agar tidak merusak panel lama (ADR-015).

---

## 4. Cron

`GET /api/cron/tick` — dijalankan `vercel.json` setiap 5 menit.

```json
{ "crons": [{ "path": "/api/cron/tick", "schedule": "*/5 * * * *" }] }
```

Auth: `Authorization: Bearer $CRON_SECRET`. Tanpa secret → 500; salah → 401.

Setiap tick:

1. Reclaim job macet.
2. Buat reminder H-1.
3. Proses hingga 20 job.
4. Kembalikan statistik antrean.

> Vercel Hobby membatasi cron ke harian. Untuk reminder tepat waktu, pakai Pro atau pemicu eksternal (GitHub Actions/cron-job.org) ke endpoint yang sama.

---

## 5. Dashboard admin

`/admin` sekarang menampilkan:

- Antrean: `queued`, `running`, `dead`.
- Reminder hari ini: terkirim, terjadwal, gagal.
- Inbox human + booking hari ini (dari Fase 2).

---

## 6. 2FA admin

- TOTP SHA-1, 6 digit, 30 detik, window ±1.
- Aktif jika `ADMIN_TOTP_SECRET` (Base32) diset.
- Tanpa secret, perilaku tetap seperti Fase 2 (password saja).
- Verifikasi memakai perbandingan waktu konstan.

---

## 7. Verifikasi

| Pemeriksaan | Hasil |
|---|---|
| `npm test` | **82 test, 12 file — lulus** |
| `npm run typecheck` | lulus |
| `npm run build` | lulus |
| `Code.gs` syntax | valid |
| `/api/cron/tick` tanpa auth | 401 |
| `/api/cron/tick` dengan secret, tanpa DB | 500 (DB belum ada) |
| Login dengan TOTP benar | 303 → `/admin`, sesi 200 |
| Login tanpa kode | 303 → `?error=1` |

Test baru: TOTP (3), backoff antrean (2), reminder text/window (3), balasan reminder di orchestrator (3).

---

## 8. Penyimpangan & batasan

| Hal | Keputusan | Alasan |
|---|---|---|
| Queue | Tabel `job` di Postgres, bukan Vercel Queues | Tanpa dependensi beta; cukup untuk volume pilot. ADR-014. |
| Konfirmasi reminder | Hanya di mirror | Sheet lama tidak punya status "confirmed". ADR-015. |
| Booking dari panel lama | Tidak ikut di-reminder | Belum ada sinkronisasi; perlu `booking.sync` di Fase 4. |
| Status dari panel lama | Tidak tersinkron | Pembatalan/selesai di Sheet tidak tercermin di mirror; reminder bisa tetap terkirim. |
| Template | Harus disetujui Meta | Di luar kendali kode; disiapkan lewat env. |
| Retensi job | Belum dibersihkan | Tambahkan cleanup 30 hari di Fase 4. |

---

## 9. Checklist acceptance Fase 3

- [x] Job persisten dengan retry & dead letter.
- [x] Cron terproteksi.
- [x] Reminder H-1 idempoten.
- [x] Kirim teks/template sesuai window.
- [x] Balasan YA/UBAH/BATAL bekerja.
- [x] Dashboard antrean & reminder.
- [x] 2FA TOTP bisa diaktifkan.
- [ ] Template `reminder_h1` disetujui Meta.
- [ ] Cron berjalan di Vercel Pro.
- [ ] Reminder untuk booking dari panel lama (butuh sync).

---

## 10. Langkah berikutnya (Fase 4)

1. Sinkronisasi booking dari Sheets → mirror (agar booking walk-in dapat reminder).
2. Waitlist otomatis saat slot penuh/batal.
3. Kampanye slot kosong.
4. Cleanup job & reminder.
5. Dashboard retensi (repeat rate).
