# 02 — PRD: BIMS Front Desk

| | |
|---|---|
| Status | Draft v0.2 — arah disederhanakan |
| Pemilik | Product |
| Terakhir diperbarui | 21 Nov 2026 |
| Dokumen terkait | [Discovery](./01-discovery.md) · [ERD](./03-erd.md) · [TRD](./04-trd.md) · [Arsitektur baru](./15-simplified-architecture.md) · [Analytics](./07-analytics.md) |

> **Perubahan arah (21 Nov 2026):** Apps Script/Sheets dan AI dihapus dari jalur booking. Postgres menjadi sumber kebenaran. Lihat [15 — Arsitektur Sederhana](./15-simplified-architecture.md).

---

## 1. Ringkasan

BIMS sudah memiliki back office untuk kasir, buku kas, laporan laba-rugi, dan komisi. Bagian itu tetap berjalan terpisah dan tidak dibangun ulang.

Yang dibangun di sini adalah **sistem booking + resepsionis WhatsApp**: pelanggan bisa memilih slot sendiri di web atau chat, bot menjawab dengan aturan yang bisa diprediksi, dan pengingat H-1 mengurangi no-show. Booking, pelanggan, katalog, dan jadwal hidup di Postgres.

**Bukan** pengganti kasir. **Bukan** sistem pembukuan.

---

## 2. Problem statement

### 2.1 Masalah yang dinyatakan klien

Auto-reply WhatsApp mereka berbunyi:

> "Untuk menghindari antrean dan memastikan barber tersedia, kami sarankan melakukan booking terlebih dahulu."

Artinya klien percaya masalahnya adalah **antrean dan ketersediaan barber** — masalah operasional.

### 2.2 Masalah yang ditunjukkan data

| Sinyal | Bukti |
|---|---|
| Pertanyaan sama dijawab manusia berulang | "punten a alin libur leres?" dijawab manual jam 8:57 |
| Konfirmasi manual | Pelanggan mengirim screenshot kartu "Pending" ke WhatsApp |
| Jadwal tidak sadar durasi | Slot per jam; bentrok hanya dicek jika jam identik |
| Tidak ada retensi | Tidak ada reminder, win-back, atau loyalty |
| Kanal utama = WhatsApp | Pelanggan bertanya di WA meski jawabannya ada di aplikasi |
| Konten tanpa funnel | 132 post, 484 followers |

### 2.3 Hipotesis

> Bottleneck BIMS bukan kapasitas booking, melainkan **utilisasi kursi yang tidak rata** dan **pelanggan yang tidak kembali**. Sistem yang ada mengelola transaksi, bukan hubungan.

### 2.4 Yang harus dibuktikan sebelum build penuh

Hipotesis ini wajib divalidasi dengan 4 angka dari Sheet mereka (lihat [Analytics §5](./07-analytics.md)): repeat rate 45 hari, fill rate per barber-hour, konsentrasi pelanggan per barber, dan no-show rate.

**Gate:** jika repeat rate ternyata sudah >70% dan fill rate >85%, scope harus dipersempit menjadi efisiensi admin saja.

---

## 3. Tujuan

### 3.1 Business outcomes (90 hari setelah pilot)

| Metrik | Baseline | Target |
|---|---|---|
| Fill rate per barber-hour | `TBD` | **+15 pp** |
| Repeat rate 45 hari | `TBD` | **+10 pp** |
| Waktu admin untuk balas WA | `TBD` | **−50%** |
| No-show rate | `TBD` | Tidak naik |

### 3.2 Product north star

> **Persentase booking yang terkonfirmasi tanpa intervensi admin.**

Target: 80% pada akhir M3. Diukur mingguan, per channel.

### 3.3 Guardrail

| Guardrail | Batas |
|---|---|
| Double booking | **0** (zero tolerance) |
| Opt-out pesan marketing | < 2% per bulan |
| CSAT percakapan | ≥ 4,5 / 5 |
| Respons bot p95 | < 5 detik |
| Handoff ke manusia | < 30% percakapan |

---

## 4. Non-goals (MVP)

- Membangun ulang kasir, buku kas, atau laporan keuangan.
- Loyalty poin, membership berbayar, atau gift card.
- Multi-cabang / multi-tenant.
- Aplikasi native iOS/Android.
- Payment gateway penuh (DP hanya jika masuk P2).
- Mengganti brand atau repositioning total.

---

## 5. Persona

| Persona | Konteks | Kebutuhan utama | Rasa sakit |
|---|---|---|---|
| **Pemilik** (operator) | Mengelola angka, sudah punya sistem | Kursi terisi, margin terjaga, tidak kehilangan kontrol | Tidak tahu pelanggan mana yang tidak kembali |
| **Admin** | Pegang WA + kasir | Berhenti menjawab pertanyaan berulang | Balas chat sambil melayani pelanggan |
| **Barber** (mis. Alin) | Punya hari libur & komisi | Jadwal jelas, tidak dobel | Pelanggan datang di hari libur |
| **Pelanggan tetap** | Tahu barber favorit | Cepat, dikenali, tidak perlu menjelaskan ulang | Harus chat dulu untuk tahu slot |
| **Pelanggan baru** | Dari IG/Maps | Percaya, tahu harga, mudah booking | Takut mahal / takut antre |

---

## 6. Jobs to be done

1. *"Kalau saya mau cukur, saya ingin tahu barber langganan saya kosong kapan — tanpa menunggu dibalas."*
2. *"Kalau saya sudah 5 minggu tidak cukur, saya ingin diingatkan, bukan mengingat sendiri."*
3. *"Kalau saya batal, saya ingin slotnya langsung ditawarkan ke orang lain."*
4. *"Kalau pelanggan tanya hal sensitif, saya ingin sistem menyerahkannya ke saya — bukan mengarang."*
5. *"Saya ingin tahu kursi mana yang paling sering kosong, supaya promosi saya tidak asal."*

---

## 7. Scope

### P0 — wajib untuk pilot

| ID | Fitur |
|---|---|
| F-01 | Terima & balas pesan WhatsApp (teks, gambar masuk tidak diproses) |
| F-02 | Jawab FAQ: jam buka, lokasi, harga, hari libur barber |
| F-03 | Cek ketersediaan sadar durasi (bukan per jam) |
| F-04 | Buat booking + kode booking + konfirmasi |
| F-05 | Reschedule & cancel via percakapan |
| F-06 | Reminder H-1 dengan opsi YA / UBAH / BATAL |
| F-07 | Handoff ke manusia + notifikasi ke admin |
| F-08 | Opt-in / opt-out marketing |
| F-09 | Admin inbox minimal (percakapan yang butuh manusia, booking hari ini) |
| F-10 | Event analytics + dashboard dasar |

### P1 — setelah pilot stabil

| ID | Fitur |
|---|---|
| F-11 | Waitlist otomatis saat slot penuh / ada pembatalan |
| F-12 | Reminder repeat berbasis interval pribadi (H+21/28/35) |
| F-13 | Win-back 60/90 hari |
| F-14 | Landing page + domain sendiri |
| F-15 | Kampanye slot kosong (demand shaping) |
| F-16 | Hygiene existing: perbaiki tombol "Konfirmasi ke Admin", hapus tanggal hardcoded |

### P2 — dievaluasi

F-17 DP / hold untuk jam peak · F-18 no-show policy otomatis · F-19 loyalty ringan · F-20 laporan retensi per barber.

### Di luar scope

Rebuild POS · migrasi keluar Sheets · multi-cabang · app native · payment gateway penuh.

---

## 8. User stories & acceptance criteria

### US-01 — Tanya hari libur barber `P0`

**Diberikan** Alin terdaftar libur setiap Kamis,
**ketika** pelanggan bertanya "Alin libur kapan?" / "alin libur leres?",
**maka** sistem menjawab Kamis dan menawarkan tanggal terdekat yang tersedia,
**dan** tidak ada admin yang terlibat.

### US-02 — Booking baru `P0`

**Diberikan** pelanggan memilih layanan, barber, tanggal, dan jam,
**ketika** pelanggan mengonfirmasi,
**maka** booking tersimpan di Postgres dengan kode `BK...`, status `pending`,
**dan** muncul di dashboard admin,
**dan** pelanggan menerima kode booking di layar atau WhatsApp.

### US-03 — Slot bentrok `P0`

**Diberikan** slot 16:00–16:45 sudah terisi,
**ketika** pelanggan memilih 16:00 untuk layanan 45 menit,
**maka** sistem menolak, menjelaskan, dan menawarkan minimal 2 alternatif terdekat,
**dan** tidak pernah membuat dua booking yang overlap untuk barber yang sama.

### US-04 — Reschedule `P0`

**Diberikan** pelanggan punya booking aktif,
**ketika** ia minta pindah jadwal,
**maka** slot lama dilepas **atomik** dan slot baru dipesan,
**dan** jika slot baru gagal, slot lama tetap utuh.

### US-05 — Reminder H-1 `P0`

**Diberikan** booking aktif untuk besok,
**ketika** cron H-1 berjalan,
**maka** pelanggan menerima satu pesan utility berisi waktu, barber, dan pilihan YA/UBAH/BATAL,
**dan** balasan YA menandai konfirmasi, UBAH membuka reschedule, BATAL membatalkan.

### US-06 — Handoff `P0`

**Diberikan** pelanggan menanyakan hal di luar kemampuan (komplain, refund, permintaan khusus),
**ketika** agent tidak yakin,
**maka** percakapan ditandai `human`, admin diberi notifikasi,
**dan** bot berhenti membalas sampai admin mengembalikan kontrol.

### US-07 — Opt-out `P0`

**Diberikan** pelanggan menulis "STOP" / "jangan chat lagi",
**maka** semua pesan marketing berhenti seketika,
**dan** status opt-out tercatat dengan waktu & sumber,
**dan** reminder transaksional untuk booking aktif tetap dikirim (sesuai kebijakan Meta).

### US-08 — Admin inbox `P0`

Admin bisa melihat percakapan yang butuh manusia, membalas, mengambil alih, dan mengembalikan ke bot. Setiap aksi tercatat di audit log.

### US-09 — Waitlist `P1`

Saat slot yang diminta penuh, pelanggan bisa masuk waitlist. Jika ada pembatalan, slot ditawarkan ke orang pertama dengan batas waktu (mis. 15 menit) sebelum lanjut ke berikutnya.

### US-10 — Landing page `P1`

Halaman publik di domain sendiri: layanan + harga, barber, bukti sosial, jam, lokasi, CTA WhatsApp. Target LCP < 2,5 detik di 4G.

---

## 9. Alur utama

### 9.1 Booking via WhatsApp

1. Pelanggan kirim pesan (atau klik link `wa.me` dengan prefill).
2. Sistem identifikasi nomor → profil dikenal / baru.
3. Agent tanya kebutuhan (layanan → barber → waktu) **satu pertanyaan per pesan**.
4. Cek ketersediaan real-time.
5. Tampilkan ringkasan + minta konfirmasi eksplisit.
6. Tulis booking → kirim kode + simpan.
7. Jadwalkan reminder H-1 dan follow-up pasca-visit.

### 9.2 Reminder & konfirmasi

`Cron 5 menit` → ambil booking besok → kirim template → simpan status terkirim → proses balasan → update status.

### 9.3 Waitlist

`Booking dibatalkan` → cari waitlist yang cocok (barber + rentang waktu) → kirim tawaran + expiry → jika tidak dijawab, lanjut kandidat berikutnya → jika habis, slot dibuka publik.

### 9.4 Handoff

`Intent tidak dikenal 2x` **atau** `topik sensitif` **atau** `pelanggan minta manusia` → set `conversation.status = human` → notifikasi admin → bot diam.

---

## 10. Aturan bisnis

| ID | Aturan |
|---|---|
| BR-01 | Zona waktu tunggal: `Asia/Jakarta`. Simpan UTC, tampilkan WIB. |
| BR-02 | Slot booking per jam (09.00–18.00); durasi diambil dari layanan. Slot penuh tetap tampil dengan status tidak tersedia. |
| BR-03 | Buffer antar layanan: `TBD` (default 5 menit). |
| BR-04 | Minimal advance booking mengikuti setting `minAdvance` yang ada. |
| BR-05 | Horizon booking maksimal 30 hari. |
| BR-06 | Slot terakhir harus selesai sebelum jam tutup. |
| BR-07 | Libur toko, libur rutin barber, libur khusus, dan blokir slot wajib dihormati. |
| BR-08 | Satu barber tidak boleh punya dua booking overlap, termasuk buffer. |
| BR-09 | Harga & promo dihitung server-side dari katalog; agent tidak boleh mengarang harga. |
| BR-10 | Booking baru dari WhatsApp berstatus `Pending` sampai dikonfirmasi admin (kecuali auto-confirm diaktifkan, `[PERLU KEPUTUSAN]`). |
| BR-11 | Reschedule = lepas slot lama + ambil slot baru dalam satu transaksi. |
| BR-12 | Pembatalan < 2 jam sebelum jadwal dicatat sebagai `late_cancel`. |
| BR-13 | No-show ditandai setelah 15 menit dari jadwal oleh admin. |
| BR-14 | Opt-out marketing tidak menghapus data; hanya menghentikan pengiriman marketing. |
| BR-15 | Semua tulisan booking harus idempoten berdasarkan `idempotency_key`. |

---

## 11. Non-functional requirements

| Area | Target |
|---|---|
| Webhook ack | < 1 detik (selalu 200, proses async) |
| Respons percakapan | p95 < 5 detik |
| Cek ketersediaan | p95 < 1,5 detik |
| Uptime | 99,5% pada 08:00–21:00 WIB |
| Duplikasi pesan | 0 (dedupe `wa_message_id`) |
| Audit | Setiap write punya aktor, waktu, payload |
| Bahasa | Indonesia; Sunda ringan jika pelanggan memulai |
| Kepatuhan | UU PDP No. 27/2022 + kebijakan WhatsApp Business |

---

## 12. Asumsi & risiko

| # | Asumsi/risiko | Dampak | Mitigasi |
|---|---|---|---|
| A-01 | Klien bisa memberi akses akun Google & deployment | Blocker M0 | Kontrak akses di awal |
| A-02 | Nomor WA bisa dipindah ke Cloud API tanpa kehilangan riwayat | Tinggi | Verifikasi ke Meta; rencanakan cutover |
| A-03 | Template reminder disetujui Meta | Tinggi | Ajukan utility template lebih awal |
| A-04 | Volume chat masih bisa ditangani satu admin | Sedang | Handoff + jam operasional |
| R-01 | Auto-reply template lama bertabrakan dengan agent | Tinggi | Matikan auto-reply lama saat cutover |
| R-02 | Admin tetap menjawab manual → dua suara | Tinggi | Aturan takeover yang jelas |
| R-03 | Agent salah menjanjikan harga/slot | Tinggi | Tool-only, konfirmasi eksplisit, audit |
| R-04 | Data pelanggan bocor lewat endpoint | Tinggi | Lihat [Security](./06-security-privacy.md) |

---

## 13. Pertanyaan terbuka

| # | Pertanyaan | Untuk | Blocking? |
|---|---|---|---|
| Q-01 | Berapa barber aktif & jam kerjanya? | Klien | Ya |
| Q-02 | Durasi tiap layanan? | Klien | Ya |
| Q-03 | Auto-confirm booking atau tetap Pending? | Klien | Ya (BR-10) |
| Q-04 | Siapa pemegang akun Google/deployment? | Klien | Ya |
| Q-05 | Nomor WA mana yang dipakai untuk Cloud API? | Klien | Ya |
| Q-06 | Apakah pernah pakai gateway WA (Fonnte/WABLAS)? | Klien | Tidak |
| Q-07 | Buffer antar layanan berapa menit? | Klien | Tidak |
| Q-08 | Kebijakan DP untuk jam peak? | Klien | Tidak |

---

## 14. Definition of Done — MVP

- [ ] 10 booking nyata lewat WhatsApp tanpa bantuan admin.
- [ ] 0 double booking dalam 100 skenario uji (termasuk libur, buffer, reschedule).
- [ ] Reminder H-1 terkirim > 95% dan dibalas > 40%.
- [ ] Handoff berfungsi dan admin bisa mengambil alih < 60 detik.
- [ ] Opt-out bekerja dan tercatat.
- [ ] Dashboard menampilkan 4 metrik inti.
- [ ] Runbook insiden + kontak eskalasi tersedia.
