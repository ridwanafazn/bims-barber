# 03 — ERD: BIMS Front Desk

| | |
|---|---|
| Status | Draft v0.2 — Postgres sumber kebenaran |
| Pemilik | Engineering / Data |
| Terakhir diperbarui | 21 Nov 2026 |
| Dokumen terkait | [PRD](./02-prd.md) · [TRD](./04-trd.md) · [Arsitektur baru](./15-simplified-architecture.md) · [Security](./06-security-privacy.md) |

---

## 1. Prinsip data

1. **Postgres adalah sumber kebenaran** untuk booking, pelanggan, katalog, jadwal, dan antrean.
2. **Tidak ada sinkronisasi dua arah.** Kasir/pembukuan lama tetap berjalan terpisah dan tidak menulis ke tabel booking.
3. **Web dan WhatsApp menulis ke tabel yang sama.** Satu slot hanya bisa dimiliki satu booking.
4. Semua waktu disimpan `timestamptz` (UTC), ditampilkan `Asia/Jakarta`.
5. Uang disimpan sebagai `integer` rupiah (tanpa desimal).
6. Nomor telepon disimpan E.164 (`62812...`), unik.

---

## 2. Diagram relasi

```mermaid
erDiagram
    customer ||--o{ booking : "membuat"
    customer ||--o{ conversation : "memiliki"
    customer ||--o{ waitlist_entry : "mengantri"
    customer ||--o{ consent_log : "memberi"
    customer ||--o{ campaign_recipient : "menerima"
    customer ||--o{ analytics_event : "menghasilkan"
    conversation ||--o{ message : "berisi"
    barber ||--o{ booking : "melayani"
    barber ||--o{ barber_schedule : "memiliki"
    barber ||--o{ waitlist_entry : "diminta"
    barber ||--o{ schedule_block : "diblokir"
    admin_user ||--o{ schedule_block : "membuat"
    service ||--o{ booking : "dipilih"
    booking ||--o{ reminder : "memicu"
    booking ||--o{ booking_event : "mencatat"
    booking ||--o| payment : "dibayar"
    admin_user ||--o{ payment : "mencatat"
    admin_user ||--o{ cash_close : "menutup"
    campaign ||--o{ campaign_recipient : "dikirim ke"
    admin_user ||--o{ audit_log : "melakukan"

    customer {
        uuid id PK
        text wa_number UK
        text wa_profile_name
        text display_name
        uuid preferred_barber_id FK
        text external_customer_id "ID pelanggan lama (opsional)"
        timestamptz first_seen_at
        timestamptz last_visit_at
        timestamptz last_inbound_at
        boolean marketing_opt_in
        timestamptz opted_out_at
        text password_hash "nullable; akun opsional"
        timestamptz last_login_at
        text notes "catatan staf"
        text status "active|blocked|deleted"
    }

    barber {
        uuid id PK
        text external_id UK
        text name
        text photo_url
        boolean active
        text commission_type
        integer commission_value
    }

    barber_schedule {
        uuid id PK
        uuid barber_id FK
        smallint day_of_week "0=Minggu"
        boolean is_off
        time start_time
        time end_time
    }

    shop_hours {
        smallint day_of_week PK
        boolean is_closed
        time open_time
        time close_time
    }

    schedule_block {
        uuid id PK
        uuid barber_id FK "null = seluruh shop"
        timestamptz start_at
        timestamptz end_at
        text reason
        uuid created_by FK
        timestamptz created_at
    }

    service {
        uuid id PK
        text external_id UK
        text name
        integer duration_min
        integer price
        integer promo_price
        integer[] promo_days "0=Minggu"
        time promo_start_time
        time promo_end_time
        boolean active
    }

    booking {
        uuid id PK
        text external_id UK "BK..."
        uuid customer_id FK
        uuid barber_id FK
        uuid service_id FK
        timestamptz start_at
        timestamptz end_at
        timestamptz blocked_until "end + buffer"
        integer price_snapshot
        text status "pending|confirmed|completed|cancelled|no_show"
        text source "whatsapp|web|walkin|admin"
        text note
        text idempotency_key UK
        timestamptz created_at
        timestamptz updated_at
    }

    booking_event {
        uuid id PK
        uuid booking_id FK
        text type "created|confirmed|rescheduled|cancelled|no_show"
        text actor "bot|admin|customer|system"
        jsonb payload
        timestamptz created_at
    }

    conversation {
        uuid id PK
        uuid customer_id FK
        text wa_thread_id
        text status "bot|human|closed"
        jsonb state "slot filling"
        uuid assigned_admin_id FK
        timestamptz last_message_at
        timestamptz window_expires_at "24h Meta window"
    }

    message {
        uuid id PK
        uuid conversation_id FK
        text wa_message_id UK
        text direction "in|out"
        text type "text|image|template|interactive"
        text body
        text template_name
        text status "queued|sent|delivered|read|failed"
        text error
        timestamptz created_at
    }

    reminder {
        uuid id PK
        uuid booking_id FK
        uuid customer_id FK
        text kind "h_minus_1|post_visit|winback|waitlist"
        timestamptz scheduled_at
        timestamptz sent_at
        text status "scheduled|sent|skipped|failed|cancelled"
        text template_name
        text dedupe_key UK
    }

    payment {
        uuid id PK
        uuid booking_id FK "unik"
        integer amount
        text method "cash|qris"
        text status "paid|refunded"
        integer commission_amount
        integer refunded_amount
        uuid recorded_by FK
        timestamptz paid_at
    }

    cash_close {
        uuid id PK
        date business_date UK
        integer expected_cash
        integer counted_cash
        integer variance
        uuid closed_by FK
        timestamptz closed_at
    }

    waitlist_entry {
        uuid id PK
        uuid customer_id FK
        uuid barber_id FK
        uuid service_id FK
        date desired_date
        time window_from
        time window_to
        text status "waiting|offered|converted|expired|cancelled"
        timestamptz offered_at
        timestamptz expires_at
    }

    campaign {
        uuid id PK
        text name
        text template_name
        jsonb segment
        timestamptz scheduled_at
        text status "draft|scheduled|sending|done"
    }

    campaign_recipient {
        uuid id PK
        uuid campaign_id FK
        uuid customer_id FK
        text status "queued|sent|failed|converted"
        timestamptz sent_at
    }

    consent_log {
        uuid id PK
        uuid customer_id FK
        text kind "marketing|transactional"
        boolean granted
        text source "whatsapp|web|admin"
        timestamptz created_at
    }

    analytics_event {
        uuid id PK
        text name
        uuid customer_id FK
        uuid booking_id FK
        jsonb props
        timestamptz occurred_at
    }

    admin_user {
        uuid id PK
        text email "nullable"
        text username UK
        text name
        text phone UK
        uuid barber_id FK
        text role "owner|cashier|barber"
        boolean active
        text password_hash
        text totp_secret
        boolean totp_enabled
        timestamptz last_login_at
        timestamptz updated_at
    }

    audit_log {
        uuid id PK
        uuid admin_user_id FK
        text actor_role
        text actor_label
        text action
        text entity
        text entity_id
        jsonb diff
        timestamptz created_at
    }

    inbound_event {
        uuid id PK
        text wa_message_id UK
        jsonb payload
        timestamptz received_at
        timestamptz processed_at
    }

    job {
        uuid id PK
        text type
        jsonb payload
        text status "queued|running|done|dead"
        integer attempts
        integer max_attempts
        timestamptz run_at
        timestamptz locked_at
        text locked_by
        text last_error
        text dedupe_key UK
        timestamptz created_at
        timestamptz updated_at
    }
```

---

## 3. Catatan per tabel

### customer

- `wa_number` unik — identitas utama. Tidak ada password.
- `display_name` diisi dari profil WhatsApp atau saat booking; **jangan wajibkan alamat** (PRD: kurangi friksi).
- `preferred_barber_id` dipakai untuk "seperti biasa".
- `last_visit_at` = booking `completed` terakhir; dasar perhitungan repeat.
- `status = deleted` → anonymize PII, pertahankan ID untuk audit.

### booking

- `external_id` dibuat aplikasi (`BK...`), unik. Menjadi kode booking yang ditampilkan ke pelanggan.
- `blocked_until = end_at + buffer` — dihitung aplikasi, **bukan** kolom generated, agar buffer bisa berubah tanpa migrasi.
- `price_snapshot` menyimpan harga saat booking; harga katalog bisa berubah.
- `idempotency_key` unik — mencegah double submit dari retry webhook.
- **Anti-overlap dijamin database**, bukan hanya aplikasi:

```sql
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE booking
  ADD CONSTRAINT booking_no_overlap
  EXCLUDE USING gist (
    barber_id WITH =,
    tstzrange(start_at, blocked_until) WITH &&
  )
  WHERE (status IN ('pending', 'confirmed'));
```

- Index: `(barber_id, start_at)`, `(customer_id, start_at desc)`, `(status, start_at)`.

### conversation

- Satu percakapan aktif per pelanggan:

```sql
CREATE UNIQUE INDEX conversation_one_open
  ON conversation (customer_id)
  WHERE status <> 'closed';
```

- `window_expires_at` = `last_inbound_at + 24 jam`. Di luar window, hanya template yang boleh dikirim (kebijakan Meta).
- `state` menyimpan slot filling (`{service_id, barber_id, date, time, step}`) agar percakapan bisa dilanjutkan.

### message

- `wa_message_id` unik — kunci dedupe.
- `body` disimpan untuk audit & konteks agent. Batas retensi 24 bulan.
- Pesan keluar yang gagal **tidak** dihapus; status `failed` + `error`.

### reminder

- `dedupe_key` unik, contoh: `h1:{booking_id}` atau `winback:{customer_id}:{YYYY-MM}`.
- `kind = h_minus_1` wajib template utility (di luar 24 jam window).

### waitlist_entry

- Satu tawaran aktif per slot; `expires_at` default 15 menit.
- Konversi membuat `booking` dan menandai entry `converted` dalam satu transaksi.

### inbound_event

- Menyimpan payload mentah webhook untuk replay & debugging.
- Retensi 30 hari, lalu dihapus.

### job

Antrean persisten untuk pemrosesan pesan dan reminder.

- Klaim job memakai `FOR UPDATE SKIP LOCKED`; satu job hanya diproses satu worker.
- `dedupe_key` unik mencegah job ganda.
- `attempts` dinaikkan saat klaim; jika `attempts >= max_attempts` → status `dead`.
- Job `running` yang lebih dari 5 menit dikembalikan ke `queued` oleh tick berikutnya.
- Belum ada pembersihan otomatis untuk job `done`/`dead`; tambahkan retensi 30 hari di Fase 4.

---

## 4. Enum & status

| Domain | Nilai | Catatan |
|---|---|---|
| Booking | `pending` → `confirmed` → `completed` | `cancelled`, `no_show` dari state mana pun |
| Percakapan | `bot`, `human`, `closed` | `human` = bot diam |
| Reminder | `scheduled`, `sent`, `skipped`, `failed`, `cancelled` | `skipped` jika booking sudah batal |
| Waitlist | `waiting`, `offered`, `converted`, `expired`, `cancelled` | — |
| Job | `queued` → `running` → `done` | `dead` jika attempt habis; reclaim setelah 5 menit |

---

## 5. Sumber data per tabel

| Data | Tabel | Ditulis oleh |
|---|---|---|
| Layanan & harga | `service` | Seed / admin managed (SQL) |
| Barber & jadwal | `barber`, `barber_schedule` | Seed / admin managed (SQL) |
| Jam toko | `shop_hours` | Seed / admin managed (SQL) |
| Pelanggan | `customer` | Booking web, bot WhatsApp |
| Booking | `booking`, `booking_event` | Booking web, bot WhatsApp, admin |
| Percakapan | `conversation`, `message` | Webhook WhatsApp, admin |
| Reminder | `reminder` | Cron H-1 |
| Antrean | `job` | Webhook, cron |
| Audit | `audit_log` | Admin |

Tidak ada tabel mirror. Tidak ada penulisan dari Sheets.

---

## 6. Penulisan data

| Aksi | Jalur | Idempotensi |
|---|---|---|
| Booking baru (web) | `POST /api/booking` → `createBooking` | `idempotency_key` |
| Booking baru (WhatsApp) | Webhook → job → bot → `createBooking` | `wa_message_id` + `idempotency_key` |
| Reschedule / cancel | Bot atau `/api/booking/cancel` | Transaksi + status check |
| Konfirmasi reminder | Bot (`YA`) → `booking.status = confirmed` | `booking_event` |
| Katalog | Seed / SQL | `external_id` unik |

**Anti-double-booking** dijaga constraint `booking_no_overlap`, bukan hanya pengecekan aplikasi. Jika dua kanal mencoba slot yang sama, satu transaksi gagal dan mendapat pesan `SLOT_TAKEN`.

---

## 7. Retensi & privasi

| Data | Retensi | Perlakuan |
|---|---|---|
| `message.body` | 24 bulan | Anonimisasi jika pelanggan dihapus |
| `inbound_event.payload` | 30 hari | Hard delete |
| `analytics_event` | 24 bulan | Agregasi setelah 12 bulan |
| `customer` | Selama aktif + 24 bulan | Soft delete → anonymize |
| `audit_log` | 36 bulan | Immutable |

Detail kewajiban: [Security & Privacy](./06-security-privacy.md).

---

## 8. Keputusan yang belum final

| # | Pertanyaan | Status |
|---|---|---|
| D-01 | PG sebagai mirror vs sumber kebenaran | Selesai — ADR-016: PG sumber kebenaran |
| D-02 | Booking ditulis via Apps Script vs langsung Sheets API | Selesai — bridge dihapus |
| D-03 | Perlu `outbox` terpisah untuk pengiriman pesan? | Terjawab — antrean `job` di Postgres (ADR-014) |
| D-04 | Partisi `analytics_event` sejak awal? | Belum |

---

## 9. Skema Fase 2–4

Fase 2–4 sudah dimigrasi.

| Kebutuhan | Status | Skema |
|---|---|---|
| Akun staf | **Sudah** | `admin_user` diperluas: `username`, `name`, `phone`, `barber_id`, role `cashier`, `password_hash`, `totp_secret`, `totp_enabled`, `updated_at` |
| Akun customer | **Sudah** | Kolom `password_hash`, `last_login_at` di `customer` |
| Sesi | **Sudah** | Cookie HMAC `bims_session` (tanpa tabel sesi) |
| Audit aktor | **Sudah** | `audit_log.admin_user_id` + `actor_role` + `actor_label` |
| Pembayaran | **Sudah** | `payment` (booking_id unik, amount, method, status, commission_amount, refunded_amount, recorded_by, paid_at) |
| Komisi | **Sudah** | `payment.commission_amount` dihitung dari `barber.commission_type/value` |
| Tutup kas | **Sudah** | `cash_close` (business_date unik, expected, counted, variance) |
| Promo hari/jam | **Sudah** | `service.promo_days`, `promo_start_time`, `promo_end_time` |
| Blokir jadwal | **Sudah** | `schedule_block` |
| Catatan pelanggan | **Sudah** | `customer.notes` |

Aturan: migrasi baru harus memperbarui ERD ini dan punya ADR jika mengubah keputusan.
