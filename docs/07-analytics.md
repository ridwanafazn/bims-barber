# 07 — Analytics

| | |
|---|---|
| Status | Draft v0.1 |
| Pemilik | Product |
| Terakhir diperbarui | 20 Nov 2026 |
| Dokumen terkait | [PRD §3](./02-prd.md) · [TRD](./04-trd.md) |

---

## 1. Tujuan

Membuktikan dua hal dalam 90 hari:

1. Sistem ini mengisi kursi yang tadinya kosong.
2. Sistem ini membuat pelanggan kembali tanpa diingatkan manusia.

Jika salah satu tidak terbukti, proyek harus dihentikan atau dipersempit.

---

## 2. North star & metric tree

**Product north star:** `automated_confirmation_rate` — persentase booking yang terkonfirmasi tanpa intervensi admin.

```
Business outcome
└── Fill rate per barber-hour (+15 pp)
    ├── Demand baru (chat → booking)
    │   ├── conversation_started
    │   ├── booking_created
    │   └── booking_failed (slot penuh)
    ├── Konversi permintaan (waitlist)
    │   ├── waitlist_joined
    │   └── waitlist_converted
    └── Retensi
        ├── repeat_rate_45d
        ├── winback_converted
        └── no_show_rate

Efisiensi
├── automated_confirmation_rate
├── handoff_rate
└── admin_minutes_saved
```

---

## 3. Definisi metrik

| Metrik | Rumus | Sumber |
|---|---|---|
| `fill_rate` | menit barber terisi ÷ menit barber tersedia | `booking` + `barber_schedule` |
| `repeat_rate_45d` | pelanggan dengan ≥2 kunjungan `completed` dalam 45 hari ÷ pelanggan dengan ≥1 kunjungan pada kohort | `booking` |
| `no_show_rate` | `no_show` ÷ (`completed` + `no_show`) | `booking` |
| `automated_confirmation_rate` | booking dibuat via bot & tidak pernah `human` ÷ semua booking via bot | `booking` + `conversation` |
| `handoff_rate` | percakapan `human` ÷ semua percakapan | `conversation` |
| `bot_containment` | 1 − `handoff_rate` | `conversation` |
| `response_p95` | persentil 95 waktu kirim bot setelah pesan masuk | `message` |
| `waitlist_conversion` | `converted` ÷ `offered` | `waitlist_entry` |
| `opt_out_rate` | opt-out ÷ penerima campaign | `consent_log` |
| `admin_minutes_saved` | (estimasi menit/percakapan × percakapan terotomasi) ÷ 60 | asumsi, diukur sebelum-sesudah |

**Aturan:** metrik hanya dihitung dari event server-side. Tidak ada tracking browser untuk pelanggan.

---

## 4. Event taxonomy

| Event | Kapan | Properti |
|---|---|---|
| `conversation_started` | Pesan pertama / sesi baru | `channel`, `is_new_customer` |
| `intent_detected` | Setelah klasifikasi | `intent`, `confidence` |
| `availability_checked` | Tool dipanggil | `service_id`, `barber_id`, `date`, `latency_ms` |
| `slot_offered` | Balasan berisi slot | `count` |
| `booking_started` | Mulai slot filling | `service_id` |
| `booking_created` | Sukses | `booking_id`, `barber_id`, `service_id`, `lead_time_h`, `source` |
| `booking_failed` | Gagal | `reason` (`SLOT_TAKEN`, `BARBER_OFF`, `LOCK_TIMEOUT`) |
| `booking_rescheduled` | Pindah jadwal | `from_h`, `to_h` |
| `booking_cancelled` | Batal | `reason`, `lead_time_h`, `late` |
| `booking_no_show` | Ditandai admin | `grace_min` |
| `reminder_scheduled` | Job dibuat | `kind`, `scheduled_at` |
| `reminder_sent` | Terkirim | `kind`, `template` |
| `reminder_replied` | Balasan | `kind`, `reply` (`YA`, `UBAH`, `BATAL`) |
| `reminder_confirmed` | Pelanggan konfirmasi | `externalId` |
| `reminder_failed` | Job reminder dead | `reminderId`, `error` |
| `waitlist_joined` | Masuk antrean | `barber_id`, `window` |
| `waitlist_offered` | Tawaran dikirim | `expires_in_min` |
| `waitlist_converted` | Jadi booking | `waited_min` |
| `handoff_triggered` | Bot menyerah | `reason`, `confidence` |
| `human_replied` | Admin balas | `admin_id`, `latency_s` |
| `opt_out` | Berhenti marketing | `source` |
| `opt_in` | Mulai marketing | `source` |
| `agent_suggestion` | Shadow mode | `text`, `step` |
| `campaign_sent` | Kampanye | `campaign_id`, `segment` |
| `campaign_converted` | Booking setelah kampanye | `campaign_id`, `hours_since` |
| `confirmation_automated` | Booking selesai tanpa human | `booking_id` |

**Konvensi:** nama event `snake_case`, properti `snake_case`, waktu `occurred_at` UTC, `customer_id` selalu ada bila relevan.

---

## 5. Audit baseline (minggu 1)

Ambil data historis dari panel lama (Sheets) atau ekspor kasir; hitung 5 angka ini **sebelum** pilot:

| # | Pertanyaan | Cara |
|---|---|---|
| 1 | Berapa repeat rate 45 hari? | Kelompokkan booking `Selesai` per pelanggan, urutkan tanggal, cek jarak antar kunjungan |
| 2 | Berapa fill rate per barber? | (jumlah booking × durasi 60 menit) ÷ (jam kerja × hari) |
| 3 | Barber mana yang paling bergantung? | Pangsa booking per barber; jika > 50% satu orang = risiko |
| 4 | Jam mana yang paling kosong? | Heatmap hari × jam |
| 5 | Berapa yang batal / no-show? | Status `Batal` + catatan |

**Output:** satu halaman berisi 5 angka + 3 rekomendasi. Ini juga materi jual ke klien.

> Tanpa durasi layanan di data lama, pakai asumsi 60 menit dan tandai `[ASUMSI]`.

---

## 6. Dashboard

### 6.1 Harian (admin)

- Booking hari ini vs kapasitas.
- Slot kosong hari ini (bisa ditawarkan).
- Percakapan menunggu manusia.
- Reminder terkirim / gagal.

### 6.2 Mingguan (owner)

- Fill rate per barber.
- Booking by source (`whatsapp`, `web`, `walkin`, `admin`).
- `automated_confirmation_rate`.
- No-show & late cancel.
- Waitlist conversion.

### 6.3 Bulanan (bisnis)

- Repeat rate 45 hari (kohort).
- Retensi per barber.
- Kontribusi campaign.
- Estimasi jam admin yang dihemat.

---

## 7. Eksperimen

| ID | Hipotesis | Ukuran | Durasi |
|---|---|---|---|
| E-01 | Reminder jam 10:00 lebih baik dari 16:00 | reply rate | 4 minggu |
| E-02 | "Booking seperti biasa" (1 ketuk) menaikkan repeat | conversion | 4 minggu |
| E-03 | Tawaran waitlist 15 menit vs 30 menit | conversion vs expiry | 4 minggu |
| E-04 | Pesan < 200 karakter menaikkan balasan | reply rate | 2 minggu |

Aturan: satu eksperimen per waktu, minimal 100 percakapan per varian, hentikan jika opt-out naik.

---

## 8. Pelaporan

| Ritme | Audiens | Isi |
|---|---|---|
| Harian | Admin | 4 angka operasional |
| Mingguan | Owner | fill rate, booking, handoff |
| Bulanan | Owner + kita | retensi, dampak, rekomendasi |

Format: satu halaman, grafik minimal, selalu ada "apa yang berubah minggu ini".

---

## 9. Kualitas data

- Booking tanpa `service_id` valid → dikecualikan dari fill rate dan dilaporkan.
- `completed` hanya dari admin (bukan tebakan bot).
- Duplikat `external_id` → rekonsiliasi harian.
- Metrik yang turun > 30% WoW → cek instrumentasi sebelum panik.
