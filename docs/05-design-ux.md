# 05 — Design & UX: BIMS Front Desk

> **Sistem visual web:** lihat [DESIGN.md](../DESIGN.md). Dokumen ini fokus pada alur percakapan, copy, dan wireframe admin.

| | |
|---|---|
| Status | Draft v0.1 |
| Pemilik | Design |
| Terakhir diperbarui | 20 Nov 2026 |
| Dokumen terkait | [PRD](./02-prd.md) · [TRD](./04-trd.md) · [Analytics](./07-analytics.md) |

---

## 1. Prinsip

1. **Terasa seperti adminnya, bukan bot.** Hangat, singkat, sabar. Boleh salah ketik sedikit; jangan kaku.
2. **Satu pertanyaan per pesan.** Pelanggan sedang mungkin sambil kerja.
3. **Jangan paksa pindah aplikasi.** Semua selesai di WhatsApp.
4. **Diam itu fitur.** Saat admin ambil alih, bot berhenti.
5. **Jujur saat tidak tahu.** "Saya cek dulu" lebih baik daripada mengarang.
6. **Hormati waktu.** Jangan kirim promo di luar 09:00–20:00 WIB.

---

## 2. Tone of voice

| Aturan | Baik | Hindari |
|---|---|---|
| Sapa "Kak" | "Siap kak, saya bantu." | "Anda", "Pelanggan yang terhormat" |
| Maks 2 gelembung | Ringkasan + pertanyaan | Dinding teks 10 baris |
| Maks 1 emoji | "✅" untuk konfirmasi | 🎉🔥💈✂️🙏😍 |
| Bahasa mirroring | Pelanggan "punten" → "muhun/mangga" | Sunda berlebihan ke pelanggan berbahasa Indonesia |
| Jam & tanggal jelas | "Jumat, 21 Nov · 16:00" | "besok sore" tanpa tanggal |
| Harga eksplisit | "Rp 30.000, bayar di tempat" | "murah kok" |
| Minta maaf sekali | "Maaf kak, slot itu baru diambil." | Minta maaf berulang |
| Tidak menyalahkan | "Boleh saya bantu pilih yang lain?" | "Sistem error" |

**Lexicon:** `mangga` (silakan), `muhun` (iya), `punten` (permisi/maaf), `siap` (ok), `kak` (sapaan netral).

**Larangan:** jangan pernah menjanjikan diskon, gratis, atau slot yang tidak ada di katalog.

---

## 3. Alur percakapan + copy

### 3.1 Tanya hari libur

> **Pelanggan:** punten a alin libur leres?
>
> **BIMS:** Muhun kak, Alin libur tiap Kamis 🙏
>
> **BIMS:** Mau saya carikan slot Jumat sore sama Alin?

### 3.2 Booking baru

> **BIMS:** Mau cukur apa kak? Yang paling sering: **Cukur Saja** (30 menit, Rp 30.000) atau **Cukur + Cuci** (45 menit, Rp 45.000).
>
> **Pelanggan:** cukur aja
>
> **BIMS:** Siap. Mau sama Alin, atau bebas?
>
> **Pelanggan:** alin
>
> **BIMS:** Alin kosong Jumat 15:00, 16:00, dan 17:30. Pilih jam berapa kak?
>
> **Pelanggan:** 16
>
> **BIMS:** Ini ringkasannya:
> • Cukur Saja · 30 menit
> • Alin
> • Jumat, 21 Nov · 16:00
> • Rp 30.000, bayar di tempat
>
> Ketuk **YA** kalau sudah betul.
>
> `[YA]` `[UBAH]` `[BATAL]`

### 3.3 Konfirmasi

> **BIMS:** Booking masuk ✅
> Kode: **BK261121001**
> Jumat, 21 Nov · 16:00 sama Alin.
>
> Saya ingatkan H-1 ya kak.

### 3.4 Slot baru saja diambil

> **BIMS:** Maaf kak, 16:00 baru saja diambil.
>
> **BIMS:** Yang masih kosong: 15:00 atau 17:30. Mau saya amankan salah satu?

### 3.5 Reminder H-1

> **BIMS:** Halo kak, besok jam **16:00** kamu ada jadwal di BIMS sama **Alin**.
>
> Masih jadi?
>
> `[YA, DATANG]` `[UBAH JADWAL]` `[BATAL]`

### 3.6 Waitlist

> **BIMS:** Penuh semua kak. Mau saya masukkan antrean? Kalau ada yang batal, saya kabari duluan.
>
> **Pelanggan:** iya
>
> **BIMS:** Siap, kamu urutan pertama untuk Jumat sore sama Alin.

Saat dapat slot:

> **BIMS:** Kak, ada slot kosong **Jumat 16:00** sama Alin. Mau ambil?
> Balas **YA** dalam 15 menit ya, biar tidak dilepas ke yang lain.

### 3.7 Handoff

> **BIMS:** Biar dibantu langsung sama admin ya kak, saya sambungkan dulu.

### 3.8 Opt-out

> **BIMS:** Siap kak, saya berhenti kirim info promo. Untuk pengingat jadwal yang sudah dibooking tetap saya kirim ya.

### 3.9 Win-back (P1)

> **BIMS:** Kak, sudah 6 minggu sejak cukur terakhir. Alin ada slot Selasa sore — mau saya bookingkan seperti biasa?

### 3.10 Di luar jam operasional

> **BIMS:** Makasih sudah chat kak. Sekarang di luar jam buka (09:00–19:00).
> Saya bantu catat dulu — mau booking untuk besok?

---

## 4. Template WhatsApp

| Nama | Kategori | Kapan | Variabel |
|---|---|---|---|
| `booking_confirmed` | Utility | Setelah booking | nama, layanan, barber, tanggal, jam, kode, harga |
| `reminder_h1` | Utility | H-1 10:00 | nama, jam, barber |
| `waitlist_offer` | Utility | Slot tersedia | nama, tanggal, jam, barber, batas waktu |
| `booking_cancelled` | Utility | Setelah batal | nama, kode |
| `winback_60d` | **Marketing** | 60 hari | nama, penawaran |
| `review_request` | Marketing | H+1 | nama, link |

Aturan Meta: di luar window 24 jam, hanya template yang boleh dikirim. Marketing wajib opt-in.

---

## 5. Admin console

### 5.1 Peta layar

| Layar | Isi | Aksi utama |
|---|---|---|
| **Inbox** | Percakapan `human`, urut terbaru | Balas, ambil alih, kembalikan ke bot |
| **Hari ini** | Timeline per barber | Tandai selesai / no-show |
| **Waitlist** | Antrean + tawaran aktif | Tawarkan, batalkan, konversi |
| **Kampanye** | Segment, template, jadwal | Preview, jadwalkan |
| **Pengaturan** | Jam, buffer, auto-confirm, kata kunci handoff | Simpan |
| **Audit** | Log aksi admin & bot | Filter |

### 5.2 Wireframe Inbox

```
┌─────────────────────────────────────┐
│ BIMS · Inbox            [Hari ini]  │
├─────────────────────────────────────┤
│ ● Rian · 2 mnt · butuh admin        │
│   "kalau telat 10 menit masih..."   │
├─────────────────────────────────────┤
│ ○ Siti · 14 mnt · bot               │
│   "mau reschedule ke sabtu"         │
└─────────────────────────────────────┘
        ↓ pilih
┌─────────────────────────────────────┐
│ Rian                  [Ambil alih]  │
│ ─────────────────────────────────── │
│ (riwayat percakapan + konteks)      │
│ Booking: BK261121001 · Jumat 16:00  │
├─────────────────────────────────────┤
│ [ Tulis balasan... ]        [Kirim] │
└─────────────────────────────────────┘
```

Konteks wajib tampil di samping percakapan: booking aktif, kunjungan terakhir, barber favorit, status opt-in.

---

## 6. Landing page (P1)

Struktur:

1. **Hero** — "Cukur bukan cuma rapi. Konsultasi dulu, baru potong." + CTA WhatsApp + jam + lokasi.
2. **Layanan & harga** — dari katalog Postgres, tampilkan durasi.
3. **Barber** — foto, spesialisasi, hari libur.
4. **Galeri** — hasil cukur (embed IG / foto terkurasi).
5. **Bukti sosial** — rating Google, 3 testimoni.
6. **FAQ** — booking, parkir, telat, pembayaran.
7. **Lokasi & jam** — peta, tombol "Buka di Maps".
8. **CTA sticky** — WhatsApp.

Teknis: statis/ISR, `<LocalBusiness>` + `<BarberShop>` schema, OG image, LCP < 2,5s, tanpa library berat.

---

## 7. Design token

| Token | Nilai | Sumber |
|---|---|---|
| `--green` | `#0f4d3b` | Warna existing |
| `--green-2` | `#17634d` | Existing |
| `--bg` | `#eef2f0` | Existing |
| `--text` | `#17221e` | Existing |
| `--muted` | `#74817c` | Existing |
| `--danger` | `#c94b4b` | Existing |
| `--radius` | `16px` | Existing |
| Font | Inter | Existing |
| Spacing | 4 / 8 / 12 / 16 / 24 / 32 | Baru |
| Tap target | min 44×44 px | Aksesibilitas |

---

## 8. Do / Don't

| Do | Don't |
|---|---|
| Tampilkan harga sebelum minta konfirmasi | Minta nomor WA lagi (sudah tahu) |
| Tawarkan 2 alternatif saat slot penuh | Hanya bilang "penuh" |
| Ingatkan bahwa bayar di tempat | Klaim "sudah dibayar" |
| Beri estimasi waktu balasan admin | "Mohon ditunggu" tanpa batas |
| Gunakan tombol untuk pilihan penting | Paksa pelanggan mengetik ulang detail |

---

## 9. Aksesibilitas

- Kontras teks ≥ 4,5:1.
- Status jangan hanya warna (selalu ada label).
- Template WA tidak boleh mengandalkan gambar untuk informasi penting.
- Semua aksi admin bisa dilakukan dengan keyboard.

---

## 10. Yang perlu diputuskan

| # | Pertanyaan | Dampak |
|---|---|---|
| D-01 | Sapaan default "Kak" atau "A"? | Nada brand |
| D-02 | Seberapa banyak Sunda boleh dipakai? | Konsistensi |
| D-03 | Auto-confirm booking atau tetap Pending? | Copy konfirmasi |
| D-04 | Nama produk publik: "BIMS Front Desk" atau nama lain? | Brand |

---

## 11. Panel staf & identitas visual (8 Des 2026)

Keputusan lengkap: [ADR-023](./09-decisions.md) (pola panel) dan [ADR-025](./09-decisions.md) (logo).

**Susunan halaman panel** (owner, kasir, barber): penanda peran → judul → keterangan → navigasi tanggal (bila ada) → baris KPI → panel isi.

| Elemen | Aturan |
|---|---|
| KPI | 3–4 kartu; kartu pertama hijau gelap berisi angka yang paling perlu ditindak ("Menunggu dilayani", "Berikutnya") |
| Antrean | Satu kartu per booking: jam besar, nama pelanggan (tautan), layanan · barber, nomor HP (tap untuk telepon), kode booking, catatan berlatar kuning |
| Status | Garis kiri berwarna: kuning menunggu, hijau terkonfirmasi, hijau tua selesai, merah batal/tidak hadir |
| Aksi | Satu tombol utama per status (Konfirmasi → Selesai → Bayar); aksi sekunder lebih kecil dan terpisah |
| Tanggal | `DateNav`: ‹ tanggal › Lihat; tombol hijau "Kembali ke hari ini" hanya muncul bila melihat tanggal lain |
| Teks | Label status berbahasa Indonesia; teks kecil minimal 0,8 rem; kontras mengikuti token |

**Umpan balik & gerak:** konten panel masuk dengan animasi 0,28 dtk; berpindah menu menampilkan kerangka (`loading.tsx`); kartu dan tombol menyusut sedikit saat ditekan; fokus keyboard memakai garis 2 px; semua animasi mati bila pengguna memilih *reduced motion*.

**Logo:** ikon "SB" + teks BIMS + "Barber and Shop". Putih di atas latar hijau gelap (sidebar, footer, login), hijau di atas latar terang (navbar landing, header publik). Berkas di `public/brand/`; favicon, ikon iOS, dan gambar OG memakai ikon putih di atas hijau logo (`#005e52`). Jangan memiringkan, mewarnai ulang, atau memberi bayangan pada logo.

**Tata letak riwayat pelanggan** (`/account`): kolom kode booking selebar kodenya sendiri (≥170 px) agar tidak menimpa nama layanan; di layar sempit kolom ditumpuk.

---

## 12. Kedalaman & tekstur (8 Des 2026)

Keputusan: [ADR-026](./09-decisions.md). Berkas: `src/app/depth.css` (dimuat paling akhir).

| Lapisan | Aturan |
|---|---|
| Kertas | Bintik halus (SVG noise, ±3%) di latar halaman, panel, dan kartu. Permukaan hijau memakai bintik terang saja |
| Arsiran | **Tidak ada.** Tanpa garis diagonal, pinstripe, atau pola tiang barber di halaman mana pun (dihapus 8 Des 2026 atas permintaan klien) |
| Bayangan | Tiga lapis: tepi atas terang, bayangan kontak, bayangan jatuh lembut (`--lift`, `--lift-hover`). Tanpa gradasi dan tanpa kilap |
| Tombol | Tepi bawah keras 3 px (limau: `#9db43b`, gelap: `#04140f`); saat ditekan turun 2–3 px |
| Isian | Terbenam (inset); fokus berhalo limau |
| Tiket | Kartu booking punya garis sobekan putus-putus dan lubang di tepi; garis kiri berwarna menurut status |
| Peta | Bingkai putih tebal seperti foto cetak |

**Tata letak panel:** konten dibatasi 1260 px dan dipusatkan. Kasir memakai dua kolom (antrean | kolom samping berisi "Giliran berikutnya" dan "Kas tanggal ini" termasuk daftar belum dibayar); Owner memakai satu kolom: KPI lalu antrean (pintasan kelola dihapus karena menggandakan sidebar). Di bawah 1180 px kolom samping pindah ke atas antrean.

**Batasan:** jangan menambah arsiran/garis diagonal, gradasi lembut, kilap (gloss), atau bayangan neon. Tekstur hanya boleh halus; bila terlihat "kotor" di layar nyata, turunkan alpha di `--grain-dark`. Cetak (print) mematikan tekstur dan bayangan.

## 13. Navigasi mobile: hamburger (9 Des 2026)

Di layar ≤ 760 px navbar publik memakai tombol hamburger (`src/components/mobile-menu.tsx`) yang membuka panel tautan di bawah navbar. Dipakai di dua tempat: navbar mengambang beranda (hanya Kelola booking; tombol "Booking" tetap terlihat di samping hamburger; sejak 10 Des 2026 tautan Cara booking dan Lokasi dihapus) dan `SiteHeader` halaman booking, kelola booking, dan akun (Beranda, Booking, Kelola booking, Akun; halaman aktif ditandai). Panel menutup lewat pilih tautan, `Esc`, ketuk di luar, atau pindah halaman. Target sentuh 44 px; animasi mati bila `prefers-reduced-motion`. Pada layar ≤ 360 px pil beranda dirapatkan (CTA "Booking" tanpa ikon) agar hamburger tidak terpotong.

**Panel staf (≤ 920 px):** sidebar menjadi laci dari kiri (lebar min(300px, 86vw)) yang dibuka tombol hamburger di topbar lekat; ada scrim, tombol tutup, dan tautan "Lihat situs publik". Di desktop sidebar tetap bisa dilipat (cookie `bims_sidebar`). Katalog owner memakai tab Layanan | Barber (lihat catatan 10 Des). Cetak: satu blok `@media print` di akhir `depth.css` (A4, margin 12 mm, teks 9,5 pt, formulir/bayangan/tekstur mati, kepala cetak `.print-meta`); rekap bulanan ±0,5 halaman A4 pada simulasi.

## 14. Tipografi: Bebas Neue + Poppins (9 Des 2026)

Mengikuti thecutrumah.com. **Bebas Neue** untuk judul (h1–h4, otomatis huruf besar), nama brand, angka KPI, jam, dan angka ringkasan. **Poppins** (400/500/600/700) untuk semua teks isi, formulir, dan tombol. Dimuat lewat `@fontsource/bebas-neue` dan `@fontsource/poppins` (subset latin) di `src/app/layout.tsx`; variabel `--font-display` dan `--font-sans` di `globals.css`. Bebas Neue hanya punya satu bobot, jadi `font-synthesis-weight: none` dipasang agar browser tidak membuat bold palsu. Elemen kecil berfont judul (nama brand, judul tiket, angka KPI) dibesarkan di akhir `depth.css` karena Bebas Neue lebih sempit. Menggantikan Bricolage Grotesque + Archivo (paketnya sudah dicabut).

**Layar pelanggan (Rilis 3):** `/account` memakai kepala ber-inisial, ringkasan tiga angka (aktif/selesai/total), booking aktif sebagai tiket (stub hijau berisi tanggal dan jam Bebas Neue, garis putus-putus, kode booking, tombol Kelola) dan riwayat sebagai daftar padat; nomor WhatsApp ditampilkan `+62 812-3456-7890` lewat `formatPhone` (`src/lib/phone.ts`). Judul hero beranda dibatasi 5,2 rem; tombol jam booking 48 px.

**Perbaikan 10 Des 2026 (dari screenshot klien):** (1) katalog owner memakai tab "Layanan | Barber" (`src/components/catalog-tabs.tsx`): satu panel tampil per klik, kedua panel tetap terpasang agar isian yang belum disimpan tidak hilang; simpan barber membuka tab Barber (`?ok=barber`), `?tab=barber` juga bisa; kartu di dalam panel disusun beberapa kolom. Ini menggantikan susunan dua kolom berdampingan (Rilis 2) yang bukan maksud klien. (2) Header pelanggan ≤ 760 px tidak membungkus: brand, tombol Keluar, dan hamburger satu baris; di ≤ 480 px Keluar jadi ikon bulat (label tetap untuk pembaca layar, `aria-label="Keluar"`). (3) Peta statis ≤ 640 px: tinggi 380 px dan titik lokasi digeser ke 34 % dari atas agar tidak tertutup kartu alamat.

**Tautan di rekap WhatsApp (10 Des 2026):** pesan "booking tercatat" dan "jadwal diganti" memuat `…/booking/manage?code=<kode>&phone=<nomor>`. Halaman kelola membaca kedua parameter, mengisi formulir, dan langsung mencari tanpa ketukan tambahan. Catatan: nomor ikut berada di URL (riwayat browser dan log server); kode dan nomor memang dua syarat untuk membuka booking, jadi tautan ini berlaku sebagai kunci booking tersebut dan hanya dikirim ke nomor pemiliknya. Navbar beranda kini hanya berisi "Kelola booking" dan tombol Booking (tautan "Cara booking" dan "Lokasi" dihapus; bagian halamannya tetap ada).

**Looks (10 Des 2026):** (1) Latar garis orisinal (`src/components/line-art.tsx`: kursi barber, cermin, gunting, sisir; hanya garis, `currentColor`, opasitas 9–14 %, `aria-hidden`; penempatannya di paragraf "Latar garis jadi lapisan belakang" di bawah). Ikon relevan di kartu langkah (gunting, kalender, kursi) dan ikon bulat Instagram/WhatsApp/Maps di footer. Footer beranda dipadatkan menjadi satu baris (±118 px dari ±250 px). Tidak ada garis diagonal. (2) Login dan daftar: panel kiri memakai logo BIMS besar sebagai watermark (7 %), tanpa demo chat, tautan kecil di bawah; formulir dipadatkan (Password + Kode verifikasi sebaris; Nama + Nomor WA dan Password + Ulangi sebaris), judul kartu sebaris dengan ikon, tautan bawah sebaris. (3) Gambar referensi garis dari klien tidak dipakai langsung karena lisensinya tidak jelas; ilustrasi dibuat sendiri.

**Kartu "Booking masuk" (10 Des 2026):** tidak lagi condong ke kiri. Ikon, judul, dan teks di tengah; kode booking dan ringkasan (Layanan, Barber, Waktu, Harga) memenuhi lebar kartu dengan label di kiri dan nilai di kanan; dua tombol berbagi lebar sama (satu kolom di ≤ 420 px).

**Latar garis jadi lapisan belakang (10 Des 2026):** ilustrasi garis tidak lagi duduk di dalam alur (yang mendorong teks ke pinggir), tetapi lapisan `.section-art` (`position:absolute; z-index:-1`) di belakang teks, lebih besar, dengan teks kembali ke posisi semula. Dipakai di hero (gunting saja; sisir dihapus 10 Des 2026 karena menimpa watermark teks "BIMS" di kanan bawah, yang dipertahankan), "Tiga langkah" (gunting + sisir), "Rambut yang tepat…" (kursi + cermin), `/booking` dan `/booking/manage` (kursi/gunting/sisir; `overflow-x: clip` agar tidak melebar di ponsel). Halaman pendek (`.booking-page`, `.account-page`) kini flex kolom `min-height: 100dvh` sehingga footer menempel di dasar dan tidak ada pita putih di bawahnya.

**Ringkasan aturan visual yang berlaku (per 10 Des 2026):** font Bebas Neue (judul) + Poppins (isi); hijau hutan, kertas tulang, limau sebagai aksen; bintik kertas dan bayangan berlapis; tombol bertepi keras; **tidak ada** arsiran/garis diagonal, gradasi lembut, atau kilap; ilustrasi garis hanya lapisan latar samar (`aria-hidden`) di belakang teks, tidak pernah mendorong teks; watermark teks "BIMS" di hero dipertahankan; ikon SVG satu keluarga (`src/components/icons.tsx`), tanpa emoji sebagai ikon UI; halaman pendek menempelkan footer ke dasar layar.

**Hero di ponsel (10 Des 2026):** di ≤ 760 px gunting latar hero memakai `right: -6%; top: 128px; width: 52vw` agar berada di ruang kosong kanan judul dan tidak menimpa blok jam buka/lokasi. Aset portofolio (banner dan screenshot mobile) ada di [18](./18-aset-portofolio.md).
