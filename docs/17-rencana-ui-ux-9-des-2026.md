# 17 — Rencana perbaikan UI/UX (9 Des 2026)

**Status:** Rilis 1, 2, dan 3 selesai (9 Des 2026), seluruh butir A, B, dan C. Tindak lanjut tinjauan klien 10 Des 2026 (Rilis 4) tercatat di bagian 7. Dokumen ini arsip rencana; keadaan terkini ada di [05 Design & UX](./05-design-ux.md).
**Sumber:** tinjauan klien atas tampilan lokal setelah pergantian font (screenshot: beranda desktop, klik "Layanan", `/account`, `/owner`, `/owner/catalog`, `/cashier`, panel owner di 390 px, beranda di 360 px).
**Terkait:** [05 Design & UX](./05-design-ux.md) bagian 12–14, [ADR-026](./09-decisions.md), [ADR-027](./09-decisions.md).

## 1. Temuan klien dan analisis

| # | Temuan klien | Penyebab / analisis | Ruang lingkup |
|---|---|---|---|
| T1 | Tautan "Layanan" di navbar mengarah ke posisi tidak jelas | `#layanan` menempel pada kartu "Pilih layanan" di dalam hero (`src/app/page.tsx`, `hero-art`). Setelah klik, kartu menempel di bawah navbar melayang dan judul hero terpotong. Bagian "layanan" tidak punya seksi sendiri, jadi tautan ini menyesatkan. | Hapus dari navbar desktop dan menu hamburger; hapus `id="layanan"` yang tak terpakai. |
| T2 | "Tampilan pelanggan jelek" | Belum spesifik. Dari screenshot `/account`: nama pelanggan sebagai h1 Bebas Neue sangat besar dan mendominasi; nomor telepon mentah (`6285156020535`); dua baris tombol dan tab menumpuk sebelum isi; keadaan kosong berupa kotak putus-putus besar; kode booking monospasi lebih menonjol daripada layanan dan jam; jarak vertikal antar blok terlalu longgar. Halaman booking dan kelola booking memakai pola yang sama. | Penyegaran layar pelanggan: `/account`, `/booking`, `/booking/manage`. Rincian di bagian 3 (Paket C). |
| T3 | Menu di kanan bawah dashboard owner tidak perlu | Kartu "Kelola toko" (Katalog, Jadwal, Rekap, Tim, Keamanan) di `.owner-rail` menggandakan sidebar. | Hapus `.owner-rail`; antrean jadi selebar konten. |
| T4 | Layanan dan barber dibuat kiri-kanan | `/owner/catalog` menumpuk dua panel panjang. Formulir layanan sangat tinggi (harga promo, jam promo, hari promo). Diartikan sebagai dua kolom berdampingan. | Grid dua kolom di ≥ 1180 px; satu kolom di bawahnya. Isi formulir dibuat ringkas dengan container query. |
| T5 | Cetak PDF tidak compact, terlalu banyak ruang kosong | CSS cetak hanya menyembunyikan sidebar. Judul halaman besar (Bebas Neue 4–6.6 rem), padding panel penuh, `break-inside: avoid` pada panel besar membuat halaman terpotong dengan ruang kosong, formulir tutup kas ikut tercetak, ada dua blok `@media print` terpisah (`fase4.css`, `depth.css`). | Stylesheet cetak khusus: A4, margin 12 mm, huruf 9–10 pt, KPI satu baris, daftar layanan dan barber berdampingan, tanpa formulir. |
| T6 | Tampilan mobile belum hamburger | Hamburger hanya ada di navbar publik. Panel staf di ≤ 920 px menampilkan sidebar sebagai blok atas dengan tautan menggulung (screenshot panel owner 390 px). Selain itu, di 360 px tombol hamburger beranda **terpotong di tepi kanan** karena Poppins lebih lebar. | Panel staf: laci samping (off-canvas) dengan tombol hamburger di topbar. Beranda: perbaiki lebar pil di ≤ 400 px. |
| B1 | (Temuan tambahan) Antrean kasir: nama pelanggan tumpang tindih dengan "LUNAS Rp 25.000 Cash" | Setelah ganti ke Poppins (lebih lebar) kolom utama baris antrean menyempit di layout dua kolom; nama terpecah tiga baris dan blok pembayaran menimpanya. | Baris antrean memakai container query: kolom samping turun ke bawah bila sempit. |
| B2 | (Risiko) Poppins ±8 % lebih lebar dari Archivo | Teks panel yang dulu muat bisa meluap. Panel staf belum diperiksa setelah ganti font. | Audit overflow semua halaman staf di 1280 / 390 px. |

Catatan tafsir: T2 dan T4 diartikan seperti di atas; bila maksud klien berbeda (mis. T4 = tabel baris-kolom), perbaiki sebelum Paket terkait dikerjakan.

## 2. Keputusan desain

1. **Satu sumber navigasi.** Panel staf hanya memakai sidebar (desktop) atau laci (mobile). Tidak ada kartu tautan yang menggandakannya (T3). Kartu ringkasan informasi (Giliran berikutnya, Kas tanggal ini) tetap karena memberi data, bukan navigasi.
2. **Tidak ada tautan ke tempat yang tidak punya tujuan jelas.** Navbar beranda awalnya berisi: Cara booking, Lokasi, Kelola booking (T1); sejak 10 Des 2026 hanya Kelola booking dan tombol Booking. Aksi utama "Booking sekarang" tetap terlihat.
3. **Mobile staf = laci samping.** Pola: topbar ramping (hamburger, nama halaman) → laci menggeser dari kiri dengan scrim; tutup lewat Esc, ketuk di luar, pilih tautan, pindah halaman. Mengganti perilaku toggle sidebar di ≤ 920 px; mode ciut (ikon saja) di desktop tidak berubah.
4. **Cetak punya stylesheet sendiri** (satu blok, satu berkas) dan target jumlah halaman: rekap harian 1 halaman A4; mingguan/bulanan ≤ 2.
5. **Layar sempit diuji di 320, 360, 390 px**, bukan hanya 390.

## 3. Paket kerja

### Paket A — Rapikan cepat (± setengah hari)
| ID | Pekerjaan | Berkas utama | Selesai bila |
|---|---|---|---|
| A0 ✅ | Commit pergantian font (Bebas Neue + Poppins, ADR-027), sudah selesai dan lulus `tsc`, 134 tes, `next build` | `layout.tsx`, `globals.css`, `depth.css`, `package.json` | Ada di `main` |
| A1 ✅ | Hapus tautan "Layanan" (navbar + hamburger) dan `id="layanan"` (T1) | `landing-header.tsx`, `page.tsx` | Tidak ada `#layanan` tersisa |
| A2 ✅ | Hapus kartu "Kelola toko" dan `.owner-rail`; antrean selebar konten; bersihkan CSS `.quick-grid`/`.owner-rail` yang yatim (T3) | `owner/page.tsx`, `depth.css`, `globals.css` | Dashboard owner tanpa menu ganda |
| A3 ✅ | Perbaiki tumpang tindih baris antrean kasir (B1). Daftar antrean menjadi container; di ≤ 860 px kolom samping turun ke bawah, badge pembayaran boleh membungkus | `depth.css` | Nama panjang ("Ridwan Ahmad Fauzan") tidak menimpa pembayaran di 1280, 1440, 1920, 390 px |
| A4 ✅ | Audit overflow Poppins di semua halaman staf (B2) | — | Tidak ada elemen melebihi lebar layar. **Selesai:** 1280 px bersih di Katalog, Jadwal, Rekap, Tim, Walk-in, Keamanan (mobile menyusul di Rilis 2) |

### Paket B — Katalog, mobile, cetak (± 1 hari)
| ID | Pekerjaan | Berkas utama | Selesai bila |
|---|---|---|---|
| B1 ✅ | Katalog dua kolom: Layanan kiri, Barber kanan (**digantikan 10 Des 2026 oleh tab "Layanan \| Barber"**, bagian 7); formulir ringkas dengan container query (T4) | `owner/catalog/page.tsx`, `panel.css` | Dua kolom di ≥ 1180 px, satu kolom di bawahnya, tanpa overflow |
| B2 ✅ | Panel staf mobile: laci + hamburger di topbar; hapus blok sidebar-menggulung di ≤ 920 px (T6) | `staff-shell.tsx`, `sidebar-toggle.tsx`, `globals.css` | Di 390 px: topbar + hamburger; laci memuat nav, pengguna, keluar |
| B3 ✅ | Beranda di ≤ 400 px: hamburger tidak terpotong (CTA diperpendek jadi "Booking", gap dan padding dirapatkan) (T6) | `landing-header.tsx`, `globals.css` | Pil muat di 320/360/390 px |
| B4 ✅ | Stylesheet cetak compact untuk Rekap kasir dan owner, dan antrean kasir (T5) | `fase4.css`, `depth.css` (gabung jadi satu blok), `report-view.tsx` | Rekap harian 1 halaman A4; mingguan/bulanan ≤ 2; tanpa formulir, bayangan, atau ruang kosong |

Aturan cetak (B4): `@page { size: A4; margin: 12mm }`; huruf isi 9,5 pt, judul halaman ≤ 20 pt; KPI empat kolom satu baris; Layanan dan Barber berdampingan; baris laporan padding 3–4 px; `break-inside: avoid` hanya pada baris, bukan panel; formulir tutup kas disembunyikan, ringkasan (ekspektasi, hitung fisik, selisih) tetap; kepala cetak berisi nama toko, periode, dan waktu cetak.

### Paket C — Penyegaran layar pelanggan (± 1–2 hari)
| ID | Pekerjaan | Selesai bila |
|---|---|---|
| C1 ✅ | `/account`: kepala profil ringkas (inisial, nama setara h2, nomor terformat `+62 851-5602-0535`), ringkasan 3 angka (aktif, selesai, total), "Booking aktif" sebagai kartu tiket dengan tanggal/jam menonjol dan aksi Kelola/Batalkan, keadaan kosong kecil dengan CTA, riwayat sebagai daftar padat (layanan + barber + tanggal, kode kecil di baris bawah) | Tidak ada elemen yang saling menimpa; layar pertama berisi booking aktif tanpa menggulung di 1280 × 800 dan 390 × 844 | **Selesai:** kepala profil ber-inisial, ringkasan 3 angka, tiket aktif (stub tanggal/jam + kode + Kelola), riwayat padat; diperiksa di 1280 dan 390 px dengan markup contoh (halaman nyata butuh login pelanggan)
| C2 ✅ | `/booking`: ringkasan pilihan menempel (sticky) di kolom kiri/kanan desktop, urutan langkah jelas, jam sebagai grid yang mudah disentuh | Form selesai dalam satu layar per langkah di mobile | **Selesai:** ringkasan + tombol "Konfirmasi booking" menempel di bawah kartu (`.booking-checkout`, sticky); di ≤ 480 px hanya Waktu + Harga (127 px); tombol jam 48 px
| C3 ✅ | `/booking/manage`: pola kartu tiket yang sama dengan C1 | Konsisten dengan akun | **Selesai:** hasil pencarian tampil sebagai tiket yang sama; tautan "Kelola" dari akun kini mengisi kode otomatis (`?code=`)
| C4 ✅ | Beranda: kecilkan h1 hero (Bebas Neue ≈ 5 rem), rapikan jarak seksi | Tidak ada judul terpotong di navbar saat menggulir | **Selesai:** h1 hero maks. 5,2 rem; hero muat di layar pertama 1280 × 900

Catatan: C1 dikerjakan tanpa konfirmasi tambahan dari klien soal arti "jelek"; bila ada keluhan spesifik, tambahkan di sini.

## 4. Urutan eksekusi dan rilis

1. **Rilis 1** = Paket A (A0–A4). Kecil, risiko rendah, langsung memperbaiki T1, T3, B1.
2. **Rilis 2** = Paket B (B1–B4). Menyentuh CSS panel, jadi diuji menyeluruh di 1280 dan 390 px.
3. **Rilis 3** = Paket C (C1–C4). Setelah klien menyetujui arah di C.

Setiap rilis: `tsc` + `vitest` (134 tes) + `next build` + pemeriksaan visual di browser pane (1280 dan 390; beranda juga 320/360) → sinkron docs → commit → push → redeploy → cek produksi.

## 5. Pemeriksaan dan risiko

- **Halaman staf butuh login.** Sesi di browser pane habis, dan kata sandi staf asli tidak dimasukkan oleh agen. Cara: klien login sendiri di browser pane, atau dibuatkan akun uji khusus dengan data uji.
- **Cetak:** diverifikasi lewat pratinjau cetak (Ctrl+P / headless Chrome) dan hitung halaman; butuh halaman staf yang bisa dibuka (lihat poin di atas).
- **Database dev = produksi.** Pengujian tidak menekan tombol yang menulis data (simpan, bayar, batal) di akun nyata.
- **Hamburger staf** mengubah perilaku `SidebarToggle`; cookie `bims_sidebar` hanya dipakai di desktop.
- **Pergantian font** memuat ±45 KB font (Poppins empat bobot + Bebas Neue, subset latin, woff2) menggantikan dua font variabel; dampak performa dicek lagi setelah rilis.

## 6. Hal di luar rencana ini

Harga layanan masih Rp 0; "Tim aktif 5" memuat akun uji; ID WABA di `docs/13-env-setup.md` pada repo publik (sudah dihapus dari berkas, tetapi masih ada di riwayat git); Poppins/Bebas Neue untuk gambar OG (masih gambar statis dari logo). Tidak dikerjakan di sini.

## 7. Rilis 4 — tindak lanjut tinjauan klien (10 Des 2026)

Permintaan datang bertahap lewat screenshot klien; setiap rilis lulus `tsc`, 134 tes, `next build`, pemeriksaan di browser pane (1280 dan 390 px), lalu commit, push, redeploy.

| Permintaan klien | Hasil | Berkas utama |
|---|---|---|
| Katalog: tab kiri Layanan, tab kanan Barber, satu panel per klik | Tab ARIA; kedua panel tetap terpasang (isian tidak hilang); `?tab=barber`, `?ok=barber` | `catalog-tabs.tsx`, `owner/catalog/page.tsx` |
| Navbar pelanggan di mobile satu baris; pin peta tidak tertutup kartu | Brand + Keluar (ikon di ≤ 480 px) + hamburger; pin digeser ke 34 % | `customer-shell.tsx`, `globals.css` |
| Hapus Cara booking dan Lokasi dari navbar beranda | Hanya Kelola booking + Booking | `landing-header.tsx` |
| Pesan WhatsApp langsung membawa kode dan nomor | Tautan `/booking/manage?code=&phone=`; halaman kelola mengisi dan mencari otomatis ([ADR-029](./09-decisions.md)) | `recap.ts`, `manage-booking-form.tsx`, `booking/manage/page.tsx` |
| "Looks maxxing": ikon relevan, footer padat, latar garis | Ikon langkah dan footer (Instagram/WhatsApp/Maps), footer satu baris; ilustrasi garis ([ADR-028](./09-decisions.md)) | `line-art.tsx`, `icons.tsx`, `page.tsx`, `depth.css` |
| Login dan daftar padat, latar logo BIMS seperti Aletheia | Watermark logo besar 7 % di panel kiri; field berpasangan sebaris; demo chat dihapus | `login/page.tsx`, `register/page.tsx`, `depth.css` |
| Kartu "Booking masuk" tidak condong kiri | Isi memenuhi lebar, label kiri dan nilai kanan, tombol sama lebar | `depth.css` |
| Visual lebih besar, di belakang teks, teks kembali ke posisi ideal; garis di hero | Lapisan `.section-art` (z-index −1) di hero, langkah, manifesto, booking, kelola booking; sisir hero dihapus, watermark "BIMS" tetap | `page.tsx`, `booking/**`, `depth.css` |
| Pita putih di bawah footer | Halaman pendek flex kolom `min-height: 100dvh`; footer menempel di dasar | `depth.css` |
| Kenapa "Booking masuk" tidak menghasilkan chat WhatsApp | Rekap "dibuat" dilewati bila nomor yang sama sudah membuat lebih dari satu booking dalam 10 menit (anti-spam, [ADR-029](./09-decisions.md)); pesan masuk normal setelah jeda | `recap.ts`, `service.ts` |
| Banner baru dan screenshot mobile untuk halaman portofolio | Banner 1600 × 900, galeri lima ponsel, delapan layar mentah; detail di [18](./18-aset-portofolio.md) | `portfolio/` |
| (Temuan saat pengambilan layar) Gunting hero menimpa angka di ponsel | Di ≤ 760 px gunting pindah ke kanan judul (commit `6f1a022`) | `depth.css` |

**Belum dikerjakan (tidak diminta):** harga layanan masih Rp 0; "Tim aktif 5" memuat akun uji; sampul dan galeri portofolio butuh unggah gambar; gambar OG masih statis; nomor di tautan WhatsApp bisa dipindah ke fragmen `#` bila klien ingin nomor tidak masuk log server (belum diputuskan).
