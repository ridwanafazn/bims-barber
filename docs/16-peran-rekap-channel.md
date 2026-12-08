# 16 — Peran, Rekap, Responsif, dan Channel WhatsApp

| | |
|---|---|
| Status | **Disepakati & diimplementasikan 21 Nov 2026** |
| Tanggal | 21 Nov 2026 |
| Pemilik | Product + Engineering |
| Terkait | [Nakhoda](./00-nakhoda.md) · [ERD](./03-erd.md) · [Security](./06-security-privacy.md) · [ADR](./09-decisions.md) · [Managed service](./14-managed-service.md) |

Dokumen ini menjawab empat pertanyaan:

1. Apakah web harus responsif, bukan hanya mobile?
2. Rekap harian/mingguan/bulanan isinya apa dan dikirim ke mana?
3. Siapa saja yang bisa login, dan bagaimana “tanpa admin”?
4. Apakah kita pindah dari Meta Cloud API ke Fonnte?

Keputusan di bawah **sudah disepakati dan diimplementasikan di Fase 2**. Production masih memakai Meta sampai token/nomor Fonnte disiapkan.

---

## 1. Ringkasan keputusan

| Topik | Keputusan | Alasan |
|---|---|---|
| Responsif | **Ya.** Mobile-first, tetapi tablet, laptop, dan desktop punya layout sendiri | Admin/kasir bekerja di desktop; pelanggan di HP |
| Rekap | **In-app + CSV + tampilan cetak + digest WhatsApp.** Tanpa BI berbayar | Free tier, data sudah di Postgres, pemilik butuh angka cepat |
| Peran | `customer` (opsional), `barber`, `cashier`, `owner`. Tidak ada label “admin” | “Admin” diganti pemilik; least privilege dan audit |
| Customer | Login **nomor + password**; booking tetap bisa tanpa login | Friksi rendah, tidak bergantung OTP |
| Channel | **Fonnte** di belakang abstraksi provider; WhatsApp hanya notifikasi best-effort | Risiko banned diterima; web tetap sumber kebenaran |
| Fase | **8 fase (0–7)** | Peran/akun adalah fondasi sebelum operasional dan kasir |

---

## 2. Responsif — bukan mobile-only

Fondasi UI sekarang sudah memakai grid/flex dan beberapa breakpoint, jadi bukan mobile-only. Yang belum: **pengujian sistematis di tablet/laptop/desktop** dan layout khusus untuk halaman baru (kasir, barber, reports). Kita tidak perlu menulis ulang; kita tambahkan aturan dan halaman.

### Breakpoint

| Nama | Lebar | Sasaran |
|---|---|---|
| Phone | 360–639 px | Pelanggan, barber di HP |
| Tablet | 640–1023 px | Kasir di tablet, pelanggan iPad |
| Laptop | 1024–1439 px | Kasir/owner di laptop |
| Desktop | 1440 px+ | Owner, laporan, layar besar |

### Layout per halaman

| Halaman | Mobile | Tablet | Desktop |
|---|---|---|---|
| Landing | 1 kolom, hero ringkas | 2 kolom | Grid penuh, whitespace lega |
| `/booking` | Intro di atas, form 1 kolom | Intro + form 2 kolom | 2 kolom dengan slot grid 4–5 kolom |
| `/booking/manage` | Kartu full width | Kartu 2 kolom | Kartu + panel bantuan |
| `/admin` | Bottom nav, daftar kartu | Sidebar ringkas | Sidebar + inbox + detail 3 panel |
| `/cashier` | Daftar hari ini, aksi sticky | Daftar + detail | Split view: antrean, detail, pembayaran |
| `/barber` | Agenda 1 kolom | Agenda + ringkasan | Agenda + komisi + blokir |
| `/reports` | Kartu ringkas, filter di sheet | 2 kolom | Tabel + grafik ringan |

### Aturan responsif

- Tidak boleh ada horizontal scroll di 360 px.
- Tabel di mobile berubah menjadi kartu; jangan mengecilkan font sampai tidak terbaca.
- Tombol aksi utama minimal 44×44 px; sticky di bawah hanya jika tidak menutupi konten.
- Hover hanya untuk perangkat pointer; jangan mengandalkan hover untuk fungsi.
- Grafik sederhana (bar/line) dari CSS/SVG, bukan library berat.
- Layout tidak boleh bergeser saat data datang; pakai skeleton dengan ukuran tetap.
- Keyboard dan focus ring harus jalan di desktop.

### Matriks uji

| Lebar | Halaman | Kriteria |
|---|---|---|
| 360×640 | landing, booking, manage | Tanpa overflow, tombol bisa ditekan |
| 390×844 | booking, manage | Form nyaman, slot grid 2 kolom |
| 768×1024 | admin, cashier | Sidebar/daftar terbaca |
| 1280×800 | admin, cashier, reports | Split view tidak sempit |
| 1440×900 | reports, landing | Grafik dan tabel lega |

**Gate:** lima ukuran di atas lulus, keyboard navigation lulus, Lighthouse mobile ≥ 95 (di Fase hardening).

---

## 3. Rekap harian, mingguan, bulanan

### 3.1 Data yang direkap

| Kelompok | Data | Definisi | Sumber |
|---|---|---|---|
| Booking | Total booking | Semua booking pada tanggal kunjungan | `booking.start_at` |
| Booking | Completed / cancelled / no-show / pending | Status akhir per booking | `booking.status` |
| Booking | Walk-in / web / WhatsApp | Sumber booking | `booking.source` |
| Uang | Gross revenue | Jumlah pembayaran `paid` sebelum refund | `payment.amount` |
| Uang | Cash / QRIS | Breakdown metode bayar | `payment.method` |
| Uang | Refund | Pengembalian uang | `payment.refunded_amount` |
| Uang | Net revenue | Gross − refund | Kalkulasi |
| Uang | Average ticket | Net revenue ÷ completed | Kalkulasi |
| Layanan | Service mix | Jumlah dan revenue per layanan | `booking.service_id`, `price_snapshot` |
| Barber | Booking & completed per barber | Beban kerja | `booking.barber_id` |
| Barber | Revenue per barber | Omzet yang dihasilkan | `payment` + `booking.barber_id` |
| Barber | Komisi | Nominal/percentage per layanan | Aturan komisi |
| Barber | Utilisasi | Menit terisi ÷ menit tersedia | Slot + jadwal |
| Pelanggan | Baru vs repeat | Nomor pertama kali vs pernah datang | `customer.first_seen_at` |
| Pelanggan | Top 5 pelanggan | Berdasarkan kunjungan/revenue | `booking` |
| Operasional | Jam sibuk | Distribusi booking per jam | `booking.start_at` |
| Operasional | Reminder terkirim/gagal | Status pengiriman | `reminder` |
| Operasional | Waitlist conversion | Slot batal terisi dari waitlist | `waitlist_entry` |
| Kas | Cash expected vs counted | Uang sistem vs uang fisik | `payment` + input kasir |

**Prinsip:** revenue dihitung dari **pembayaran**, bukan dari booking. Booking `completed` tanpa pembayaran tetap muncul sebagai piutang/`unpaid`. Ini penting agar rekap kas tidak bohong.

### 3.2 Periode

| Rekap | Rentang | Zona waktu |
|---|---|---|
| Harian | 00:00–23:59 pada hari kunjungan | Asia/Jakarta |
| Mingguan | Senin–Minggu | Asia/Jakarta |
| Bulanan | Tanggal 1–akhir bulan | Asia/Jakarta |

- Booking dihitung berdasarkan `start_at` lokal.
- Revenue dihitung berdasarkan `paid_at` lokal (cash basis).
- Refund mengurangi hari refund, bukan hari booking.
- Booking yang dibuat malam ini untuk besok masuk rekap **besok**, bukan hari ini.

### 3.3 Platform rekap

| Platform | Peran | Biaya | Catatan |
|---|---|---|---|
| **In-app reports** | Sumber utama | Rp 0 | Halaman `/reports`, query Postgres, filter tanggal |
| **CSV export** | Untuk pemilik/akuntan/Sheets lama | Rp 0 | Harian, mingguan, bulanan; UTF-8; angka rupiah integer |
| **Tampilan cetak** | Tutup kasir / arsip | Rp 0 | Browser print, bukan library PDF |
| **Digest WhatsApp** | Ringkasan ke owner | Biaya pesan | **Disepakati:** harian setelah tutup, mingguan Senin pagi, bulanan tanggal 1. Teks agregat; bukan sumber kebenaran |
| **Google Sheets** | Rekonsiliasi lama | Rp 0 (manual) | Export CSV dulu; sinkronisasi otomatis ditunda |
| **BI berbayar** | Tidak dipakai | — | Terlalu berat untuk 1 shop |

**Keputusan:** in-app + CSV + print + digest WhatsApp. Digest bisa dimatikan per owner; isinya agregat, tanpa nomor pelanggan. Tidak ada BI berbayar, tidak ada dua arah Sheets.

### 3.4 Contoh rekap harian

```text
REKAP BIMS — Sabtu, 21 Nov 2026
Booking: 18 (completed 15, no-show 1, cancelled 2)
Revenue: Rp 612.000 (cash 420.000, QRIS 192.000)
Average ticket: Rp 40.800
Barber:
  Alin    — 9 booking, Rp 315.000, komisi Rp 47.250
  Krisman — 6 booking, Rp 297.000, komisi Rp 44.550
Layanan terlaris: Cukur Saja (7), Cukur Full Service (4)
Channel: web 9, WhatsApp 6, walk-in 3
No-show: 1 (5,5%)
Reminder: 12 terkirim, 0 gagal
Kas: expected Rp 420.000, counted Rp 420.000, selisih Rp 0
```

### 3.5 Hak akses rekap

| Peran | Harian | Mingguan | Bulanan | Export |
|---|---|---|---|---|
| Owner | Ya | Ya | Ya | Ya |
| Cashier | Ya (operasional) | Tidak | Tidak | Harian |
| Barber | Milik sendiri | Milik sendiri | Milik sendiri | Tidak |
| Customer | Tidak | Tidak | Tidak | Tidak |

**Gate:** angka rekap harian cocok dengan uang fisik; export bisa dibuka di Sheets/Excel; owner bisa membaca tanpa dibantu.

---

## 4. Peran dan login

### 4.1 Peran yang disepakati

| Peran | Login | Bisa apa | Tidak bisa apa |
|---|---|---|---|
| **Customer** | Opsional | Booking, lihat riwayat sendiri, kelola booking sendiri, simpan barber favorit | Melihat data pelanggan lain, akses panel staf |
| **Barber** | Ya | Lihat agenda sendiri, layanan, catatan, estimasi komisi, ajukan blokir | Ubah harga, lihat revenue total, ubah pembayaran |
| **Cashier** | Ya | Agenda harian, walk-in, check-in, completed/no-show, pembayaran, rekap harian, cari pelanggan, kirim ulang reminder | Ubah katalog/harga/promo, kelola user, lihat laporan bulanan |
| **Owner** | Ya | Semua: katalog, harga, promo, jam, barber, user, laporan, audit, export | — |

### 4.2 “Tidak ada admin” — siapa yang mengatur?

Kalau tidak ada admin, **siapa yang mengubah harga, promo, jam, dan akun staf?** Ini gap yang harus dijawab.

**Disepakati:** **owner** adalah peran tertinggi, bukan “admin”. Owner adalah pemilik BIMS. Kalau pemilik juga merangkap kasir, buat dua akun atau satu akun dengan role `owner`; jangan bagikan satu password.

Kalau tetap ingin **tanpa owner**, maka cashier harus mendapat izin katalog/user. Itu melanggar least privilege dan membuat audit tidak jelas. **Keputusan: owner ada; label “admin” tidak muncul di UI.**

### 4.3 Matriks izin

| Aksi | Customer | Barber | Cashier | Owner |
|---|---|---|---|---|
| Booking sendiri | Ya | — | — | — |
| Lihat booking sendiri | Ya | Ya | Ya | Ya |
| Lihat semua booking | Tidak | Tidak | Ya | Ya |
| Buat walk-in | Tidak | Tidak | Ya | Ya |
| Ubah status kunjungan | Tidak | Terbatas (served) | Ya | Ya |
| Catat pembayaran | Tidak | Tidak | Ya | Ya |
| Refund/koreksi | Tidak | Tidak | Terbatas + audit | Ya |
| Lihat komisi sendiri | Tidak | Ya | Ya | Ya |
| Lihat komisi semua | Tidak | Tidak | Ya | Ya |
| Ubah katalog/harga | Tidak | Tidak | Tidak | Ya |
| Ubah promo/jam/libur | Tidak | Tidak | Tidak | Ya |
| Kelola akun staf | Tidak | Tidak | Tidak | Ya |
| Lihat laporan harian | Tidak | Tidak | Ya | Ya |
| Lihat laporan bulanan | Tidak | Tidak | Tidak | Ya |
| Export CSV | Tidak | Tidak | Harian | Semua |
| Audit log | Tidak | Tidak | Tidak | Ya |

### 4.4 Customer: login opsional, booking tetap tanpa login

Dua jalur:

**A. Guest (default)**
- Isi nama + nomor, pilih slot, dapat kode.
- Kelola dengan kode + nomor.
- Tidak perlu akun; friksi paling rendah.

**B. Akun opsional**
- Daftar dengan nomor + password.
- Booking berikutnya bisa langsung dari riwayat.
- Guest booking bisa **diklaim** dengan memasukkan kode + nomor.
- Melihat riwayat, barber favorit, opt-in reminder.

**Keputusan autentikasi customer:**

| Opsi | Kelebihan | Kekurangan | Keputusan |
|---|---|---|---|
| Nomor + password | Gratis, tidak butuh OTP, cepat | Nomor belum tentu milik pendaftar | **Dipakai** |
| OTP WhatsApp | Membuktikan nomor | Bergantung Fonnte/Meta, biaya pesan, bisa gagal | Opsional saat daftar |
| Magic link email | Aman, gratis | Banyak pelanggan tidak punya email | Alternatif |
| Kode + nomor saja | Tanpa password | Bukan akun permanen | Untuk guest |

**Alur:**

1. Customer boleh booking tanpa akun.
2. Jika mau akun: nomor + password.
3. Verifikasi nomor via OTP **jika channel sehat**; jika gagal, akun tetap bisa dipakai untuk booking, tetapi riwayat hanya terbuka setelah verifikasi kode booking atau dibantu kasir.
4. Lupa password: OTP WhatsApp jika tersedia; fallback dibantu owner/kasir di shop dengan verifikasi identitas.
5. Rate limit login; jangan pernah menampilkan nomor lengkap orang lain.

**Jangan** memaksa login untuk booking. Tombol “Masuk” bersifat opsional di header.

### 4.5 Staf: login, sesi, dan keamanan

- Owner membuat akun staf; tidak ada self-signup staf.
- Login: username/nomor + password.
- Password di-hash (scrypt/argon2), bukan plaintext.
- 2FA/TOTP: **wajib owner & kasir**, dianjurkan untuk barber.
- Sesi staf 8 jam; customer 7 hari (opsional “ingat saya” 30 hari).
- Logout semua perangkat jika password dirotasi.
- Audit log mencatat aktor, role, aksi, entitas, dan waktu.
- Jangan pakai satu password bersama; akun pribadi per staf.
- Password awal dibuat owner, wajib diganti saat login pertama.

### 4.6 Dampak data (belum dikerjakan)

- Tabel `app_user` (id, role, username, phone, password_hash, totp_secret, active, last_login_at).
- Tabel `customer_account` atau perluas `customer` dengan `password_hash`, `email`, `verified_at`.
- Tabel `session` jika ingin revocation; atau cookie bertanda tangan + `token_version`.
- `audit_log.admin_user_id` + `actor_role` + `actor_label` diisi untuk aksi staf/customer.
- `booking.source` sudah mendukung `walkin`; tidak perlu tabel baru.
- `payment` dan `commission` menyusul di Fase kasir.

### 4.7 Migrasi dari login sekarang

1. `ADMIN_PASSWORD` menjadi **bootstrap owner** (sudah).
2. Owner login, ganti password, aktifkan TOTP (password sudah dirotasi; TOTP tinggal diaktifkan).
3. Buat akun kasir dan barber lewat `/owner/users`.
4. Jangan pernah mengaktifkan kembali satu password bersama.

**Gate peran:** setiap peran hanya bisa membuka halaman yang diizinkan; audit mencatat aktor; customer tidak bisa melihat data pelanggan lain; guest booking tetap jalan.

---

## 5. Channel WhatsApp: Fonnte vs Meta

### 5.1 Perbandingan

| Aspek | Fonnte | Meta Cloud API |
|---|---|---|
| Status | **Unofficial gateway** (bukan API resmi WhatsApp) | Resmi |
| Verifikasi bisnis | Tidak perlu | Perlu |
| Template | Tidak perlu approval | Template utility perlu approval |
| Biaya | Paket/langganan; ada trial | Per pesan utility; sekitar $0,02/pesan di Indonesia + pajak (cek harga terbaru) |
| Risiko banned | **Ada**; nomor bisa diblokir | Rendah jika patuh kebijakan |
| Kestabilan | Bergantung HP online, perubahan WhatsApp | SLA platform |
| Fitur | Teks, media, webhook, OTP, broadcast | Template, tombol, status resmi, green tick |
| Data | Lewat pihak ketiga | Lewat Meta |
| Setup | Cepat, QR | Lebih lama, verifikasi |
| Cocok untuk | Notifikasi internal, pilot, volume kecil | Produksi jangka panjang, merek |

### 5.2 Keputusan

**Disepakati: Fonnte dipakai** sebagai channel WhatsApp, dengan syarat:

1. **Web tetap sumber kebenaran.** Booking tidak boleh gagal hanya karena WhatsApp gagal.
2. **WhatsApp hanya notifikasi best-effort.** Queue, retry, tandai gagal, admin bisa kirim manual.
3. **Provider abstraction.** Satu antarmuka `WhatsAppProvider`; adapter Fonnte dan Meta. Ganti provider tanpa mengubah booking.
4. **Nomor khusus.** Jangan pakai nomor utama BIMS untuk automation; kalau banned, nomor utama tetap hidup.
5. **Consent + opt-out.** Jangan blast; hormati permintaan berhenti.
6. **Rate limit + delay.** Hindari pola spam; jangan kirim ke banyak nomor sekaligus.
7. **Monitoring delivery.** Kalau gagal > ambang, fallback ke link `wa.me` manual.
8. **Exit plan.** Kalau Fonnte bermasalah, pindah ke Meta atau manual tanpa mengubah data booking.

**Jangan** memakai Fonnte untuk OTP keamanan sebagai satu-satunya jalur. OTP boleh ada, tetapi harus ada fallback (kode booking, bantuan kasir, atau email).

### 5.3 Yang berubah secara konsep

- `src/lib/wa/client.ts` menjadi adapter provider, bukan Meta-specific.
- Webhook: satu route menerima payload provider, dinormalisasi ke format internal.
- Signature: Meta memakai `x-hub-signature-256`; Fonnte memakai token/secret webhook. Jangan menganggap keduanya sama.
- `WA_PROVIDER=fonnte|meta` di env.
- Reminder: template Meta vs teks Fonnte; isi pesan sama, pengiriman berbeda.
- Status pengiriman: Meta punya status resmi; Fonnte terbatas. Simpan status internal `sent|failed|unknown`.

### 5.4 Biaya jujur

- Fonnte **bukan gratis permanen**; ada trial/kuota lalu paket berbayar. Cek paket terbaru sebelum menjanjikan “gratis”.
- Meta test number gratis, tetapi produksi tetap per pesan.
- Web booking, database, dan hosting bisa mendekati Rp 0; WhatsApp tidak.
- Untuk menekan biaya: kirim WhatsApp hanya untuk konfirmasi dan reminder H-1, bukan setiap interaksi. Web tetap kanal utama.

### 5.5 Status keputusan

- [x] BIMS menerima risiko banned Fonnte.
- [x] Nomor khusus untuk Fonnte akan disiapkan sebelum migrasi.
- [x] Fonnte dipakai untuk chat dan notifikasi keluar.
- [x] Jika Fonnte mati, fallback manual `wa.me` diterima.
- [x] Adapter Meta tetap disiapkan sebagai exit plan.

**Catatan implementasi:** production saat ini masih memakai Meta test number. Migrasi ke Fonnte adalah pekerjaan kode setelah Fase 2 disetujui; jangan menganggap Fonnte sudah live.

---

## 6. Dampak ke roadmap

Dengan requirement baru (peran, akun customer, rekap, channel), roadmap **disepakati menjadi 8 fase (0–7)**.

| Fase | Nama | Status | Isi |
|---|---|---|---|
| **0** | Fondasi & keputusan | Selesai | Stack, DB, deploy, desain |
| **1** | Booking transparan | Selesai | Web + WA, slot per jam, 2 barber |
| **2** | Peran, akun & channel | Selesai* | Owner, cashier, barber, customer opsional, audit, TOTP, adapter Fonnte |
| **3** | Operasional harian | Selesai | Walk-in, agenda, status, riwayat, promo, blokir, export |
| **4** | Kasir & rekap | Selesai* | Payment, rekap, komisi, tutup kas, digest WA |
| **5** | Retensi | **Berikutnya** | Waitlist, repeat booking, laporan retensi |
| **6** | Hardening | Belum | Performa, keamanan, backup, monitor |
| **7** | Pilot & serah terima | Belum | 30 hari pilot, training, SOP, evaluasi |

**Kenapa dipisah:** auth/peran adalah fondasi. Kalau digabung dengan walk-in/agenda, Fase 2 menjadi terlalu besar dan sulit diuji. Rekap butuh data pembayaran, jadi harus setelah kasir.

**\*Status:** kode Fase 2–4 sudah live; owner/kasir tinggal mengaktifkan 2FA, Fonnte aktif setelah token/nomor, dan digest WA setelah `ADMIN_WA_NUMBER` diisi.

[Nakhoda](./00-nakhoda.md) sudah diperbarui ke 8 fase.

---

## 7. Keputusan final

| # | Pertanyaan | Keputusan |
|---|---|---|
| 1 | Responsif sampai desktop? | Ya, mobile-first + tablet/laptop/desktop |
| 2 | Rekap di mana? | In-app + CSV + print + digest WhatsApp |
| 3 | Siapa saja yang login? | Customer opsional, barber, cashier, owner |
| 4 | Tanpa admin, siapa yang atur katalog/user? | Owner; cashier tidak boleh ubah harga/user |
| 5 | Customer login pakai apa? | Nomor + password; OTP opsional; guest tetap bisa booking |
| 6 | Channel WhatsApp? | Fonnte dengan guardrail + adapter Meta di belakang |
| 7 | Jumlah fase? | 8 fase (0–7) |

---

## 8. Langkah berikutnya

1. [Nakhoda](./00-nakhoda.md) sudah diperbarui ke 8 fase + gate baru.
2. Update [ERD](./03-erd.md) untuk `app_user`, `customer_account`, `payment`, `commission`, `audit_log.actor`.
3. ADR sudah ditambahkan di [09-decisions.md](./09-decisions.md):
   - peran & auth,
   - customer account opsional,
   - provider WhatsApp (Fonnte + adapter),
   - definisi revenue cash basis.
4. Baru mulai kode Fase 2: peran, akun & channel.
5. Jangan mengubah Meta/Fonnte di kode sebelum Fase 2 dimulai; production tetap Meta sampai migrasi.

---

## 9. Catatan keamanan

- Password admin yang sempat tercetak di chat **harus dirotasi** sebelum panel dipakai.
- Jangan simpan token Fonnte/Meta di kode atau dokumen; hanya di environment.
- Webhook Fonnte harus punya secret; jangan percaya payload mentah tanpa validasi.
- Log tidak boleh memuat isi pesan atau nomor lengkap.
- Customer tidak boleh bisa mengakses booking orang lain hanya dengan menebak nomor.
