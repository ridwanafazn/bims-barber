# Peta situs & alur navigasi

Tiga area, masing-masing satu kerangka menu yang tetap.

## 1. Publik (tanpa login) — `SiteHeader`
Menu selalu sama: **Beranda · Booking · Kelola booking · Akun**.

| Halaman | Fungsi |
|---|---|
| `/` | Landing (navbar melayang berisi Kelola booking + Booking; footer padat dengan ikon Instagram/WhatsApp/Maps; triple-klik ruang kosong tengah -> `/dashboard`) |
| `/booking` | Pesan slot |
| `/booking/manage` | Lihat / ganti jadwal / batalkan dengan kode + nomor WA. Tautan di pesan WhatsApp memakai `?code=&phone=` dan langsung mencari |
| `/register`, `/login` | Buat akun pelanggan / masuk (semua peran). Panel kiri berlatar logo BIMS; formulir padat dua kolom |

`Akun` -> `/dashboard`, yang mengarahkan sesuai sesi:
belum masuk -> `/login`, pelanggan -> `/account`, staf -> beranda perannya.

## 2. Pelanggan (akun opsional) — `CustomerShell`
Header publik yang sama + tab **Booking saya** (`/account`) dan **Keamanan** (`/security`).

## 3. Staf — `StaffShell` (menu samping, bisa dilipat)
| Peran | Menu |
|---|---|
| Owner (`/owner`) | Ringkasan, Katalog, Jadwal, Rekap, Tim, Kasir, Keamanan |
| Kasir (`/cashier`) | Hari ini, Walk-in, Rekap, Keamanan |
| Barber (`/barber`) | Jadwal, Keamanan |

Isi tiap halaman panel mengikuti pola di [05 — Design & UX §11](./05-design-ux.md) (KPI, antrean kartu, `DateNav`).
Berpindah menu menampilkan kerangka (`loading.tsx`); galat halaman menampilkan tombol "Coba lagi" (`error.tsx`).

| Halaman staf | Isi |
|---|---|
| `/cashier` | KPI hari ini, antrean (kiri); giliran berikutnya + kas tanggal itu (kanan); cari, aksi status & bayar |
| `/cashier/new` | Tambah walk-in |
| `/cashier/reports` | Rekap harian, tutup kas, Export CSV, cetak |
| `/owner` | KPI toko dan antrean berikutnya (selebar konten; navigasi hanya lewat sidebar) |
| `/owner/catalog` | Tab Layanan \| Barber (satu panel per klik; `?tab=barber`) |
| `/owner/reports` | Rekap harian / mingguan / bulanan |
| `/barber` | Jadwal 7 hari, tandai selesai |

Akun staf dibuat owner di `/owner/users`. Owner pertama: username `owner`,
password dari `ADMIN_PASSWORD` (`.env.local`).
