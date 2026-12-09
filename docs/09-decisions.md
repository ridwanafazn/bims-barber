# 09 — Decision Log (ADR)

Catatan keputusan arsitektur & produk. Satu keputusan, satu entri. Jangan dihapus — ubah statusnya.

| Status | Arti |
|---|---|
| Proposed | Diusulkan, belum mengikat |
| Accepted | Dipakai |
| Superseded | Diganti ADR lain |
| Rejected | Ditolak, alasan dicatat |

## Ringkasan

| ID | Keputusan | Status |
|---|---|---|
| ADR-001 | Google Sheets tetap sumber kebenaran operasional di MVP | Superseded by ADR-016 |
| ADR-002 | Semua tulisan booking lewat Apps Script `doPost` | Superseded by ADR-016 |
| ADR-003 | Neon Postgres untuk state percakapan, bukan untuk booking | Superseded by ADR-016 |
| ADR-004 | Queue asynchronous untuk pemrosesan pesan | Proposed |
| ADR-005 | Inti deterministik, LLM hanya untuk bahasa | Superseded by ADR-017 |
| ADR-006 | Slot berbasis durasi + exclusion constraint di DB | Accepted |
| ADR-007 | WhatsApp Cloud API resmi, bukan gateway tidak resmi | Accepted |
| ADR-008 | WhatsApp-first; pelanggan tidak punya login web | Superseded by ADR-018 |
| ADR-009 | Persona bahasa: Indonesia hangat, Sunda ringan | Proposed |
| ADR-010 | Tidak membangun ulang POS/kasir di MVP | Accepted |
| ADR-011 | Pemrosesan pasca-respons dengan `after()` sampai queue tersedia | Superseded by ADR-014 |
| ADR-012 | Agent deterministik; LLM hanya fallback klasifikasi | Superseded by ADR-017 |
| ADR-013 | Auth admin v0: satu password + cookie, 2FA di Fase 3 | Accepted |
| ADR-014 | Antrean job di Postgres, diproses cron | Accepted |
| ADR-015 | Konfirmasi reminder dicatat di mirror, bukan Sheets | Superseded by ADR-016 |
| ADR-016 | Postgres sumber kebenaran booking, katalog, dan pelanggan | Accepted |
| ADR-017 | Tanpa AI/LLM; bot sepenuhnya deterministik | Accepted |
| ADR-018 | Web dan WhatsApp dua pintu booking, tanpa akun pelanggan | Superseded by ADR-020 |
| ADR-019 | Peran owner, cashier, barber; tanpa label admin | Accepted |
| ADR-020 | Akun customer opsional; guest booking tetap | Accepted |
| ADR-021 | Fonnte sebagai provider WhatsApp via adapter | Accepted |
| ADR-022 | Rekap in-app + CSV + print + digest WA | Accepted |
| ADR-023 | Pola UI panel staf: KPI, antrean kartu, navigasi tanggal tunggal | Accepted |
| ADR-024 | Wilayah fungsi sin1 dan cache sesi per request | Accepted |
| ADR-025 | Identitas visual: logo BIMS "Barber and Shop"; repo publik | Accepted |
| ADR-026 | Kedalaman dan tekstur tanpa gradasi | Accepted |
| ADR-027 | Tipografi: Bebas Neue + Poppins | Accepted |
| ADR-028 | Ilustrasi garis sebagai lapisan latar di belakang teks | Accepted |
| ADR-029 | Tautan rekap WhatsApp membawa kode dan nomor; rekap "dibuat" dibatasi 10 menit | Accepted |

---

## ADR-001 — Sheets sebagai sumber kebenaran operasional

**Status:** Superseded by ADR-016 · **Tanggal:** 20 Nov 2026

**Konteks.** BIMS memakai Google Sheets + Apps Script setiap hari untuk booking, kasir, buku kas, dan laporan. Data historis dan kebiasaan kerja ada di sana. Tim kami tidak memiliki akses penuh dan tidak bisa mengambil alih operasional secara langsung.

**Keputusan.** Di MVP, Sheets tetap sumber kebenaran untuk booking, katalog, barber, dan pelanggan. Postgres menyimpan data interaksi dan mirror untuk analitik.

**Konsekuensi.**
- Risiko migrasi rendah; kasir tidak berhenti.
- Kita bergantung pada kualitas API Apps Script dan kuota Google.
- Analitik harus menunggu sinkronisasi.
- Migrasi ke DB sendiri menjadi proyek terpisah setelah pilot terbukti.

**Alternatif ditolak.** Memindahkan semua ke Postgres di awal — terlalu berisiko, memutus operasional harian.

---

## ADR-002 — Tulisan booking lewat Apps Script `doPost`

**Status:** Superseded by ADR-016 · **Tanggal:** 20 Nov 2026

**Konteks.** Booking butuh ID unik (`BK...`), pengecekan bentrok, dan `LockService`. Logika itu sudah ada di Apps Script. Menulis langsung ke Sheets via API akan melewati logika tersebut dan berisiko duplikasi.

**Keputusan.** Tambahkan `doPost(e)` di deployment yang ada, dengan kontrak JSON, HMAC, `requestId`, dan allowlist action.

**Konsekuensi.**
- Logika bisnis tetap satu tempat.
- Apps Script tidak bisa membaca custom header → secret dikirim di body dan ditandatangani.
- Perlu deploy ulang & versi baru; koordinasi dengan pemilik akun.
- Timeout Apps Script ~6 menit; cukup untuk operasi ini.

**Alternatif ditolak.** Sheets API langsung — kehilangan lock & ID; rawan bentrok.

---

## ADR-003 — Postgres untuk state percakapan

**Status:** Superseded by ADR-016 · **Tanggal:** 20 Nov 2026

**Konteks.** Percakapan butuh state (slot filling), dedupe pesan, jadwal pengiriman, consent, dan event. Sheets tidak cocok untuk ini.

**Keputusan.** Neon Postgres, skema di [ERD](./03-erd.md). Bukan sumber kebenaran booking.

**Konsekuensi.**
- Butuh sinkronisasi dua arah untuk pelanggan.
- Biaya tambahan kecil.
- Menghasilkan analitik yang tidak mungkin dari Sheets.

---

## ADR-004 — Queue asynchronous

**Status:** Proposed · **Tanggal:** 20 Nov 2026

**Konteks.** Webhook Meta harus dijawab < 1 detik. Pemrosesan agent bisa 5–20 detik dan bisa gagal.

**Catatan Fase 1.** Belum dipakai; sementara memakai `after()` (ADR-011).

**Keputusan.** Webhook hanya memverifikasi, menyimpan, dan enqueue. Worker memproses. Gunakan Vercel Queues; fallback Upstash QStash.

**Konsekuensi.**
- Perlu dead-letter dan monitoring.
- Urutan pesan per percakapan harus dijaga (kunci `conversation_id`).
- Lebih tahan terhadap lonjakan.

---

## ADR-005 — Inti deterministik, LLM untuk bahasa

**Status:** Superseded by ADR-017 · **Tanggal:** 20 Nov 2026

**Konteks.** Harga, slot, dan status tidak boleh dikarang. Model bahasa bagus untuk memahami variasi bahasa, buruk untuk kebenaran.

**Keputusan.** Parsing perintah sederhana (YA/TIDAK/BATAL/STOP, tanggal) dilakukan kode. LLM dipakai untuk klasifikasi intent dan menyusun kalimat, dengan tool terbatas.

**Konsekuensi.**
- Lebih mudah diuji dan diaudit.
- Prompt lebih pendek, biaya lebih rendah.
- Beberapa percakapan terasa kurang "pintar" — dapat diterima.

---

## ADR-006 — Slot berbasis durasi + exclusion constraint

**Status:** Accepted · **Tanggal:** 20 Nov 2026

**Konteks.** Sistem lama memakai slot per jam dan hanya mengecek jam identik. Layanan 45 menit bisa menabrak booking berikutnya.

**Keputusan.** Slot per jam (09.00–18.00), durasi dari layanan (**BIMS: semua layanan diestimasi 60 menit**), buffer eksplisit (`blocked_until`; default 0), dan constraint Postgres `EXCLUDE USING gist` pada `barber_id` + rentang waktu untuk status aktif. Slot yang penuh tetap dikembalikan ke UI dengan status `available = false`. Perhitungan slot dilakukan di layanan kita (`src/lib/availability.ts`); katalog dan booking dibaca langsung dari Postgres.

**Konsekuensi.**
- Double booking dicegah di level database, bukan hanya aplikasi.
- Perlu `btree_gist`.
- Data lama harus dinormalisasi durasinya.

---

## ADR-007 — WhatsApp Cloud API resmi

**Status:** Accepted · **Tanggal:** 20 Nov 2026

**Konteks.** Ada gateway lokal (Fonnte/WABLAS) yang lebih cepat dipasang, tetapi tidak resmi dan berisiko diblokir. BIMS bergantung pada WhatsApp sebagai kanal utama.

**Keputusan.** Gunakan Cloud API resmi. Jika klien sudah punya provider resmi (BSP), integrasikan lewat provider tersebut.

**Konsekuensi.**
- Perlu Meta Business verification dan template approval.
- Biaya per percakapan.
- Risiko banned jauh lebih kecil; bisa pakai tombol interaktif.

**Alternatif ditolak.** Gateway tidak resmi untuk kanal utama — risiko kehilangan nomor terlalu besar.

---

## ADR-008 — WhatsApp-first, tanpa login web pelanggan

**Status:** Superseded by ADR-018 · **Tanggal:** 20 Nov 2026

**Konteks.** Pelanggan sudah di WhatsApp; aplikasi web existing memaksa daftar dengan nomor + alamat. Login hanya nomor juga tidak aman.

**Keputusan.** Semua alur pelanggan di WhatsApp. Landing page hanya untuk informasi dan CTA. Tidak ada akun pelanggan di web pada MVP.

**Konsekuensi.**
- Menghilangkan friksi dan risiko privasi.
- Tidak ada riwayat yang bisa dilihat pelanggan di web — cukup di chat.
- Ketergantungan pada kebijakan Meta.

---

## ADR-009 — Persona bahasa

**Status:** Proposed · **Tanggal:** 20 Nov 2026

**Konteks.** Admin asli berbicara Indonesia casual dengan sisipan Sunda. Bot yang terlalu formal terasa asing; Sunda berlebihan bisa mengganggu pelanggan non-lokal.

**Keputusan.** Default Indonesia hangat, sapaan "Kak". Mirroring: jika pelanggan memakai `punten/muhun`, boleh membalas `mangga/muhun`. Maksimal 1 emoji.

**Konsekuensi.**
- Perlu review copy oleh pemilik.
- Tidak ada terjemahan otomatis.

---

## ADR-010 — Tidak membangun ulang POS

**Status:** Accepted · **Tanggal:** 20 Nov 2026

**Konteks.** Klien sudah punya kasir, buku kas, laba-rugi, komisi. Membangun ulang akan memakan waktu dan mengancam operasional.

**Keputusan.** POS tetap di sistem lama. Kita hanya menambah lapisan percakapan, retensi, dan brand surface.

**Konsekuensi.**
- Scope MVP lebih kecil dan fokus.
- Data keuangan tetap di luar kendali kita.
- Integrasi harus toleran terhadap perubahan skema Sheet.

---

## ADR-011 — `after()` sebelum queue

**Status:** Superseded by ADR-014 · **Tanggal:** 20 Nov 2026

**Konteks.** ADR-004 menetapkan queue asynchronous. Pada Fase 1 volume masih puluhan pesan per hari dan belum ada infrastruktur monitoring queue. Menambah queue sekarang memperbesar permukaan kegagalan tanpa manfaat yang sepadan.

**Keputusan.** Webhook menyimpan event lalu memprosesnya dengan `after()` dari Next.js setelah respons dikirim. Queue diperkenalkan pada Fase 3, sebelum reminder massal.

**Konsekuensi.**
- Satu dependensi lebih sedikit; lokal mudah diuji.
- Tidak ada retry persisten: jika proses gagal setelah respons, event tetap `processed_at = null` dan harus di-replay manual.
- Webhook harus tetap idempoten; dedupe sudah di `inbound_event`.
- Migrasi ke queue nanti tidak mengubah kontrak webhook.

**Alternatif ditolak.** Vercel Queues sekarang — biaya operasional dan observability belum siap.

---

## ADR-012 — Agent deterministik, LLM sebagai fallback

**Status:** Superseded by ADR-017 · **Tanggal:** 20 Nov 2026

**Konteks.** Kebenaran harga, slot, dan status tidak boleh diserahkan ke model. Namun variasi bahasa pelanggan (Indonesia, Sunda, typo, pesan terpotong) lebih luas dari yang bisa ditangani regex.

**Keputusan.** Jalur utama adalah intent + entity extraction deterministik. LLM hanya dipanggil ketika intent `unknown`, lewat endpoint AI Gateway yang kompatibel OpenAI, dengan output JSON yang divalidasi. LLM tidak memegang tool dan tidak pernah menulis data.

**Konsekuensi.**
- Semua alur kritis bisa diuji tanpa API key.
- Biaya LLM hanya untuk pesan yang tidak dipahami.
- Beberapa kalimat sopan/ambigu tetap bisa gagal → handoff.
- Tidak menambah dependensi AI SDK di Fase 2.

**Alternatif ditolak.** LLM tool-calling penuh sejak awal — lebih mahal, lebih sulit diuji, dan menambah permukaan kesalahan.

---

## ADR-013 — Auth admin v0

**Status:** Accepted · **Tanggal:** 20 Nov 2026

**Konteks.** Pilot butuh admin bisa mengambil alih percakapan. Better Auth + TOTP menambah waktu dan infrastruktur yang belum diperlukan untuk satu operator.

**Keputusan.** Satu `ADMIN_PASSWORD` + cookie HMAC 8 jam (`ADMIN_SESSION_SECRET`), halaman `/admin` di-`noindex`. Tidak ada 2FA di v0.

**Konsekuensi.**
- Cukup untuk pilot internal dengan satu admin.
- **Tidak boleh** diekspos sebagai panel publik tanpa HTTPS dan password kuat.
- Wajib diganti ke Better Auth + TOTP di Fase 3 sebelum produksi penuh.
- Tidak ada audit per admin (kolom `admin_user_id` masih null).

**Alternatif ditolak.** Tanpa inbox — pilot tidak bisa menangani kasus yang bot tidak paham.

**Catatan Fase 3.** TOTP sekarang per akun staf (`admin_user.totp_secret`), bukan env global `ADMIN_TOTP_SECRET`; 2FA tetap wajib untuk owner & kasir sebelum pilot.

---

## ADR-014 — Antrean job di Postgres

**Status:** Accepted · **Tanggal:** 20 Nov 2026

**Konteks.** `after()` (ADR-011) tidak tahan gagal: jika proses mati setelah respons, pesan hilang. Fase 3 membutuhkan retry, dead letter, dan pemrosesan terjadwal untuk reminder.

**Keputusan.** Tabel `job` di Postgres dengan klaim `FOR UPDATE SKIP LOCKED`, retry backoff, dan reclaim job macet. Worker dipicu oleh fast path setelah webhook dan oleh Vercel Cron setiap 5 menit.

**Konsekuensi.**
- At-least-once delivery; handler wajib idempoten (dedupe sudah ada).
- Tidak perlu infrastruktur queue tambahan.
- Beban DB kecil untuk volume pilot.
- Bisa dimigrasikan ke Vercel Queues nanti tanpa mengubah handler.
- Job `done`/`dead` belum dibersihkan otomatis.

**Alternatif ditolak.** Vercel Queues (beta) — menambah dependensi dan observability yang belum perlu.

---

## ADR-015 — Konfirmasi reminder di mirror

**Status:** Superseded by ADR-016 · **Tanggal:** 20 Nov 2026

**Konteks.** Panel lama hanya mengenal status `Pending`, `Selesai`, `Batal`. Menulis status baru seperti `Konfirmasi` ke Sheets berisiko merusak tampilan dan logika admin yang sudah dipakai.

**Keputusan.** Balasan `YA` dari reminder mengubah `booking.status` menjadi `confirmed` di Postgres dan mencatat `booking_event`, tetapi **tidak** mengubah Sheet. Admin melihat konfirmasi di inbox baru.

**Konsekuensi.**
- Sheet tetap `Pending` sampai admin menandainya.
- Ada dua tempat yang perlu direkonsiliasi; dashboard baru adalah acuannya.
- Bisa disatukan setelah bridge punya aksi `booking.confirm` yang aman.

**Alternatif ditolak.** Menulis `Konfirmasi` ke Sheet — berisiko merusak panel lama.

---

## ADR-016 — Postgres sumber kebenaran booking

**Status:** Accepted · **Tanggal:** 21 Nov 2026 · **Menggantikan:** ADR-001, ADR-002, ADR-003, ADR-015

**Konteks.** Bridge Apps Script menambah satu vendor, satu titik gagal, dan sinkronisasi dua arah yang harus dijaga. Volume BIMS kecil; Postgres cukup untuk seluruh data booking dan katalog.

**Keputusan.** Tabel `service`, `barber`, `barber_schedule`, `shop_hours`, `customer`, `booking`, `booking_event`, dan `job` di Postgres menjadi satu-satunya sumber kebenaran. Web dan WhatsApp menulis ke data yang sama. Exclusion constraint mencegah double booking. Kasir/pembukuan lama tetap berjalan terpisah dan tidak disinkronkan otomatis.

**Konsekuensi.**
- Tidak ada lagi bridge, HMAC Apps Script, atau rekonsiliasi Sheet.
- Perubahan katalog dilakukan lewat SQL/seed oleh kita (managed service).
- Backup dan migrasi menjadi tanggung jawab kita.
- Data kasir tidak otomatis masuk ke sistem ini; itu di luar scope.

**Alternatif ditolak.** Mempertahankan bridge dua arah — biaya perawatan lebih besar dari manfaatnya untuk satu shop.

---

## ADR-017 — Tanpa AI/LLM

**Status:** Accepted · **Tanggal:** 21 Nov 2026 · **Menggantikan:** ADR-005, ADR-012

**Konteks.** LLM hanya dipakai untuk memahami variasi bahasa, tetapi menambah biaya, latensi, dependensi, dan risiko jawaban yang tidak bisa diprediksi. Alur booking bisa ditangani aturan dan pilihan bernomor.

**Keputusan.** Bot WhatsApp sepenuhnya deterministik: intent, entity, dan state machine. Tidak ada panggilan LLM, AI Gateway, embedding, atau RAG. Jika pesan tidak dikenali, bot meminta klarifikasi atau menawarkan handoff ke admin.

**Konsekuensi.**
- Semua alur bisa diuji tanpa API key dan hasilnya konsisten.
- Variasi bahasa yang liar akan lebih sering gagal → handoff.
- Tidak ada biaya token; hanya biaya WhatsApp.

**Alternatif ditolak.** LLM fallback — tidak sepadan untuk volume dan kebutuhan BIMS.

---

## ADR-018 — Web dan WhatsApp dua pintu

**Status:** Superseded by ADR-020 (bagian akun) · **Tanggal:** 21 Nov 2026 · **Menggantikan:** ADR-008

**Konteks.** Sebagian pelanggan lebih nyaman chat, sebagian lebih nyaman memilih slot sendiri di web. Memaksa satu kanal saja menghilangkan calon pelanggan.

**Keputusan.** Booking tersedia di `/booking` dan lewat WhatsApp. Keduanya memakai katalog dan mesin slot yang sama. Pelanggan tetap tidak punya akun; web memakai kode booking + nomor WhatsApp untuk melihat/membatalkan.

**Konsekuensi.**
- Tidak ada login, password, atau profil pelanggan.
- Kode booking harus disimpan pelanggan; admin bisa membantu mencarikan.
- Satu slot tidak bisa dipakai dua kanal karena constraint database.

**Alternatif ditolak.** Web-only — kehilangan pelanggan yang sudah terbiasa chat. WhatsApp-only — tidak bisa menampilkan slot dan harga secara mandiri.

**Catatan.** Dua pintu booking tetap berlaku. ADR-020 hanya mengubah bagian “pelanggan tidak punya akun” menjadi akun opsional; guest booking tetap ada.

---

## ADR-019 — Peran owner, cashier, barber

**Status:** Accepted · **Tanggal:** 21 Nov 2026

**Konteks.** Satu password admin tidak cukup untuk barber, kasir, dan pemilik. Tidak ada pemisahan izin, tidak ada audit aktor, dan semua orang bisa melihat data yang sama. Istilah “admin” juga kabur: siapa yang boleh mengubah harga, promo, dan akun staf?

**Keputusan.** Empat peran: `owner`, `cashier`, `barber`, `customer`. Tidak ada role “admin”. Owner adalah pemilik bisnis dan satu-satunya yang boleh mengubah katalog, harga, promo, jam, user, dan melihat semua laporan. Cashier menjalankan operasional harian dan pembayaran. Barber melihat agenda dan komisi sendiri. Customer opsional (ADR-020). Staf login dengan akun pribadi + TOTP; tidak ada password bersama.

**Konsekuensi.**
- Perlu tabel `app_user`, session/role guard, audit actor, dan UI per peran.
- `ADMIN_PASSWORD` lama menjadi bootstrap owner, lalu dirotasi.
- Kasir tidak bisa mengubah harga/user; ini sengaja untuk mencegah penyalahgunaan.
- Barber tidak bisa melihat revenue total atau data pelanggan lain.
- Perlu proses create/reset akun staf oleh owner.

**Alternatif ditolak.** Tetap satu password admin — tidak ada audit, tidak ada least privilege. Menjadikan kasir sebagai pemilik — melanggar pemisahan tugas.

---

## ADR-020 — Akun customer opsional

**Status:** Accepted · **Tanggal:** 21 Nov 2026 · **Menggantikan:** ADR-018 (bagian akun)

**Konteks.** Pelanggan ingin melihat riwayat dan booking lagi tanpa mengetik ulang, tetapi memaksa login akan menambah friksi dan menurunkan conversion. OTP WhatsApp bergantung pada channel yang bisa gagal (Fonnte).

**Keputusan.** Booking tanpa akun tetap menjadi default. Customer boleh membuat akun dengan **nomor + password**. Guest booking bisa diklaim dengan kode + nomor. OTP WhatsApp opsional saat daftar/lupa password; jika gagal, verifikasi dibantu kasir/owner. Tidak ada login sosial, tidak ada password wajib untuk booking.

**Konsekuensi.**
- Perlu `customer_account` atau kolom auth di `customer`, hash password, rate limit, dan reset flow.
- Nomor belum tentu milik pendaftar sampai diverifikasi; data sensitif tetap dibatasi.
- Akun mempercepat repeat booking dan riwayat, tetapi bukan syarat.
- Keamanan customer lebih rendah dari staf; jangan beri akses ke data orang lain.

**Alternatif ditolak.** Wajib login — friksi. OTP saja — gagal total jika channel mati. Tanpa akun selamanya — tidak ada riwayat/retensi.

---

## ADR-021 — Fonnte sebagai provider WhatsApp

**Status:** Accepted · **Tanggal:** 21 Nov 2026 · **Risiko:** diterima

**Konteks.** Meta Cloud API resmi tetapi butuh verifikasi bisnis, template approval, dan biaya per pesan. BIMS ingin jalur yang lebih murah dan cepat. Fonnte adalah gateway **unofficial** yang populer di Indonesia, tetapi berisiko nomor dibanned.

**Keputusan.** Pakai Fonnte sebagai channel WhatsApp, di belakang antarmuka `WhatsAppProvider`. Web tetap sumber kebenaran; WhatsApp hanya notifikasi best-effort. Sediakan adapter Meta sebagai exit plan. Gunakan nomor khusus, consent/opt-out, rate limit, dan fallback `wa.me` manual.

**Konsekuensi.**
- Tidak ada jaminan SLA; nomor bisa banned kapan saja.
- Tidak perlu template approval; tetap tidak boleh spam.
- Pengiriman bisa gagal jika HP offline; admin harus bisa kirim manual.
- Token/webhook Fonnte harus disimpan di env dan divalidasi.
- Migrasi dari Meta membutuhkan perubahan adapter, webhook, dan status pengiriman.
- OTP keamanan tidak boleh bergantung hanya pada Fonnte.

**Alternatif ditolak.** Meta-only — biaya/verifikasi. Manual `wa.me` saja — tidak ada otomasi/reminder.

---

## ADR-022 — Rekap in-app, CSV, print, digest WA

**Status:** Accepted · **Tanggal:** 21 Nov 2026

**Konteks.** Pemilik butuh angka harian, mingguan, dan bulanan; kasir butuh tutup hari; akuntan butuh file. BI berbayar dan sinkronisasi Sheets dua arah terlalu berat untuk satu shop.

**Keputusan.** Rekap utama di aplikasi (Postgres), dengan export CSV dan tampilan cetak. Digest WhatsApp ke owner: harian setelah tutup, mingguan Senin, bulanan tanggal 1; teks agregat dan bisa dimatikan. Revenue dihitung **cash basis** dari `paid_at`; booking dihitung dari `start_at` lokal. Refund mengurangi hari refund.

**Konsekuensi.**
- Perlu tabel `payment` dan `commission` sebelum rekap penuh.
- Angka booking dan uang bisa berbeda hari; ini disengaja dan harus dijelaskan di UI.
- Digest WA menambah biaya pesan; batasi ke owner.
- Tidak ada BI berbayar, tidak ada sinkronisasi Sheets otomatis.

**Alternatif ditolak.** Rekap manual di Sheets — lambat dan rawan selisih. BI berbayar — tidak sepadan.

---

## ADR-023 — Pola UI panel staf: KPI, antrean kartu, navigasi tanggal tunggal

**Status:** Accepted · **Tanggal:** 8 Des 2026

**Konteks.** Audit panel di browser menemukan: tombol aksi terlalu kecil, status "Pending" berbahasa campur, tanggal tampil dua kali, navigasi tanggal Kasir dan Rekap berbeda (dengan tombol bulat raksasa di Rekap), dan tidak ada ringkasan angka di atas daftar. Rujukan niche: dashboard barbershop di Dribbble (Taqwah "BARBER – Salon Dashboard", Tim "Barbershop Management Dashboard").

**Keputusan.**
- Setiap halaman panel: penanda peran kecil → judul → keterangan → (navigasi tanggal) → **baris KPI** → panel isi.
- KPI memakai `.kpi` (satu kartu utama hijau gelap + kartu lain), bukan chip kecil.
- Antrean memakai kartu booking dengan **garis status di kiri** dan **satu aksi utama per status** (Konfirmasi → Selesai → Bayar).
- Navigasi tanggal satu komponen, `DateNav` (`src/components/date-nav.tsx`), dipakai Kasir, Rekap kasir, dan Rekap owner (hari, minggu, atau bulan).
- Bahasa Indonesia penuh pada label status ("Menunggu", bukan "Pending"); teks kecil minimal 0,8 rem.
- Gaya panel ada di `src/app/panel.css`, dimuat terakhir.

**Konsekuensi.** Panel konsisten untuk owner, kasir, dan barber. Tombol Export CSV hanya di halaman Rekap. Kartu KPI Kasir menghitung pemasukan dari pembayaran yang tercatat pada tanggal itu.

**Alternatif ditolak.** Tabel padat ala spreadsheet — sulit dibaca di HP kasir.

---

## ADR-024 — Wilayah fungsi `sin1` dan cache sesi per request

**Status:** Accepted · **Tanggal:** 8 Des 2026

**Konteks.** Database Neon ada di `ap-southeast-1` (Singapura), sedangkan fungsi Vercel berjalan di wilayah bawaan (AS). Setiap query menyeberang benua, dan layout serta halaman staf sama-sama memeriksa sesi (dua query identik per request).

**Keputusan.** `vercel.json` memasang `regions: ["sin1"]`. `getStaffSession` dan `getCustomerSession` dibungkus `cache()` React sehingga satu request hanya satu query sesi. Segmen `cashier`, `owner`, `barber`, dan `account` punya `loading.tsx` (kerangka) dan `error.tsx` (coba lagi). Logo di-cache lewat header `/brand/*`.

**Konsekuensi.** Latensi per query turun; berpindah menu terasa instan karena kerangka tampil lebih dulu. Bila database dipindah wilayah, ubah `regions` agar tetap berdekatan.

**Alternatif ditolak.** Memindah database ke AS — pelanggan dan toko ada di Indonesia.

---

## ADR-025 — Identitas visual: logo BIMS "Barber and Shop"; repo publik

**Status:** Accepted · **Tanggal:** 8 Des 2026

**Konteks.** Klien menyerahkan logo resmi (ikon "SB" + teks BIMS + "BARBER AND SHOP"). Sebelumnya aplikasi memakai huruf "B" sementara.

**Keputusan.** Logo dipasang sebagai ikon transparan putih (latar gelap) dan hijau (latar terang) di `public/brand/`, dipakai komponen `Brand` (header, footer, sidebar, login, daftar), favicon (`src/app/icon.png`), ikon iOS (`apple-icon.png`), dan gambar pratinjau tautan (`opengraph-image.png`). Subjudul merek menjadi "Barber and Shop". Berkas sumber logo disimpan di `public/brand/bims-logo-source.jpg`. Repo kode dibuat **publik** di https://github.com/ridwanafazn/bims-barber atas permintaan klien; rahasia tetap di environment Vercel dan `.env*` yang di-ignore.

**Konsekuensi.** Kode dan dokumen terlihat publik: jangan menaruh token, password, atau data pelanggan di repo maupun docs.

**Alternatif ditolak.** Menggambar ulang logo sebagai SVG — berisiko mengubah bentuk merek tanpa persetujuan klien.

---

## ADR-026 — Kedalaman dan tekstur tanpa gradasi

**Status:** Accepted · **Tanggal:** 8 Des 2026

**Konteks.** Tampilan sebelumnya rata dan terasa membosankan. Klien meminta tekstur, kedalaman, dan visual sederhana yang relevan, tetapi tanpa efek kilap atau gradasi yang mengganggu; bayangan boleh.

**Keputusan.** Lapisan visual tambahan di `src/app/depth.css`: bintik kertas halus, bayangan berlapis, tombol bertepi keras yang bisa "ditekan", isian terbenam, kartu booking bergaya tiket. Tata letak panel kasir dan owner dibagi dua kolom dengan kolom samping yang berisi informasi yang dibutuhkan saat bekerja.

**Revisi (8 Des 2026).** Pinstripe pada permukaan hijau, garis tiang barber, dan pola garis di keadaan kosong awalnya ikut ditambahkan, lalu dihapus semua atas permintaan klien: arsiran diagonal terasa mengganggu. Aturan tetap: tidak ada arsiran/garis diagonal di halaman mana pun.

**Konsekuensi.** Berkas CSS bertambah ±19 KB (tidak terkompresi); tekstur adalah SVG kecil yang di-tile sehingga tidak ada gambar besar. Perlu dicek di layar nyata bahwa bintik tidak terlihat kotor. Cetak dibersihkan lewat `@media print`.

**Alternatif ditolak.** Gradasi lembut dan efek kaca (glassmorphism) — ditolak klien. Foto latar — tidak ada aset dan memperberat halaman.


## ADR-027 — Tipografi: Bebas Neue + Poppins

**Status:** Accepted · **Tanggal:** 9 Des 2026

**Konteks.** Klien meminta font Bebas Neue dan Poppins, atau mengikuti thecutrumah.com. Situs tersebut memakai Bebas Neue untuk judul dan Poppins untuk isi (dicek dari CSS-nya).

**Keputusan.** Judul (h1–h4), nama brand, angka KPI, dan jam memakai Bebas Neue; semua teks isi, formulir, dan tombol memakai Poppins 400/500/600/700. Dimuat lewat `@fontsource/bebas-neue` dan `@fontsource/poppins` (subset latin, ±45 KB woff2). Menggantikan Bricolage Grotesque dan Archivo; paketnya dicabut. Bebas Neue hanya satu bobot, maka `font-synthesis-weight: none` dipasang dan elemen kecil berfont judul dibesarkan.

**Konsekuensi.** Poppins ±8 % lebih lebar sehingga layout padat (baris antrean kasir, pil navbar di 360 px) perlu disesuaikan — dicatat di [rencana 17](./17-rencana-ui-ux-9-des-2026.md) (A3, A4, B3). Judul otomatis huruf besar.

**Alternatif ditolak.** Mempertahankan font lama — tidak sesuai permintaan klien. Tinos (serif di thecutrumah.com) — tidak dipakai di BIMS.


## ADR-028 — Ilustrasi garis sebagai lapisan latar di belakang teks

**Status:** Accepted · **Tanggal:** 10 Des 2026

**Konteks.** Klien ingin bagian halaman tidak rata: ikon relevan, dan latar garis/vektor, tetapi tidak berlebihan. Percobaan pertama menaruh ilustrasi di dalam alur (di samping judul) dan mendorong teks ke pinggir; klien menolaknya.

**Keputusan.** Ilustrasi garis orisinal (`src/components/line-art.tsx`: kursi, cermin, gunting, sisir; stroke `currentColor`, `vector-effect: non-scaling-stroke`, `aria-hidden`) dipasang sebagai lapisan `.section-art` (`position:absolute; z-index:-1`, induk `isolation: isolate`) di belakang teks dengan opasitas 9–14 %. Teks tetap di posisi aslinya. Dipakai di hero, "Tiga langkah", "Rambut yang tepat…", `/booking`, `/booking/manage`. Aturan ADR-026 tetap: tanpa garis diagonal/arsiran. Watermark teks "BIMS" di hero dipertahankan; sisir hero dihapus karena menimpanya.

**Konsekuensi.** Tanpa gambar bitmap (hanya SVG inline kecil). Bagian pemakai `overflow: hidden` (hero, langkah, manifesto) atau `overflow-x: clip` (halaman booking) agar tidak melebar di ponsel. Gambar garis referensi dari klien tidak dipakai karena lisensinya tidak jelas.

**Alternatif ditolak.** Foto latar (tidak ada aset, berat); ilustrasi di dalam alur (mendorong teks).

## ADR-029 — Tautan rekap WhatsApp membawa kode dan nomor; rekap "dibuat" dibatasi

**Status:** Accepted · **Tanggal:** 10 Des 2026

**Konteks.** Klien ingin pesan WhatsApp langsung membuka booking tanpa mengetik ulang. Di sisi lain, rekap "booking tercatat" dikirim otomatis ke nomor yang diisi di web, sehingga nomor sembarang bisa dibanjiri pesan.

**Keputusan.** (1) Pesan "booking tercatat" dan "jadwal diganti" memuat `/booking/manage?code=<kode>&phone=<nomor>`; halaman kelola mengisi formulir dan mencari otomatis. Kode dan nomor memang dua syarat membuka booking, dan tautan hanya dikirim ke nomor pemiliknya. (2) Rekap "dibuat" dilewati bila pelanggan yang sama sudah membuat lebih dari satu booking dalam 10 menit terakhir (`RECAP_COOLDOWN_MS`, `countRecentBookings`); dicatat sebagai `booking.recap_skipped_cooldown`. Rekap batal dan ganti jadwal tidak dibatasi. Pengiriman best-effort lewat `after()`; kegagalan tidak menggagalkan booking.

**Konsekuensi.** Nomor ikut berada di URL (riwayat browser, log server); memindahkannya ke fragmen `#` mengurangi itu, belum diputuskan. Saat menguji beruntun dengan nomor yang sama, pesan ke-2 dan seterusnya dalam 10 menit tidak terkirim; ini perilaku yang dimaksud, bukan galat. Kode tetap tampil di layar "Booking masuk".

**Alternatif ditolak.** Mengirim semua rekap tanpa batas (risiko spam ke nomor orang lain); menaruh nomor di fragmen (ditunda).

---

## Template ADR baru

```md
## ADR-0XX — Judul

**Status:** Proposed · **Tanggal:** YYYY-MM-DD

**Konteks.** Apa masalah dan batasannya.

**Keputusan.** Apa yang dipilih.

**Konsekuensi.** Apa yang jadi lebih mudah, lebih sulit, dan apa risikonya.

**Alternatif ditolak.** Apa lagi yang dipertimbangkan dan kenapa tidak.
```

---

## Keputusan yang masih terbuka

| # | Keputusan | Pemilik | Target |
|---|---|---|---|
| O-01 | Auto-confirm booking atau tetap Pending | Klien | Sebelum M2 |
| O-02 | Region DB & retensi log | Eng | Sebelum M1 |
| O-03 | Model LLM utama & fallback | Eng | Sebelum M2 |
| O-04 | Kebijakan DP untuk jam peak | Klien | Sebelum M4 |
| O-05 | Nasib panel admin lama (pensiun/ dilindungi) | Klien + Eng | Sebelum pilot |
| O-06 | Nama produk publik | Klien | Sebelum M5 |
