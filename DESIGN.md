---
name: BIMS Front Desk
description: Ruang konsultasi digital — hijau hutan, kertas tulang, sinyal limau.
colors:
  forest: "#0b3b2e"
  forest-deep: "#07261d"
  forest-ink: "#061a14"
  lime: "#d9f06b"
  lime-bright: "#e7fa8f"
  bone: "#f2eee5"
  paper: "#fbf8f2"
  white: "#fffdf9"
  ink: "#10231c"
  muted: "#64736c"
  line: "#ddd6c9"
  green: "#176b52"
  green-soft: "#dcece4"
  amber: "#9a6614"
  amber-soft: "#f4e5c5"
  red: "#a33b32"
  red-soft: "#f4dcd7"
  code-bg: "#ece5d7"
  bubble-in: "#ebe5d8"
  stone-soft: "#e8e2d6"
  shadow-artifact: "rgba(3, 16, 11, 0.38)"
typography:
  display:
    fontFamily: "Bebas Neue, Impact, Segoe UI, sans-serif"
    fontSize: "clamp(2.9rem, 6.2vw, 5.6rem)"
    fontWeight: 600
    lineHeight: 0.94
    letterSpacing: "-0.03em"
  display-manifesto:
    fontFamily: "Bebas Neue, Impact, Segoe UI, sans-serif"
    fontSize: "clamp(2.2rem, 4.4vw, 4rem)"
    fontWeight: 650
    lineHeight: 1
    letterSpacing: "-0.03em"
  display-status:
    fontFamily: "Bebas Neue, Impact, Segoe UI, sans-serif"
    fontSize: "clamp(2.4rem, 4.8vw, 4.4rem)"
    fontWeight: 600
    lineHeight: 0.98
    letterSpacing: "-0.03em"
  display-login:
    fontFamily: "Bebas Neue, Impact, Segoe UI, sans-serif"
    fontSize: "clamp(2.4rem, 4vw, 3.6rem)"
    fontWeight: 600
    lineHeight: 0.98
    letterSpacing: "-0.03em"
  display-mobile:
    fontFamily: "Bebas Neue, Impact, Segoe UI, sans-serif"
    fontSize: "clamp(2.6rem, 13vw, 3.4rem)"
    fontWeight: 600
    lineHeight: 0.95
    letterSpacing: "-0.03em"
  heading-2:
    fontFamily: "Bebas Neue, Impact, Segoe UI, sans-serif"
    fontSize: "clamp(2rem, 3.6vw, 3.25rem)"
    fontWeight: 650
    lineHeight: 1
    letterSpacing: "-0.03em"
  heading-3:
    fontFamily: "Bebas Neue, Impact, Segoe UI, sans-serif"
    fontSize: "1.18rem"
    fontWeight: 650
    lineHeight: 1.15
    letterSpacing: "-0.02em"
  title-lg:
    fontFamily: "Bebas Neue, Impact, Segoe UI, sans-serif"
    fontSize: "1.7rem"
    fontWeight: 600
    lineHeight: 1.05
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Bebas Neue, Impact, Segoe UI, sans-serif"
    fontSize: "1.4rem"
    fontWeight: 650
    lineHeight: 1.1
    letterSpacing: "-0.02em"
  lead:
    fontFamily: "Poppins, Segoe UI, system-ui, sans-serif"
    fontSize: "1.18rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  body:
    fontFamily: "Poppins, Segoe UI, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  ui:
    fontFamily: "Poppins, Segoe UI, system-ui, sans-serif"
    fontSize: "0.88rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  small:
    fontFamily: "Poppins, Segoe UI, system-ui, sans-serif"
    fontSize: "0.8rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0em"
  caption:
    fontFamily: "Poppins, Segoe UI, system-ui, sans-serif"
    fontSize: "0.7rem"
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: "0em"
  micro:
    fontFamily: "Poppins, Segoe UI, system-ui, sans-serif"
    fontSize: "0.62rem"
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: "0.1em"
  mono:
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace"
    fontSize: "0.8rem"
    fontWeight: 400
    lineHeight: 1.4
    letterSpacing: "0em"
rounded:
  xs: "4px"
  sm: "6px"
  md: "9px"
  lg: "12px"
  base: "14px"
  xl: "16px"
  pill: "999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  2xl: "48px"
  3xl: "64px"
  4xl: "96px"
components:
  button-primary:
    backgroundColor: "{colors.lime}"
    textColor: "{colors.forest-ink}"
    rounded: "{rounded.pill}"
    height: "48px"
    padding: "0 20px"
  button-primary-hover:
    backgroundColor: "{colors.lime-bright}"
  button-dark:
    backgroundColor: "{colors.forest}"
    textColor: "{colors.bone}"
    rounded: "{rounded.pill}"
    height: "48px"
    padding: "0 20px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "currentColor"
    rounded: "{rounded.pill}"
    height: "48px"
    padding: "0 20px"
  input:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    height: "48px"
    padding: "0 13px"
  chat-artifact:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.xl}"
    padding: "16px"
  status-chip:
    backgroundColor: "transparent"
    textColor: "{colors.bone}"
    rounded: "{rounded.pill}"
    padding: "6px 11px"
  inbox-item:
    backgroundColor: "{colors.white}"
    textColor: "{colors.ink}"
    padding: "13px 16px"
---

# Design

## Overview

BIMS Front Desk terasa seperti **ruang konsultasi barbershop**: dinding hijau tua, kertas tulang, dan satu sinyal limau untuk hal yang hidup. Identitas BIMS dipertahankan; yang berubah adalah cara ia dibawa ke layar.

Tiga mode permukaan:

- **Landing `/`** — Persuade. Menjual konsultasi dan booking WhatsApp. Artefak utamanya adalah percakapan + tiket booking, bukan foto stok.
- **Status `/status`** — Read. Menjelaskan progres build dengan timeline dan ledger, bukan kartu-kartu.
- **Admin `/admin`** — Operate. Phone-first, satu tangan, sambil melayani pelanggan. Dunia hanya menyumbang warna, tipe, kepadatan, dan satu gerakan.

## Colors

- `forest` adalah ground utama untuk hero, sidebar admin, dan panel manifesto. Jangan diganti abu-abu netral.
- `lime` hanya untuk aksi utama, status hidup, dan fokus. Bukan dekorasi.
- `bone` dan `paper` adalah dua permukaan baca; `white` hanya untuk kontrol dan pesan masuk.
- `amber` untuk pending, `green` untuk terkonfirmasi, `red` untuk batal/gagal. Warna status tidak boleh dipakai sebagai aksen merek.
- Kontras teks body minimal 4,5:1. Di permukaan hijau, teks sekunder ditint dari `bone`, bukan abu-abu.

## Typography

- Display: **Bebas Neue** (self-hosted lewat `@fontsource/bebas-neue`, bobot 400 saja; judul h1–h4 otomatis huruf besar). Dipakai untuk judul, nama brand, angka KPI, dan jam. Menggantikan Bricolage Grotesque ([ADR-027](./docs/09-decisions.md)).
- UI/body: **Poppins** 400/500/600/700 (`@fontsource/poppins`). Dipakai untuk body, label, tombol, dan data. Menggantikan Archivo; ±8 % lebih lebar, jadi layout padat perlu diuji di 360 px.
- Display maksimal 6rem; tracking tidak lebih rapat dari `-0.03em`; body measure 65–75ch.
- Angka waktu, kode booking, dan metrik memakai `font-variant-numeric: tabular-nums`.
- Tidak ada Inter-as-display, Playfair, atau mono sebagai kostum teknis. Nilai `fontWeight` dan `letterSpacing` di front matter untuk token display mengikuti font lama; Bebas Neue hanya punya bobot 400 dan dirender dengan tracking normal.

## Layout

- Container 1180px; gutter 24px desktop, 18px mobile.
- Landing memakai split asimetris (0.82/1.18) dan full-bleed section, bukan grid kartu.
- Admin memakai shell 264px + konten; di bawah 920px sidebar menjadi top bar dan nav horizontal.
- Inbox dua kolom di desktop; satu kolom di mobile dengan `?c=` sebagai state detail.
- Spacing selalu lebih besar di atas heading daripada di bawahnya. Satu ritme vertikal.

## Elevation & Depth

- Satu elevasi: border 1px `line` untuk permukaan, atau shadow ber-offset untuk artefak hero (`0 28px 64px rgba(3,16,11,.38)`). Tidak ada border + shadow lebar pada elemen yang sama.
- Tidak ada glass, blur dekoratif, atau gradient text.
- Chat artifact boleh sedikit berotasi (`-1.1deg`) karena ia benda fisik di meja konsultasi.

## Shapes

- Radius 8–16px; pill hanya untuk tombol, chip, dan kontrol kecil.
- Tidak ada bar warna di satu sisi kotak, tidak ada hard offset shadow.
- Ikon digambar sebagai SVG stroke 1.7px, satu keluarga, tanpa emoji sebagai ikon UI.

## Components

- **Brand**: kotak monogram 34px + kata BIMS + "Konsultan Rambut". Versi light untuk permukaan hijau.
- **Button**: pill 48px; primary limau, dark hijau, ghost transparan. Ikon bergeser 2px saat hover.
- **Chat artifact**: percakapan WhatsApp + tiket booking. Selalu diberi label "Contoh percakapan". Kontennya adalah demonstrasi, bukan testimoni.
- **Status chip**: pill dengan dot; `is-ready` limau, `is-missing` merah. Selalu disertai label teks.
- **Timeline**: garis vertikal + marker; status selesai hijau, berikutnya limau, sebagian amber.
- **Ledger**: baris dengan hairline, bukan kartu. Nama, detail, status.
- **Inbox**: list item + thread; bubble masuk putih, keluar hijau. Composer menempel di bawah thread.
- **Setup state**: checklist environment yang jujur saat database belum ada.

## Do's and Don'ts

**Do**

- Mulai dari percakapan dan tiket booking sebagai bukti produk.
- Pertahankan hijau BIMS dan monogram; naikkan craft lewat tipe, ritme, dan detail.
- Gunakan hairline dan ruang kosong untuk hierarki.
- Tulis bahasa Indonesia yang hangat; label kontrol menyebut aksinya.
- Hormati `prefers-reduced-motion`; konten terlihat tanpa menunggu animasi.

**Don't**

- Jangan memakai grid kartu ikon + judul + teks sebagai struktur halaman.
- Jangan memakai eyebrow/kicker di atas heading.
- Jangan memakai gradient text, glass, atau emoji sebagai ikon.
- Jangan mengarang testimoni, rating, harga, atau jumlah pelanggan.
- Jangan menampilkan data palsu saat database kosong; tampilkan setup state.
- Jangan menambah warna aksen kedua; limau sudah cukup.

## Accessibility

- WCAG AA; target sentuh minimal 44px; focus ring 2px dengan offset.
- `::selection` limau di atas hijau; scrollbar dan caret mewarisi palet.
- Navigasi admin punya skip link, `aria-current`, dan label form.
- Status tidak pernah hanya warna; selalu ada teks.

## Pembaruan 8–10 Des 2026 (menimpa aturan di atas bila bertentangan)

Rujukan lengkap: [docs/05-design-ux.md](./docs/05-design-ux.md) §12–14, [ADR-026](./docs/09-decisions.md), [ADR-027](./docs/09-decisions.md), [ADR-028](./docs/09-decisions.md).

- **Elevasi:** boleh bayangan berlapis (tepi atas terang, bayangan kontak, bayangan jatuh) dan tombol bertepi keras 3 px yang bisa "ditekan"; bintik kertas halus di permukaan. Tetap **tanpa** gradasi, kilap, glass, arsiran/garis diagonal.
- **Ilustrasi garis:** kursi, cermin, gunting, sisir (`src/components/line-art.tsx`) hanya sebagai lapisan latar samar (9–14 %, `aria-hidden`, z-index −1) di belakang teks; teks tidak pernah dipindah demi ilustrasi. Watermark teks "BIMS" di hero dipertahankan.
- **Ikon:** SVG satu keluarga di `src/components/icons.tsx` (termasuk Instagram, WhatsApp, kursi) dipakai di langkah booking dan footer.
- **Chat artifact:** tidak lagi dipakai di login/daftar; panel kiri memakai logo BIMS besar (7 %) sebagai watermark.
- **Halaman pendek:** footer menempel di dasar layar (`min-height: 100dvh`, flex kolom).
