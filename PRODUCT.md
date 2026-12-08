# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Kasir BIMS** — satu orang di shop, phone-first, sambil melayani pelanggan dan membalas WhatsApp. Tugas: menjawab chat, menjaga jadwal, memproses booking, menandai selesai/no-show, mencatat pembayaran.
- **Pemilik BIMS** — operator yang membaca angka; memakai desktop dan HP. Tugas: memastikan kursi terisi, margin aman, pelanggan kembali.
- **Barber** — butuh jadwal, libur, dan komisi yang jelas; tidak setiap hari mengoperasikan sistem.
- **Pelanggan BIMS** — di WhatsApp atau web, berbahasa Indonesia/Sunda, memilih barber dan jam, bayar di tempat.
- **Klien/agency reviewer** — membuka halaman status untuk melihat progres; bukan pengguna operasional.

Prioritas keputusan UI: kasir di HP, lalu owner di desktop.

## Product Purpose

BIMS Front Desk adalah sistem booking dan resepsionis digital untuk BIMS Barber, barbershop di Kasomalang, Subang Selatan. Pelanggan bisa memilih slot di web atau bertanya, booking, mengubah, dan membatalkan lewat WhatsApp tanpa menunggu staf; sistem mengingatkan H-1 dan membantu mengisi slot kosong.

Sukses berarti: booking terkonfirmasi tanpa campur tangan staf, kursi terisi, dan pelanggan kembali.

## Positioning

Bukan aplikasi booking generik dan bukan pengganti kasir. Booking dan katalog hidup di Postgres; kasir/pembukuan lama tetap berjalan terpisah. Percakapan punya ingatan, jadwal sadar durasi, dan staf tetap memegang kendali.

## Operating Context

- Shop di Kasomalang, Subang Selatan; buka 09.00–19.00; pelanggan lokal; bayar di tempat.
- WhatsApp dan web adalah dua pintu booking. Bahasa Indonesia casual dengan sisipan Sunda di chat.
- Satu kasir/owner, beberapa barber dengan hari libur tetap; jam sibuk tidak rata.
- Kasir bekerja di HP, sering satu tangan, sambil melayani pelanggan; koneksi dan perangkat tidak selalu ideal.
- Sumber kebenaran operasional: Postgres (Neon). Booking web dan WhatsApp menulis ke data yang sama. Tidak ada sinkronisasi dengan Sheets.
- Halaman status dipakai untuk demo progres ke klien, bukan operasional.

## Capabilities and Constraints

- Web app Next.js; halaman publik, login multi-peran, inbox, panel owner/cashier/barber, akun pelanggan.
- Fase 0–4 (roadmap 8 fase) sudah ada: booking web & WhatsApp, mesin slot, bot deterministik, handoff, reminder H-1, antrean, 2FA, peran owner/cashier/barber, akun customer opsional, katalog owner, adapter Fonnte, walk-in, agenda, status flow, riwayat/catatan pelanggan, promo hari/jam, blokir jadwal, export CSV, pembayaran cash/QRIS, komisi, rekap, tutup kas, print, digest WA.
- Belum ada: waitlist, retensi, dan pilot (Fase 5+).
- Jangan mengarang testimoni, rating, jumlah pelanggan, harga, atau janji fitur yang belum ada.
- Harga dan durasi layanan aktual belum tersedia; landing memakai konten yang jelas ditandai sebagai contoh atau menunda klaim harga.
- Tanpa database, panel staf harus menampilkan status belum siap yang jujur, bukan data palsu.

## Brand Commitments

- Nama BIMS; hijau tua `#0f4d3b`, monogram BIMS, dan posisi "Konsultan Rambut" dipertahankan.
- Nada hangat, manusiawi, tidak korporat; boleh Sunda ringan.
- Keputusan pengguna: pertahankan identitas dan naikkan craft, bukan rebranding.

## Evidence on Hand

- Discovery: `docs/01-discovery.md`; PRD: `docs/02-prd.md`; design/UX: `docs/05-design-ux.md`; implementasi: `docs/10`–`12`; arsitektur baru: `docs/15-simplified-architecture.md`.
- Profil Instagram nyata @bimsbarber_: 132 post, 484 followers, highlight How to Book/Haircut/Barbershop/Sharing. Ini bukan testimoni dan tidak boleh diklaim sebagai bukti sosial.
- Tidak ada foto resolusi tinggi, logo vektor, atau testimoni tertulis di repo. Jangan fabrikasi.

## Product Principles

1. Percakapan dulu, formulir belakangan.
2. Jangan matikan operasional yang sudah jalan; sistem baru harus bisa mundur.
3. Kejujuran mengalahkan kesan canggih: status kosong lebih baik daripada data palsu.
4. Phone-first untuk kasir; desktop untuk owner.
5. Otomasi harus terdengar seperti stafnya, bukan seperti bot.

## Accessibility & Inclusion

- WCAG AA, target sentuh minimal 44px, fokus terlihat, reduced-motion dihormati.
- Bahasa Indonesia; format angka dan tanggal Indonesia; zona waktu Asia/Jakarta.
