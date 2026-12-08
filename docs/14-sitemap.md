# Peta situs & alur navigasi

Tiga area, masing-masing satu kerangka menu yang tetap.

## 1. Publik (tanpa login) — `SiteHeader`
Menu selalu sama: **Beranda · Booking · Kelola booking · Akun**.

| Halaman | Fungsi |
|---|---|
| `/` | Landing (navbar melayang; triple-klik ruang kosong tengah -> `/dashboard`) |
| `/booking` | Pesan slot |
| `/booking/manage` | Lihat / ganti jadwal / batalkan dengan kode + nomor WA |
| `/register`, `/login` | Buat akun pelanggan / masuk (semua peran) |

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

Akun staf dibuat owner di `/owner/users`. Owner pertama: username `owner`,
password dari `ADMIN_PASSWORD` (`.env.local`).
