# 18 — Aset portofolio (10 Des 2026)

**Status:** Banner dan screenshot dibuat; belum diunggah ke situs portofolio dan belum di-commit.
**Halaman tujuan:** https://ridwanafazn.my.id/projects/bims-barber (banner di Cloudinary dengan ID `portfolio/bims-barber`, 1600 × 900, tampil di atas ringkasan proyek).

## 1. Isi folder `portfolio/`

| Berkas | Ukuran | Kegunaan |
|---|---|---|
| `bims-barber-banner.png` | 1600 × 900 | Banner halaman proyek (menggantikan banner lama yang masih bermerek "B · Konsultan Rambut") |
| `bims-barber-banner@2x.png` | 3200 × 1800 | Versi tajam untuk layar retina; unggah ini bila Cloudinary membatasi lebar 1600 lewat `c_limit` |
| `bims-barber-galeri-mobile.png` | 2400 × 1230 | Lima ponsel berbingkai (Beranda, Pilih layanan, Pilih jam, Kelola booking, Masuk) di latar krem |
| `mobile/01…08-*.png` | 1170 × 2532 | Layar mentah 390 × 844 px pada skala 3×: Beranda, Tiga langkah, Lokasi, Pilih layanan, Pilih jam, Kelola booking, Masuk, Daftar |

Total ±19 MB. Repo ini publik, jadi folder dibiarkan di working tree sampai pemilik memutuskan: commit, simpan di luar repo, atau hanya unggah ke Cloudinary.

## 2. Rancangan banner

Latar hijau hutan `#0b3b2e` dengan bintik halus dan watermark logo BIMS 5 %; teks Bebas Neue + Poppins, aksen limau `#d9f06b` (sama dengan [DESIGN.md](../DESIGN.md)). Kiri: logo, "BIMS Front Desk · Studi kasus", judul "Booking tanpa antre.", satu kalimat deskripsi, tiga chip (4 peran akses, Rekap WhatsApp, Anti-bentrok di database), dan baris Peran / Stack / Status. Kanan: tiga ponsel bertumpuk berisi layar asli (Pilih layanan, Beranda, Pilih jam). Tidak ada ilustrasi bergaya garis di sisi teks karena menabrak kalimat.

## 3. Cara membuat ulang

1. Bangun versi terbaru (`npm run build`) dan jalankan lokal (`next start -p 3100`), atau arahkan ke produksi.
2. Chrome headless dikendalikan lewat Chrome DevTools Protocol (tanpa paket tambahan; Node 22+ punya `WebSocket`): emulasi perangkat 390 × 844, skala 3×, agen pengguna iPhone; navigasi ke halaman, tunggu `document.fonts.ready`, lalu `Page.captureScreenshot`.
3. Layar "Pilih layanan" dan "Pilih jam": isi `#booking-service`, `#booking-barber`, `#booking-date` (Jumat, 11 Des 2026) lewat setter `value` + event `change`, klik jam 14:00, isi nama dan nomor contoh. **Formulir tidak dikirim**; tidak ada booking atau pesan WhatsApp yang dibuat.
4. Scroll ke judul bagian dengan jarak 125 px dari atas agar navbar melayang tidak menutup judul.
5. Banner dan galeri dirakit sebagai HTML (font dari `node_modules/@fontsource`, logo dari `public/brand/`, bingkai ponsel dari CSS) lalu dirender dengan cara yang sama.

Skrip perakit disimpan di folder sementara sesi, bukan di repo. Bila perlu otomatisasi tetap, pindahkan ke `scripts/` bersama catatan di dokumen ini.

## 4. Aturan konten

- Hanya halaman publik. Panel kasir, owner, dan barber butuh login dan database berisi booking uji dengan data asli pemilik; tangkapan panel menunggu akun uji dengan data contoh.
- Nilai di formulir ("Raka Pratama", `081234567890`) adalah contoh. Jangan mengganti dengan data pelanggan nyata.
- Gambar referensi pihak ketiga tidak dipakai; semua visual berasal dari aplikasi sendiri dan ilustrasi garis orisinal ([ADR-028](./09-decisions.md)).

## 5. Temuan saat pengambilan layar

Di ponsel, gunting latar hero menimpa angka "Konsultasi: Gratis" dan "Lokasi". Diperbaiki di `src/app/depth.css` (≤ 760 px: gunting pindah ke ruang kosong di kanan judul, lebar 52 vw), commit `6f1a022`, sudah di produksi.

## 6. Langkah berikut

- Unggah banner ke Cloudinary dengan ID `portfolio/bims-barber` (atau ganti URL di halaman proyek).
- Bila halaman proyek mendukung galeri, tambahkan `bims-barber-galeri-mobile.png` dan layar mentah.
- Tangkap panel staf setelah ada akun uji dan data contoh; tambahkan ke folder `portfolio/staf/`.
