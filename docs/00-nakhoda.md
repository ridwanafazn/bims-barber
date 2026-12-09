# 00 — Nakhoda Pengembangan

| | |
|---|---|
| Status | **Living — 8 fase (0–7)** |
| Pemilik | Product + Engineering |
| Terakhir diperbarui | 10 Des 2026 |
| Menggantikan | Urutan fase di `docs/08-tasks.md` (arsip) |
| Dokumen terkait | [PRD](./02-prd.md) · [ERD](./03-erd.md) · [Arsitektur](./15-simplified-architecture.md) · [ADR](./09-decisions.md) · [Managed service](./14-managed-service.md) |

> **Cara pakai:** baca dokumen ini sebelum memulai pekerjaan baru. Satu fase hanya boleh dimulai setelah gate fase sebelumnya lulus. Kalau ada ide di luar fase, tulis di backlog — jangan langsung dikerjakan.

> **Disepakati 21 Nov 2026:** [16 — Peran, Rekap, Responsif, Channel](./16-peran-rekap-channel.md) menetapkan peran owner/cashier/barber/customer, rekap + digest WA, Fonnte, dan roadmap **8 fase**. Dokumen ini sudah mengikuti keputusan tersebut.

---

## 1. North Star

**Setiap pelanggan bisa melihat slot dan harga yang nyata, booking tanpa akun, dan datang tanpa kejutan. Setiap barber tahu jadwalnya. Setiap kasir bisa menutup hari tanpa rekap manual. Pemilik melihat angka yang sama dengan yang dilihat pelanggan.**

Lima prinsip yang tidak boleh dilanggar:

1. **Transparan, bukan pintar-pintaran.** Harga, durasi, slot, dan status ditampilkan apa adanya. Slot penuh tetap terlihat dan tidak bisa diklik. Tidak ada scarcity palsu, tidak ada biaya tersembunyi.
2. **Satu sumber kebenaran.** Booking, pelanggan, katalog, dan jadwal hidup di Postgres. Tidak ada bridge dua arah, tidak ada mirror.
3. **Tanpa AI/LLM.** Tidak ada rekomendasi potongan rambut, image analysis, atau chatbot generatif. Bot WhatsApp hanya aturan dan state machine. Kalau tidak paham, handoff ke manusia.
4. **Cepat dan ringan.** Server-first, JavaScript minimal, tanpa framework UI berat. Target mobile 3G/4G tetap enak dipakai.
5. **Bisnis dulu, teknologi kemudian.** Setiap fitur harus menjawab salah satu dari: pelanggan lebih mudah booking, barber lebih jelas jadwalnya, kasir lebih cepat tutup buku, atau pemilik lebih tahu kebenaran.

**Sudah dikunci (jangan dibuka lagi tanpa ADR baru):**

- Postgres sumber kebenaran booking, pelanggan, dan katalog.
- Tanpa Apps Script, tanpa bridge dua arah, tanpa mirror.
- Tanpa AI/LLM dan tanpa rekomendasi potongan rambut.
- Web dan WhatsApp adalah dua pintu booking; slotnya satu.
- Slot per jam 09.00–18.00; toko buka 09.00–19.00.
- Slot penuh tetap terlihat, diberi warna, dan `disabled`.
- Dua barber: Alin (libur Kamis) dan Krisman.
- Booking tanpa akun tetap bisa; akun customer **opsional** (nomor + password).
- Peran staf: `owner`, `cashier`, `barber`; tidak ada label “admin”.
- Channel WhatsApp: **Fonnte** di belakang adapter, best-effort; Meta tetap sebagai exit plan.
- Rekap: in-app + CSV + print + digest WhatsApp; revenue cash basis.

---

## 2. Definisi “full service” yang kita bangun

Bukan SaaS multi-cabang. Bukan POS lengkap. Ini **sistem operasional satu barbershop**:

| Area | Yang masuk | Yang tidak masuk |
|---|---|---|
| Booking | Web, WhatsApp, walk-in, reschedule, cancel, waitlist | Akun pelanggan, password, membership |
| Katalog | Layanan, durasi, harga, promo berbasis hari/jam, barber, jam toko, libur | Inventory, payroll, multi-cabang |
| Operasional | Agenda harian, check-in, completed, no-show, catatan pelanggan | CRM rumit, tiket support |
| Kasir | Pembayaran manual (cash/QRIS), rekap harian, komisi barber, export | Payment gateway, printer thermal, akuntansi penuh |
| Komunikasi | Reminder H-1, konfirmasi, handoff, opt-in | Broadcast massal, kampanye berbayar |
| Laporan | Fill rate, no-show, repeat, revenue per barber, export CSV | BI dashboard, data warehouse |
| Keamanan | Password + TOTP, signature webhook, rate limit, audit, backup | SSO enterprise, RBAC kompleks |

**Gratisan yang realistis:** biaya infrastruktur dibuat mendekati nol selama masih dalam kuota free tier. Yang tetap berbayar: percakapan WhatsApp produksi, domain kustom (opsional), dan kemungkinan Vercel Pro untuk kepatuhan komersial. **Jasa managed service tetap berbayar** — jangan campur “gratis infrastruktur” dengan “gratis jasa”.

---

## 3. Peran dan kebutuhan

| Peran | Pertanyaan utama | Yang harus ada | Metrik |
|---|---|---|---|
| **Pelanggan** | “Jam berapa kosong? Harganya berapa? Bisa batal?” | Slot nyata, harga, kode booking, kelola tanpa akun, reminder | Conversion, cancellation rate |
| **Barber** | “Hari ini siapa saja? Jam berapa?” | Agenda harian, layanan, catatan, status, estimasi komisi | Idle time, utilisasi |
| **Kasir** | “Siapa yang sudah bayar? Berapa uang hari ini?” | Daftar hari ini, check-in, payment, rekap, export | Cash variance, waktu tutup |
| **Pemilik** | “Kursi terisi? Barber mana yang sibuk? No-show berapa?” | Dashboard ringkas, laporan, harga/promo, audit | Fill rate, no-show, repeat, revenue |
| **Kita (agency)** | “Apa yang dikerjakan sekarang? Kapan selesai?” | Fase, gate, metrik, dokumentasi | On-time delivery, uptime |

---

## 4. Arsitektur target

```mermaid
flowchart LR
  C[Pelanggan] -->|web| W[Next.js]
  C -->|WhatsApp| M[Meta Cloud API]
  M -->|webhook| W
  A[Owner / Kasir] --> W
  B[Barber] --> W
  W --> DB[(Postgres Neon)]
  CRON[Cron] --> W
  W -->|reminder / konfirmasi| M
```

| Komponen | Peran | Batasan |
|---|---|---|
| Next.js di Vercel | Web, API, panel staf, webhook | Server-first, JS minimal |
| Postgres (Neon) | Sumber kebenaran | Constraint anti-double-booking |
| WhatsApp Cloud API | Chat, konfirmasi, reminder | Biaya per percakapan produksi |
| Cron | Reminder, antrean, reclaim | Hobby harian; 5 menit via cron eksternal |
| Bot deterministik | FAQ, slot filling, booking | Tanpa LLM, handoff jika gagal |

### Prinsip UI/UX

- **Mobile-first 360 px.** Staf dan pelanggan banyak di HP; desktop adalah bonus.
- **Satu aksi utama per layar.** Booking: pilih → pilih → konfirmasi. Tidak ada wizard bercabang.
- **Transparansi di atas segalanya.** Harga, durasi, slot, status, dan konsekuensi batal terlihat sebelum tombol ditekan.
- **Animasi hanya untuk umpan balik.** Durasi < 150 ms, hormati `prefers-reduced-motion`; tidak ada animasi dekoratif.
- **Aksesibel:** kontras AA, focus ring jelas, bisa keyboard, label form benar, error dekat field.
- **State lengkap:** loading skeleton, empty state, error yang bisa ditindaklanjuti, sukses yang jelas.
- **Tanpa modal berlapis, tanpa onboarding, tanpa cookie banner bertele-tele.**
- **Design token, bukan warna acak.** Semua warna, radius, dan spacing dari `globals.css`/design system.

---

## 5. Peta fase — **8 fase (0–7)**

| Fase | Nama | Status | Hasil utama | Gate |
|---|---|---|---|---|
| **0** | Fondasi & keputusan | **Selesai** | Stack, DB, deployment, desain, docs | Production hidup, health check |
| **1** | Booking transparan | **Selesai** | Web + WA booking, slot per jam, slot penuh disabled, 2 barber | Pelanggan bisa booking & kelola; 0 double booking |
| **2** | Peran, akun & channel | **Selesai*** | Owner, cashier, barber, customer opsional, audit, TOTP, adapter Fonnte | Setiap peran hanya akses yang benar; guest booking tetap; Fonnte lulus staging |
| **3** | Operasional harian | **Selesai** | Walk-in, agenda, status, riwayat pelanggan, promo window, blokir, export | 7 hari semua booking masuk satu sistem |
| **4** | Kasir & rekap | **Selesai*** | Payment, rekap harian/mingguan/bulanan, komisi, tutup kas, CSV/print, digest WA | Kasir tutup hari tanpa selisih |
| **5** | Retensi tanpa gimmick | **Berikutnya** | Waitlist, repeat booking, laporan retensi | Slot batal terisi; repeat terukur |
| **6** | Performa, keamanan, keandalan | Belum | Budget performa, hardening, backup, monitor | Lighthouse ≥ 95, restore teruji |
| **7** | Pilot & serah terima | Belum | 30 hari pilot, training, SOP, evaluasi | Sign-off pemilik, keputusan lanjut |

**Aturan gerbang:** belum boleh mulai fase berikutnya sebelum gate fase sekarang lulus, kecuali ada perbaikan keamanan atau blocker produksi. Pengecualian dicatat di dokumen ini.

**\*Fase 2:** kode selesai dan sudah live. Yang tersisa hanya operasional: owner & kasir mengaktifkan 2FA lewat `/security`, dan Fonnte baru aktif setelah token/nomor disiapkan (`WA_PROVIDER=fonnte`).

**\*Fase 4:** pembayaran, rekap, komisi, dan tutup kas sudah live. Digest WhatsApp butuh `ADMIN_WA_NUMBER`.

**Keputusan 8 Des 2026 (sederhanakan):** Meta WhatsApp **tidak dipakai**; Fonnte adalah satu-satunya channel (terhubung, tes kirim dan digest lulus di lokal). **Fase 5 dan 6 ditunda** sampai ada kebutuhan nyata; acuannya booking lama yang sederhana (nomor WA → pilih → selesai). Sisa kerja hanya tahap A–G:

| Tahap | Isi | Status |
|---|---|---|
| A | Fonnte aktif (token, secret, tes kirim) | **Selesai** (env production, deploy, webhook terpasang 8 Des 2026) |
| B | Digest WA admin (`ADMIN_WA_NUMBER`) | **Selesai** (uji kirim lokal; cron production 20.00 WIB) |
| C | 2FA owner & kasir di `/security` | Opsional, oleh pemilik |
| D | Pindah data dari sistem lama (Apps Script) | Belum, bila masih perlu |
| E | Ganti iframe Blogspot ke `/booking` baru | Belum |
| F | 10 booking nyata | Belum |
| G | Pilot, SOP singkat, evaluasi | Belum |

**Estimasi kasar (internal, bukan janji):** Fase 2–4 masing-masing 1–2 minggu kerja fokus; Fase 5–6 masing-masing sekitar 1 minggu; Fase 7 adalah pilot 30 hari. Tanggal pasti ditentukan setelah scope fase disepakati.

---

## 6. Detail fase

### Fase 0 — Fondasi & keputusan `SELESAI`

**Tujuan:** memastikan arah, stack, dan lingkungan tidak berubah-ubah.

- Discovery, PRD, ERD, TRD, design system, security, analytics.
- Keputusan: Postgres sumber kebenaran, tanpa Apps Script, tanpa AI, web + WhatsApp.
- Neon + Vercel + environment + migrasi 19 tabel + constraint anti-overlap.
- Landing, status page, login staf, design token, font.
- Production live dan health check.

**Gate:** `ok: true` di `/api/health`; tidak ada dependensi Apps Script/AI di kode.

---

### Fase 1 — Booking transparan `SELESAI`

**Tujuan:** pelanggan bisa melihat slot nyata dan booking tanpa akun.

- `/booking`: pilih layanan, barber, tanggal, slot per jam **09.00–18.00**.
- Slot penuh tetap tampil, warna berbeda, label **“Penuh”**, `disabled`.
- Slot lewat label **“Lewat”**, juga disabled.
- Dua barber: **Alin** (libur Kamis) dan **Krisman**.
- `/booking/manage`: cari dengan kode + nomor, batalkan.
- WhatsApp bot: FAQ, booking, reschedule, cancel, handoff.
- Reminder H-1, antrean job, inbox staf.
- Constraint `booking_no_overlap` mencegah double booking.

**Gate:** booking web end-to-end lulus; WhatsApp inbound diproses; 82 test lulus; production sehat.

---

### Fase 2 — Peran, akun & channel `SELESAI*`

**Tujuan:** setiap orang masuk ke jalur yang benar. Booking tanpa akun tetap jalan; akun adalah kemudahan, bukan syarat.

**Scope:**

1. **Empat peran:** `owner`, `cashier`, `barber`, `customer`. Tidak ada label “admin”.
2. **Auth staf:** username/nomor + password; TOTP wajib owner & kasir, dianjurkan barber; sesi 8 jam.
3. **Customer opsional:** nomor + password; guest booking tetap; guest booking bisa diklaim dengan kode.
4. **Halaman per peran:** owner (katalog/user/laporan), cashier (operasional), barber (agenda sendiri), customer (riwayat sendiri).
5. **Permission guard di server**, bukan hanya menyembunyikan menu.
6. **Audit actor:** `audit_log.actor_user_id` terisi; aksi sensitif tercatat.
7. **Migrasi (selesai):** `ADMIN_PASSWORD` menjadi bootstrap owner; akun staf dibuat lewat owner; password lama dirotasi.
8. **Rate limit login**, password hashing (scrypt/argon2), logout semua sesi saat rotasi.
9. **Layout responsif** untuk halaman owner/cashier/barber/customer.
10. **Adapter channel WhatsApp:** `WA_PROVIDER` + adapter Fonnte/Meta; Fonnte diuji di staging, produksi tetap Meta sampai lulus.

**Gate:**

- Owner, cashier, dan barber bisa login; role yang salah ditolak di server.
- Guest booking tetap berjalan tanpa akun.
- Customer bisa daftar/login dengan nomor + password; hanya melihat booking miliknya.
- Audit mencatat aktor dan aksi.
- TOTP owner/cashier aktif; tidak ada password bersama.
- Fonnte bisa mengirim/menerima di staging tanpa mengubah data booking.
- Demo ke pemilik: owner mengatur katalog, kasir membuka operasional, barber melihat agenda.

**Hasil implementasi (21 Nov 2026):** login multi-peran, `/owner`, `/cashier`, `/barber`, `/account`, `/security`, audit actor, owner bisa membuat akun staf & mengedit katalog, customer account opsional, TOTP setup, adapter `WA_PROVIDER` + Fonnte. 95 test lulus. Production memakai Meta sampai token Fonnte disiapkan.

---

### Fase 3 — Operasional harian `SELESAI`

**Tujuan:** semua booking — web, WhatsApp, dan walk-in — masuk ke satu sistem. Kasir tidak perlu membuka aplikasi lama hanya untuk booking.

**Scope:**

1. **Walk-in & create booking.** Kasir/owner bisa menambah pelanggan yang datang langsung, memilih barber/slot, dan mencatat sumber `walkin`.
2. **Agenda harian.** Satu layar: jam, pelanggan, layanan, barber, status, catatan. Filter per barber.
3. **Status flow.** `pending → confirmed → completed` / `cancelled` / `no_show`, dengan tombol cepat dan audit event.
4. **Riwayat pelanggan.** Cari berdasarkan nomor; tampilkan kunjungan terakhir, layanan favorit, catatan, dan total kunjungan.
5. **Barber view.** Agenda read-only per barber untuk hari ini + besok, plus estimasi komisi setelah Fase 4.
6. **Promo window.** Promo berbasis hari/jam (contoh: Cukur X Hairmask Senin–Kamis 09.00–14.00) tanpa mengubah harga dasar.
7. **Export harian.** CSV booking untuk rekonsiliasi dengan kasir/Sheets lama.
8. **Blokir jadwal.** Barber/shop block untuk istirahat, acara, atau libur khusus.

**Gate:**

- 7 hari berturut-turut, **100% booking** (web, WA, walk-in) tercatat di sistem baru.
- 0 double booking.
- Kasir bisa menjalankan satu hari penuh tanpa membuka aplikasi booking lama.
- Export harian cocok dengan catatan kasir.
- Demo ke pemilik: agenda, walk-in, riwayat, promo.

**Hasil implementasi (21 Nov 2026):** walk-in lewat `/cashier/new`, agenda + status flow di `/cashier`, riwayat & catatan pelanggan di `/cashier/customers/[id]`, promo hari/jam di katalog, blokir jadwal di `/owner/blocks`, export CSV `/api/staff/export/bookings`, animasi status + toast + pending state. 105 test lulus.

---

### Fase 4 — Kasir & rekap `SELESAI`

**Tujuan:** kasir bisa menutup hari dari sistem yang sama, tanpa membangun ulang POS.

**Scope:**

- Catat pembayaran: `cash` / `QRIS manual`, nominal, waktu, siapa yang menerima.
- Status pembayaran: `unpaid`, `paid`, `refund` (jarang).
- **Rekap harian:** total transaksi, cash, QRIS, jumlah kunjungan, no-show, selisih kas.
- **Rekap mingguan (Senin–Minggu) dan bulanan:** revenue, service mix, barber, komisi, repeat, jam sibuk.
- **Revenue cash basis:** dihitung dari `paid_at`, bukan tanggal booking; refund mengurangi hari refund.
- Komisi barber: nominal atau persentase per layanan; tampilkan harian/bulanan.
- Halaman struk sederhana (bisa dicetak/di-screenshot) — bukan printer thermal.
- **Export CSV** harian/mingguan/bulanan + tampilan cetak.
- **Digest WhatsApp ke owner:** harian setelah tutup, mingguan Senin pagi, bulanan tanggal 1; teks agregat, bisa dimatikan.
- Koreksi pembayaran dengan audit log, bukan edit diam-diam.

**Tidak dibangun:** payment gateway, inventory, payroll, akuntansi penuh, printer thermal, BI berbayar.

**Gate:**

- Kasir menutup hari dengan rekap sistem; selisih cash = Rp 0.
- Rekap harian, mingguan, dan bulanan konsisten saat dijumlah ulang.
- Komisi per barber cocok dengan perhitungan manual.
- Export bisa dibuka di Sheets/Excel; print view rapi.
- Digest WhatsApp terkirim ke owner (atau bisa dimatikan).
- Pemilik menyetujui format rekap.

**Hasil implementasi (21 Nov 2026):** pembayaran cash/QRIS + komisi, `/cashier/reports`, `/owner/reports`, tutup kas harian, export CSV, print view, digest WA siap via `/api/cron/report` (butuh `ADMIN_WA_NUMBER`). 113 test lulus. Semua layanan diestimasi 60 menit.

---

### Fase 5 — Retensi tanpa gimmick

**Tujuan:** kursi kosong terisi dan pelanggan kembali, tanpa spam dan tanpa loyalty palsu.

**Scope:**

- **Waitlist** untuk slot penuh; tawarkan otomatis saat ada cancel, dengan expiry 15 menit.
- **Repeat booking** satu klik dari riwayat/WhatsApp (“booking lagi seperti biasa”).
- **Reminder H-1** yang sudah ada; tambah pesan pasca-kunjungan hanya jika opt-in.
- **Laporan retensi:** repeat rate 45 hari, fill rate per barber, no-show, revenue per barber.
- **Opt-out** yang benar-benar berhenti, bukan diabaikan.

**Tidak dibangun:** loyalty points, gamification, diskon otomatis agresif, kampanye massal berbayar.

**Gate:**

- Waitlist mengisi minimal 30% slot yang dibatalkan (baseline diukur dulu).
- Repeat rate dan no-show punya baseline + perbandingan.
- Tidak ada pelanggan yang menerima pesan setelah opt-out.
- Pemilik bisa membaca laporan tanpa dibantu.

---

### Fase 6 — Performa, keamanan, keandalan

**Tujuan:** aplikasi terasa cepat, aman, dan tidak mudah runtuh saat ramai.

**Budget performa (target, bukan janji):**

| Metrik | Target |
|---|---|
| LCP (mobile 4G) | < 2,0 detik |
| INP | < 200 ms |
| CLS | < 0,05 |
| JS awal | < 150 KB gzip |
| Lighthouse mobile | ≥ 95 (Performance, Accessibility, Best Practices, SEO) |
| Uptime | ≥ 99,9% per 30 hari |

**Scope:**

- Audit dan hapus JavaScript/css yang tidak perlu; server components default.
- Font maksimal 2, self-hosted, `font-display: swap`.
- Gambar `next/image`, WebP/AVIF, ukuran tepat.
- Skeleton dan empty state; tidak ada layout shift.
- Rate limit + captcha/honeypot di booking publik.
- Password owner dirotasi, 2FA aktif, session 8 jam.
- Security headers, validasi Zod, signature webhook, least privilege DB.
- Backup + uji restore; cron eksternal 5 menit; uptime monitor.
- Runbook insiden: webhook mati, token dicabut, DB down, antrean dead.
- Load test ringan: 20 booking bersamaan, 0 double booking.

**Gate:**

- Lighthouse mobile ≥ 95 di `/`, `/booking`, `/booking/manage`.
- Restore backup berhasil di lingkungan uji.
- 14 hari uptime ≥ 99,9%.
- Tidak ada temuan kritis dari review keamanan.
- 20 booking bersamaan: 0 double booking, error rate < 1%.

---

### Fase 7 — Pilot & serah terima

**Tujuan:** membuktikan sistem dipakai nyata, lalu memutuskan lanjut/ubah/stop.

**Scope:**

- Pilot 30 hari dengan 1 shop.
- Training owner, kasir, barber (30–60 menit per peran).
- SOP: buka/tutup hari, walk-in, cancel, no-show, refund, insiden.
- Baseline vs hasil: booking, fill rate, no-show, repeat, waktu staf.
- Evaluasi harga managed service dengan data nyata.
- Handover: akses, dokumentasi, backup, exit plan.

**Gate:**

- 30 hari tanpa double booking.
- Kasir bisa tutup hari tanpa bantuan kita.
- Pemilik bisa membaca laporan dan mengambil keputusan.
- Tidak ada insiden kritis yang tidak tertangani.
- Keputusan tertulis: lanjut / perbaiki / stop.

---

## 7. Definition of Done & aturan gate

Satu fase dianggap selesai hanya jika:

1. Fitur bisa didemokan di **production**, bukan hanya lokal.
2. Skenario utama dan skenario gagal diuji.
3. `npm run typecheck`, `npm test`, dan `npm run build` lulus.
4. Dokumentasi (dokumen ini + ERD/PRD terkait) diperbarui.
5. Metrik gate diukur dan dicatat.
6. Tidak ada pekerjaan setengah jadi yang ditinggal di production.

**Aturan perubahan scope:**

- Ide baru → tulis di backlog, bukan langsung dikerjakan.
- Bug produksi/keamanan → boleh mendahului fase, catat alasannya.
- Fitur di luar “full service” → tolak dengan sopan, atau jadikan proyek terpisah.

---

## 8. Metrik yang dibaca

**North star:** booking yang selesai tanpa campur tangan staf.

| Metrik | Definisi | Target awal |
|---|---|---|
| Booking conversion | Booking selesai ÷ pengunjung `/booking` | ≥ 25% |
| Fill rate | Menit terisi ÷ menit tersedia per barber | ≥ 60% |
| No-show rate | `no_show` ÷ (`completed` + `no_show`) | < 10% |
| Staf response time | Waktu balasan manusia pertama | < 5 menit |
| Repeat rate 45 hari | Pelanggan kembali dalam 45 hari | Baseline + 10% |
| Cash variance | `abs(rekap sistem − uang fisik)` | Rp 0 |
| Uptime | Persentase request sukses | ≥ 99,9% |

**Vanity metrics yang tidak dikejar:** jumlah chat, jumlah animasi, jumlah fitur, jumlah AI.

---

## 9. Peta gratis vs berbayar

| Kebutuhan | Solusi hemat | Biaya | Catatan |
|---|---|---|---|
| Hosting aplikasi | Vercel Hobby (pilot) | Rp 0 | **Hobby untuk personal/non-commercial.** Untuk client komersial, siapkan Vercel Pro atau alternatif free-tier yang mengizinkan komersial |
| Database | Neon Free | Rp 0 | Kuota kecil; autosuspend; cukup untuk 1 shop |
| WhatsApp | Cloud API test number | Rp 0 | Hanya bisa ke nomor terverifikasi |
| WhatsApp produksi | Cloud API | Per percakapan | Utility template; pantau dan batasi |
| Cron 5 menit | cron-job.org | Rp 0 | Vercel Hobby hanya cron harian |
| Uptime monitor | UptimeRobot free | Rp 0 | Cek `/api/health` |
| Auth staf | Password + TOTP | Rp 0 | Tidak perlu auth berbayar |
| Domain | `*.vercel.app` | Rp 0 | Domain BIMS opsional, berbayar |
| Pembayaran | Cash / QRIS manual | Rp 0 | Tidak ada fee gateway |
| Analytics | Tabel `analytics_event` + SQL | Rp 0 | Tidak perlu tools berbayar |
| Backup | Neon restore + `pg_dump` berkala | Rp 0 | Simpan di lokal/Drive |
| CI | GitHub Actions free | Rp 0 | Jika repo memakai GitHub |

**Biaya yang tidak bisa benar-benar nol:** percakapan WhatsApp produksi, domain kustom (opsional), dan Vercel Pro bila bisnis komersial menuntut kepatuhan. Semua biaya lain ditekan ke free tier.

---

## 10. Yang sengaja tidak dibangun

- AI/LLM, rekomendasi potongan rambut, image analysis, chatbot generatif.
- Akun/password pelanggan; cukup kode booking + nomor.
- Loyalty points, gamification, spin wheel, fake urgency.
- Testimoni/rating palsu.
- Payment gateway dengan fee; cukup cash/QRIS manual.
- Printer thermal, inventory, payroll, akuntansi penuh.
- Multi-cabang/multi-tenant.
- Native app iOS/Android.
- Animasi berat, 3D, autoplay video.
- Push notification tanpa opt-in.
- Bridge dua arah ke Sheets/Apps Script.

Kalau ada permintaan masuk ke daftar ini, jawab: **“Itu proyek terpisah, bukan fase ini.”**

---

## 11. Risiko & mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Dua sumber booking (lama + baru) | Double booking, komisi kacau | Fase 3: semua booking masuk satu sistem + export harian |
| WhatsApp produksi butuh verifikasi + biaya | Reminder gagal, biaya membengkak | Selesaikan verifikasi; pantau biaya; fallback web |
| Vercel Hobby untuk client komersial | Pelanggaran ToS / deployment dimatikan | Putuskan Pro atau alternatif sebelum pilot komersial |
| Free tier terlampaui | DB autosuspend / limit | Monitor kuota; siapkan upgrade murah |
| Password staf bocor | Akses panel | Rotasi sekarang, aktifkan 2FA, rate limit |
| Data lama tidak dimigrasi | Pelanggan kehilangan riwayat | Import bertahap; mulai dari katalog + pelanggan aktif |
| Ketergantungan agency | Client tidak bisa keluar | Dokumentasi, export, exit plan |
| Scope creep | Fase tidak selesai | Gate + daftar “tidak dibangun” |

---

## 12. Rancangan bisnis

**Model:** managed service. Kita menjaga hosting, database, WhatsApp, monitoring, dan katalog. Client memiliki akun dan data.

**Yang dijual bukan teknologi, tapi hasil:**

- Pelanggan bisa booking 24/7 tanpa menunggu staf.
- Reminder menurunkan no-show.
- Staf tidak menghabiskan waktu menjawab “jam kosong kapan?”.
- Kasir bisa tutup hari tanpa rekap manual.
- Pemilik melihat fill rate, no-show, dan revenue per barber.

**Struktur komersial (divalidasi saat pilot):**

| Item | Arah |
|---|---|
| Setup | Landing, migrasi katalog, WhatsApp, training, uji 10 booking |
| Bulanan | Hosting/DB/WhatsApp, monitoring, perubahan katalog, laporan |
| Biaya WhatsApp | Included dengan batas wajar, atau pass-through |
| Pilot | 30 hari, harga khusus, keputusan berdasarkan metrik |
| Exit | Export data, dokumentasi, handover akun |

**Prinsip harga:** jangan menjual “aplikasi modern”. Jual “waktu staf hemat + kursi terisi”. Kalau shop sudah penuh dan tidak kehilangan booking, ROI lemah — katakan jujur.

**Rencana lama:** kasir/pembukuan lama tetap dipakai sampai Fase 4 terbukti cocok. Jangan mematikan sistem lama di hari pertama.

---

## 13. Status sekarang

| Item | Status |
|---|---|
| Production | `https://bims-front-desk.vercel.app` |
| Booking web | Selesai — slot per jam, slot penuh disabled, 2 barber |
| WhatsApp | **Fonnte** aktif; rekap "booking tercatat" masuk ke WhatsApp pelanggan (dibatasi 1 per 10 menit per pelanggan, [ADR-029](./09-decisions.md)) |
| Reminder | Kode siap; template `reminder_h1` masih PENDING (opsional untuk Fonnte) |
| Panel staf | Sementara `/admin`; login multi-peran sudah aktif |
| Auth | Owner/cashier/barber/customer; TOTP tersedia; password owner sudah dirotasi |
| Database | Postgres + constraint anti-overlap; seed 3 layanan (60 menit), 2 barber |
| Test | 134 test lulus; typecheck + build lulus |
| Tampilan | Font Bebas Neue + Poppins, tekstur dan bayangan berlapis, ilustrasi garis latar, login/daftar berlatar logo, footer padat (9–10 Des 2026; [05](./05-design-ux.md) §12–14) |
| Fase 2 | **Selesai** (2FA owner/cashier tinggal diaktifkan) |
| Fase 3 | **Selesai** — walk-in, agenda, status, riwayat, promo, blokir, export |
| Fase 4 | **Selesai** — pembayaran, komisi, rekap, tutup kas, print, digest WA |
| Fase 5 | **Berikutnya** — retensi |

**Blocker yang perlu diselesaikan:**

1. Harga & layanan final dari client (sekarang masih 0 → “Dikonfirmasi saat booking”).
2. `ADMIN_WA_NUMBER` untuk digest rekap WhatsApp.
3. Nomor khusus Fonnte + token/webhook; produksi masih Meta sampai `WA_PROVIDER=fonnte`.
4. Owner & kasir mengaktifkan 2FA di `/security` sebelum pilot.
5. Keputusan Vercel Pro vs alternatif untuk pilot komersial.
6. Observasi 7 hari: semua booking (web/WA/walk-in) masuk satu sistem.

---

## 14. Langkah 7 hari ke depan

1. Owner & kasir login, aktifkan 2FA, buat akun staf asli.
2. Isi harga asli dan pastikan semua layanan tetap 60 menit.
3. Jalankan operasional 7 hari: walk-in, pembayaran, tutup kas.
4. Set `ADMIN_WA_NUMBER`, uji digest rekap.
5. Fase 5: waitlist, repeat booking, laporan retensi.
6. Siapkan nomor Fonnte + token, uji staging.

---

## 15. Aturan dokumen ini

- Dokumen ini adalah **nakhoda**: arah, fase, gate, dan metrik.
- Perubahan fase/scope wajib memperbarui dokumen ini di commit yang sama.
- Dokumen historis (`10`–`12`) tidak boleh dijadikan acuan arah; itu catatan masa lalu.
- Keputusan teknis baru harus punya ADR di [09-decisions.md](./09-decisions.md).
- Skema data baru harus memperbarui [03-erd.md](./03-erd.md).
- Kalau ragu: pilih yang lebih sederhana, lebih transparan, dan lebih cepat.
