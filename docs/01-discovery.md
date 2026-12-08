> **Status:** Selesai (audit 20 Nov 2026) · **Dokumen berikutnya:** [PRD](./02-prd.md) · [Peta dokumen](./README.md)

# Discovery — BIMS Barber (Kasomalang, Subang Selatan)

Tanggal audit: 20 Nov 2026
Sumber: profil Instagram @bimsbarber_, percakapan WhatsApp Business, `bookingbims.blogspot.com`, bundel klien Apps Script (`/exec` dan `/exec?page=admin`).

---

## 1. Ringkasan

BIMS bukan calon klien yang mulai dari nol. Mereka **sudah punya sistem operasional sendiri** yang cukup lengkap: booking online, database pelanggan, kasir, buku kas, laporan laba-rugi & komisi, manajemen barber/libur/promo. Semuanya dibangun di atas **Google Apps Script + Google Sheets**, dibungkus **Blogger** agar punya URL.

Yang belum mereka punya bukan "aplikasi booking", melainkan: **kepercayaan brand (domain & URL), otomasi konfirmasi/reminder, dan penjadwalan yang sadar durasi**. Ini yang menentukan arah pekerjaan kita.

---

## 2. Profil bisnis

| Item | Nilai |
|---|---|
| Nama | BIMS — "Konsultan Rambut" (bukan sekadar barbershop) |
| Kategori | Barber Shop |
| Lokasi | Kasomalang, Subang Selatan, Kab. Subang, Jawa Barat |
| Jam buka (IG) | Setiap hari 09.00–19.00 |
| Positioning | "Barbershop Andalan di Subang Selatan" + gratis konsultasi |
| Bahasa | Indonesia casual + Sundanese (`punten`, `muhun`, `upami`) |
| Kontak utama | WhatsApp (bukan telepon, bukan email) |
| Model | Walk-in + booking, bayar di tempat (tidak ada DP) |

Implikasi: pasar lokal, radius kecil, harga sensitif, hubungan personal kuat. Pelanggan memilih **barber tertentu** ("sama A Alin"), bukan sekadar memilih jam.

---

## 3. Aset digital yang dimiliki sekarang

| Aset | Kondisi |
|---|---|
| Instagram @bimsbarber_ | 132 posts, 484 followers, 476 following. 4 highlight: How to Book, Haircut, Barbershop, Sharing. Bio memuat WA, Maps, dan link booking. |
| WhatsApp Business | Ada auto-reply/greeting yang mengarahkan ke link booking. Percakapan masih manual, campur Sunda. |
| Google Maps | Listing aktif, dibagikan lewat `maps.app.goo.gl`. |
| Situs booking | `bookingbims.blogspot.com` — halaman Blogger kosong berisi iframe layar penuh ke Apps Script. |
| Aplikasi konsumen | Login/daftar via No. WA, pilih barber → tanggal → jam → layanan → konfirmasi, riwayat booking, profil, kotak saran. |
| Panel admin | Dashboard omzet, booking (Pending/Selesai/Batal), **Kasir** (transaksi in/out, diskon, produk, buku kas), **Manajemen** (layanan, produk+stok, barber+komisi, libur & blokir jadwal, pelanggan+import CSV, lembur), **Laporan** (performa, laba-rugi, transaksi, komisi, lembur, export Excel/CSV), promo, hak akses multi-user. |
| Database | Google Sheets (fungsi `setupDatabase`, `getSpreadsheetDb`, sheet layanan/produk/barber/pelanggan/promo/transaksi). |
| Penyimpanan foto | Google Drive (fungsi `uploadFoto`). |
| Backend | 73 fungsi Apps Script dalam satu deployment publik. |
| Design system | Hijau tua `#0f4d3b`, kartu radius 16px, mobile-first max-width 480px. |

---

## 4. Arsitektur saat ini

```
Instagram / Google Maps / WhatsApp
              │
              ▼
bookingbims.blogspot.com        ← Blogger sebagai "casing" URL
              │  <iframe> full screen
              ▼
script.google.com/macros/s/AKfy.../exec
   ├── (default)  → "Barbershop - Konsumen"
   └── ?page=admin → "Barbershop - Admin"
              │
              ▼
   Google Sheets (DB)  +  Google Drive (foto)
```

Catatan teknis:
- Iframe wajib karena URL `script.google.com/macros/.../exec` tidak layak dibagikan ke pelanggan.
- Loader menampilkan progres palsu 1%→98% lalu menunggu `getKonsumenInitData()`; cold start Apps Script membuat first paint terasa lambat.
- Semua perhitungan slot dilakukan **di browser**, bukan di server.

---

## 5. Alur booking hari ini (end-to-end)

1. Pelanggan datang dari IG bio / link WA / Maps.
2. Masuk ke Blogger → iframe Apps Script.
3. Wajib **daftar atau login pakai nomor WA** (tanpa OTP/password).
4. Pilih barber → kalender → slot jam → layanan → konfirmasi.
5. Sistem menyimpan booking dengan status **Pending**.
6. Layar sukses menampilkan kode `BK...` dan tombol "Konfirmasi ke Admin".
7. Pelanggan **screenshot kartu booking** lalu kirim ke WhatsApp admin (terbukti di chat: kartu "Riwayat Booking — Pending" dikirim manual).
8. Admin membalas manual, lalu menandai Selesai/Batal di panel.
9. Tidak ada reminder otomatis ke pelanggan.

---

## 6. Yang sudah kuat (jangan dirusak)

- **Data & pembukuan sudah rapi.** Ada buku kas, laba-rugi, komisi per barber, lembur. Pemilik adalah operator yang sadar angka.
- **Model data lengkap**: layanan, produk+stok, barber, pelanggan, promo, libur toko/rutin/khusus, blokir slot, aturan minimal advance.
- **Multi-user dengan hak akses** — siap untuk tim.
- **Copywriting lokal** sudah pas: bahasa manusia, bukan bahasa sistem.
- **Konsistensi visual** hijau/kartu sudah terbentuk dan bisa dipakai ulang.

---

## 7. Temuan & friksi

### P0 — Berdampak langsung ke omzet/kepercayaan

1. **Status "Pending" tapi layar sukses bilang "sudah dikonfirmasi".** Pelanggan mengira selesai, admin masih harus memproses. Bukti: kartu riwayat di WA berstatus `Pending`.
2. **Konfirmasi masih manual via WA + screenshot.** Tidak ada notifikasi otomatis ke admin maupun pelanggan. Ini sumber utama kerja admin dan risiko no-show.
3. **Slot per jam, tidak sadar durasi layanan.** `renderTimes()` membuat slot `09:00, 10:00, ...` dan mengecek bentrok hanya jika `time` sama persis. Layanan 45–60 menit bisa menabrak booking berikutnya. Slot jam tutup juga ikut ditawarkan (`h <= endHour`).
4. **Tombol "Konfirmasi ke Admin" rusak.** `konfirmasiWA()` memanggil `document.getElementById('waLink')`, padahal elemen `waLink` tidak ada di markup → `TypeError`, tombol tidak bereaksi.
5. **URL belum kredibel.** `bookingbims.blogspot.com` + domain `script.google.com` di belakangnya. Untuk layanan berbayar, ini menurunkan trust dan tidak bisa dipakai di materi promosi/iklan dengan rapi.

### P1 — Risiko privasi & kualitas

6. **Login hanya nomor WA.** Siapa pun yang tahu/menebak nomor bisa masuk sebagai pelanggan tersebut dan melihat nama, nomor, **alamat lengkap**, serta riwayat booking. `getUserBookings(phone)` menerima nomor apa pun.
7. **Alamat lengkap wajib saat daftar.** Tidak relevan untuk barbershop walk-in, menambah friksi tepat di titik konversi pertama.
8. **Panel admin publik di `?page=admin`**, satu kredensial username/password, sesi disimpan di `localStorage`. Tidak ada rate limit/2FA.
9. **Data booking dikirim ke browser semua pelanggan.** `getLatestBookings()` mengembalikan seluruh booking untuk dihitung di klien — perlu dipastikan field-nya minimal, dan ini tidak akan scale.
10. **Sisa data demo di produksi.** Layar konfirmasi & sukses menampilkan tanggal hardcoded `17 September 2026`; placeholder kode `BK260917001`. Pelanggan sering screenshot layar ini.

### P2 — Pertumbuhan

11. **Tidak ada retensi.** Tidak ada reminder "waktunya cukur lagi" (siklus 3–5 minggu), tidak ada loyalty/paket, tidak ada re-engagement.
12. **Home → layanan tidak memilih layanan.** Kartu layanan di beranda memanggil `navClick('barbers')`, jadi pilihan layanan tidak terbawa.
13. **Positioning "Konsultan Rambut" tidak tercermin di produk.** Copy aplikasi masih "Mau cukur rambut model apa hari ini?" — padahal jualannya konsultasi.
14. **484 followers** → akuisisi masih offline/referral. Website belum menjadi mesin akuisisi (tidak ada halaman publik yang terindeks, konten, atau bukti sosial).

---

## 8. Posisi kita

Mereka sudah punya **sistem**, belum punya **produk digital yang layak dijual**. Jangan tawarkan "website booking" — akan terasa redundan.

Tiga lapis nilai yang bisa dijual:

1. **Trust layer** — domain sendiri, halaman publik yang cepat & terindeks, identitas "Konsultan Rambut" yang konsisten, bukti sosial.
2. **Automation layer** — konfirmasi otomatis, reminder H-1 & pasca-cukur, reschedule/cancel mandiri, durasi-aware scheduling, anti no-show.
3. **Growth layer** — database pelanggan jadi aset: repeat reminder, promo tersegmen, loyalty, laporan retensi.

Yang wajib dijaga: **jangan mematikan operasional harian mereka**. Sheets + panel admin adalah sumber kebenaran. Migrasi harus bertahap, dengan ekspor data (mereka sudah punya `importPelangganCSV` dan export Excel/CSV).

---

## 9. Yang perlu dikonfirmasi ke pemilik

1. Berapa barber aktif, jam kerja masing-masing, dan durasi tiap layanan?
2. Berapa persen booking yang no-show / batal / dipindahjadwalkan per bulan?
3. Apakah WhatsApp memakai API (Fonnte/WABLAS/Qontak) atau manual? Fungsi `saveNotifikasiSettings` dan `saveFirebaseSettings` mengindikasikan pernah ada rencana notifikasi.
4. Apakah Sheets dipakai bersamaan oleh kasir setiap hari (risiko locking)?
5. Siapa yang memegang akun Google pemilik deployment — apakah kita mendapat akses?
6. Target 6–12 bulan: menambah barber/cabang, atau menaikkan harga & okupansi?
