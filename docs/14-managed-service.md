# 14 — Model Managed Service

| | |
|---|---|
| Status | Dipilih: **Managed** |
| Tanggal | 21 Nov 2026 |
| Terkait | [Arsitektur baru](./15-simplified-architecture.md) · [Env setup](./13-env-setup.md) |

---

## 1. Keputusan

BIMS membeli **hasil**, bukan file kode yang ditinggal.

Kita yang menjaga:

- hosting, database, backup, cron, domain;
- token & template WhatsApp;
- katalog & jadwal di Postgres;
- monitoring, insiden, dan laporan bulanan.

Klien tetap memiliki akun bisnis (Meta, Vercel, Neon, domain) dan data. Kita memegang akses admin atas nama mereka.

**Bukan jual putus.** Sistem ini bergantung pada Meta, Vercel, dan Neon. Menyerahkannya tanpa operasi = meninggalkan bom waktu.

---

## 2. Ruang lingkup

### Setup (sekali)

- Audit dan migrasi data pelanggan.
- Landing publik + domain.
- WhatsApp provider (Fonnte; adapter Meta sebagai exit plan): nomor, webhook, token.
- Katalog & jadwal: layanan, barber, jam, libur di Postgres.
- Booking web + bot WhatsApp menulis ke data yang sama.
- Panel owner/cashier/barber + pelatihan per peran.
- Uji 10 booking nyata.
- Baseline metrik: fill rate, repeat rate, no-show.

### Bulanan

- Hosting Vercel + Neon Postgres.
- Monitoring webhook, antrean, reminder, error rate.
- Backup dan uji restore.
- Manajemen token WhatsApp (Fonnte/Meta), template, dan verifikasi.
- Rekap harian/mingguan/bulanan + digest ke owner.
- 1–2 perubahan kecil per bulan.
- Laporan bulanan + review 30 menit.
- Support jam kerja.

### Di luar lingkup

- Biaya percakapan WhatsApp di atas kuota (pass-through).
- Iklan, konten foto/video, produksi campaign besar.
- Fitur baru besar (dikutip terpisah).
- Perangkat keras, internet shop, kasir fisik.

---

## 3. Tanggung jawab

| Area | Klien | Kita |
|---|---|---|
| Akun Meta Business | Pemilik | Admin & operasional |
| Database Postgres | Pemilik data | Backup & migrasi |
| Domain | Pemilik | DNS & SSL |
| Data pelanggan/booking | Pemilik | Custodian, backup, export |
| Kasir & pembukuan | Operasional klien | Tidak diubah |
| Konten & harga | Approve | Implementasi |
| Uptime bot | — | Monitor & perbaiki |
| Template/token | Approve | Ajukan & kelola |

---

## 4. Roadmap

### 0–7 hari — selesaikan fondasi

| # | Kerja | Penanggung |
|---|---|---|
| 1 | Import katalog (selesai) & pelanggan (belum) ke Postgres | Klien + kita |
| 2 | Set env, uji `/booking` end-to-end (selesai) | Kita |
| 3 | `AGENT_MODE=live` (selesai), uji booking via WhatsApp | Kita |
| 4 | Deploy production + webhook production (selesai) | Kita |
| 5 | Permanent System User token (selesai) | Kita |
| 6 | Fonnte device + webhook tersambung (produksi) | Kita |
| 7 | Cron 5 menit (Pro atau cron eksternal) | Kita |
| 8 | Uji reminder H-1 | Kita |
| 9 | Template Meta opsional untuk exit plan | Meta |

**Exit:** satu booking nyata lewat web/WhatsApp, tercatat di Postgres, dan reminder terkirim.

### Minggu 2–4 — pilot

- 10 booking nyata tanpa admin.
- Pelatihan admin: inbox, ambil alih, kembalikan ke bot.
- Audit katalog & harga bersama klien.
- Monitoring harian; perbaikan cepat.
- Baseline 5 metrik.

**Exit:** bot menangani mayoritas chat; tidak ada double booking; admin bisa takeover < 60 detik.

### Bulan 2–3 — stabilkan

- Waitlist otomatis saat slot batal.
- Reminder repeat berbasis interval.
- Dashboard retensi.
- Laporan bulanan pertama.
- Review biaya WhatsApp dan kuota.

**Exit:** laporan menunjukkan dampak (fill rate/repeat), bukan hanya uptime.

### Bulan 3+ — perpanjang atau scale

- Perpanjang managed service.
- Tambah barber/cabang.
- Loyalty/kampanye.
- Atau exit terencana.

---

## 5. Struktur komersial (usulan)

Angka ini **contoh**; validasi dengan biaya aktual dan daya beli shop.

| Item | Rentang |
|---|---|
| Setup (landing, web booking, WhatsApp, migrasi, training) | Rp 4–6 juta |
| Managed bulanan | Rp 1,5–2,5 juta |
| Biaya percakapan WhatsApp | pass-through, cap disepakati |
| Perubahan besar | quoted |

Catatan:

- Infrastruktur saja (Vercel Pro, Neon, domain, WhatsApp) bisa Rp 700 ribu–1 juta/bulan. Fee di bawah itu tidak menutup operasi.
- Jangan menjual managed di bawah biaya hanya untuk menang. Kalau klien tidak sanggup, turunkan scope (landing + WA link), bukan harga.
- Pilot 3 bulan, lalu kontrak 12 bulan atau rolling dengan notice 30 hari.
- Kenaikan harga tahunan mengikuti biaya vendor.

---

## 6. SLA & operasi

| Hal | Target |
|---|---|
| Jam support | 09.00–18.00 WIB, Senin–Sabtu |
| Insiden kritis (bot mati, booking hilang) | respons 2 jam kerja, perbaikan 4 jam |
| Non-kritis | 1 hari kerja |
| Uptime bot | 99,5% jam buka; exclude outage Meta/Google |
| Backup | PITR Neon + export bulanan |
| Restore test | 1× per kuartal |
| Rotasi secret | 90 hari |
| Laporan | bulanan + review 30 menit |

Insiden yang perlu diberitahukan segera: webhook mati, token expired, template ditolak, database/katalog error, antrean dead > 0.

---

## 7. Monitoring

- `/api/health` setiap 5 menit.
- Alert ke WhatsApp/email kita jika:
  - webhook non-200 > 1%;
  - job dead > 0;
  - reminder gagal > 3%;
  - database error;
  - antrean menumpuk > 10.
- Dashboard admin: antrean, reminder, booking hari ini.
- Log tanpa PII.

---

## 8. Laporan bulanan

- Booking via WhatsApp vs panel.
- Automated confirmation rate.
- Fill rate per barber-hour.
- Repeat rate 45 hari.
- No-show/late cancel.
- Reminder terkirim/dibalas.
- Handoff rate & response time.
- Biaya WhatsApp & rekomendasi.

Satu halaman + 30 menit review. Tidak ada laporan 30 halaman.

---

## 9. Exit plan

Jika klien berhenti:

1. Notice 30 hari.
2. Export pelanggan, booking, percakapan, consent (CSV/JSON).
3. Transfer domain & akun yang dipegang kita.
4. Revoke akses agensi.
5. Bot dimatikan; landing tetap (jika sudah dibayar).
6. Wind-down 30 hari untuk pertanyaan.

Tidak ada data hostage. Tidak ada kode yang dikunci.

---

## 10. Risiko managed

| Risiko | Mitigasi |
|---|---|
| Token Meta expired | Permanent token + rotasi + alert |
| Template ditolak | Template cadangan + teks dalam window |
| Data katalog berubah | Validasi + audit + backup |
| Hobby cron | Cron eksternal 5 menit |
| Key person | Runbook, dokumentasi, akses bersama |
| Biaya WhatsApp naik | Cap + review kuartalan |
| Klien tidak adopsi | Training + SOP + metrik adoption |

---

## 11. Langkah berikutnya (sekarang)

1. Import data pelanggan dan isi harga layanan.
2. Uji booking WhatsApp pertama dengan katalog DB.
3. Pasang cron eksternal 5 menit; uji reminder H-1 setelah template disetujui.
4. Domain BIMS (opsional untuk pilot).
5. Pilot 30 hari.
