# 06 — Security & Privacy

| | |
|---|---|
| Status | Draft v0.1 |
| Pemilik | Engineering |
| Terakhir diperbarui | 20 Nov 2026 |
| Dokumen terkait | [ERD](./03-erd.md) · [TRD](./04-trd.md) · [PRD](./02-prd.md) |

---

## 1. Lingkup

Produk memproses data pribadi pelanggan BIMS: nomor WhatsApp, nama, riwayat kunjungan, preferensi barber, dan isi percakapan. Beberapa data existing (alamat lengkap) **tidak akan diminta lagi** di alur baru.

Ancaman utama bukan peretasan canggih, melainkan: kebocoran lewat endpoint longgar, pengambilalihan akun staf, dan penyalahgunaan bot.

---

## 2. Klasifikasi data

| Kelas | Contoh | Penanganan |
|---|---|---|
| **P1 — Rahasia** | Secret WA, service key, token DB | Env var terenkripsi, rotasi 90 hari, tidak pernah di log |
| **P2 — Pribadi** | Nomor WA, nama, riwayat booking, isi chat | Enkripsi at-rest, akses berbasis peran, retensi terbatas |
| **P3 — Internal** | Metrik agregat, katalog, jadwal | Akses internal |
| **P4 — Publik** | Harga, jam buka, profil barber | Boleh tampil di landing |

**Prinsip:** kumpulkan minimal. Alamat rumah tidak diperlukan untuk booking kursi.

---

## 3. Identitas & akses

### 3.1 Pelanggan

- Identitas dasar = nomor WhatsApp. Untuk chat, nomor diambil dari `wa_id` payload, bukan dari teks pesan.
- Booking tanpa akun tetap bisa: nama + nomor + kode booking.
- Akun customer **opsional**: nomor + password. Tidak ada login sosial.
- Nomor belum tentu terverifikasi saat daftar; OTP WhatsApp opsional. Jangan tampilkan data sensitif sebelum verifikasi kode booking/password.
- Aksi sensitif (riwayat, ubah profil) hanya untuk pemilik sesi.
- Rate limit login dan pesan; lockout setelah percobaan gagal berulang.

### 3.2 Staf

| Peran | Hak |
|---|---|---|
| Owner | Semua, termasuk katalog, user, laporan, ekspor |
| Cashier | Operasional harian, walk-in, pembayaran, rekap harian |
| Barber | Jadwal & komisi sendiri |
| Customer | Booking & riwayat sendiri (opsional login) |

- Login akun pribadi + password (min 12 karakter) + **TOTP**; wajib owner & cashier, dianjurkan barber.
- Sesi staf 8 jam; revoke semua sesi saat ganti password.
- Tidak ada akun bersama. Setiap aksi masuk `audit_log` dengan `actor_user_id`.
- Owner membuat akun staf; tidak ada self-signup staf.
- Panel lama (`?page=admin`) harus dipensiunkan atau dilindungi sebelum pilot.

### 3.3 Service-to-service

- HMAC-SHA256 dengan secret terpisah per integrasi.
- `requestId` + `ts` (tolak > 5 menit) untuk replay protection.
- Allowlist action; tidak ada eksekusi dinamis.

---

## 4. Keamanan webhook

1. Verifikasi `X-Hub-Signature-256` terhadap **body mentah** (bukan JSON hasil parse).
2. Tolak jika signature tidak cocok — **403**, jangan 200.
3. Dedupe `wa_message_id` di `inbound_event` (unique index).
4. Ack < 1 detik; pemrosesan async.
5. Endpoint tidak mengekspos data pelanggan di respons.
6. Secret verifikasi dirotasi saat insiden.

---

## 5. Keamanan bot deterministik

| Risiko | Kontrol |
|---|---|
| Prompt injection / instruksi palsu | Tidak ada LLM. Pesan hanya dicocokkan ke intent dan state machine. |
| Manipulasi harga/slot | Angka hanya dari katalog Postgres; input pengguna tidak pernah menjadi harga. |
| Akses data pelanggan lain | Semua query memakai `customer_id` dari nomor pengirim yang terverifikasi webhook. |
| Eksekusi berulang | `wa_message_id` unik + `idempotency_key` unik di booking. |
| Banjir pesan | Job queue + dedupe; rate limit belum diterapkan di level HTTP. |
| Konten berbahaya | Bot tidak mengeksekusi perintah; handoff ke staf untuk kasus aneh. |

**Tidak ada prompt atau completion yang disimpan** karena tidak ada model bahasa. Isi pesan tetap disimpan untuk audit percakapan (retensi 24 bulan).

---

## 6. Kepatuhan

### 6.1 UU PDP No. 27/2022

| Kewajiban | Implementasi |
|---|---|
| Dasar pemrosesan | Kontrak layanan + persetujuan marketing |
| Transparansi | Pesan pembuka menjelaskan data dipakai untuk booking & pengingat |
| Hak subjek data | Akses, koreksi, hapus, tarik consent — lewat WhatsApp atau staf |
| Retensi | Sesuai [ERD §7](./03-erd.md) |
| Notifikasi kebocoran | ≤ 3×24 jam ke subjek data & otoritas |
| Penunjukan PIC | `TBD` — kontak privasi BIMS |

### 6.2 Kebijakan WhatsApp / Meta

- Marketing hanya ke nomor dengan opt-in tercatat.
- Template utility vs marketing dipisah; jangan menyamarkan marketing sebagai utility.
- Hormati opt-out seketika.
- Pantau quality rating; jika turun, hentikan kampanye.
- Jangan kirim pesan di luar 09:00–20:00 WIB kecuali transaksional.

---

## 7. Vendor & data processing

| Vendor | Data | Peran | Catatan |
|---|---|---|---|
| Meta (WhatsApp Cloud API) | Nomor, isi pesan | Processor | Wajib DPA |
| Vercel | Log, runtime | Processor | Region `TBD` |
| Neon | Database | Processor | Region Singapura |

Daftar ini wajib diperbarui setiap menambah vendor.

---

## 8. Threat model (ringkas)

| # | Ancaman | Dampak | Mitigasi |
|---|---|---|---|
| T-01 | Webhook palsu | Booking/hapus data | Signature + HMAC + rate limit |
| T-02 | Replay pesan | Booking ganda | Dedupe + idempotensi + timestamp |
| T-03 | Ambil alih nomor WA | Akses riwayat | Verifikasi kanal; tidak ada data sensitif di chat |
| T-04 | Brute force akun staf | Kontrol penuh | TOTP + lockout + alert |
| T-05 | Insider | Manipulasi booking/kas | Audit log immutable + least privilege |
| T-06 | Prompt injection | Aksi tidak sah | Tool allowlist + konfirmasi |
| T-07 | Kebocoran DB | PII bocor | Enkripsi, akses terbatas, backup terenkripsi |
| T-08 | Dependency compromise | RCE | Lockfile, audit CI, update rutin |
| T-09 | Spam/abuse | Biaya & reputasi | Rate limit per nomor, blokir |
| T-10 | Log bocor PII | Pelanggaran PDP | Redaksi nomor & isi pesan di log |

---

## 9. Insiden

| Severity | Contoh | Respons |
|---|---|---|
| S1 | Data bocor, akun staf diambil alih | 15 menit: kill switch, rotasi secret, notifikasi owner |
| S2 | Bot mengirim salah harga massal | 1 jam: matikan bot, koreksi, kabari pelanggan |
| S3 | Webhook down | 4 jam: fallback manual, monitor |
| S4 | Bug kecil | Sprint berikutnya |

**Runbook wajib ada sebelum pilot:** rotasi token WA, revoke sesi staf, restore DB, nonaktifkan kampanye, ekspor audit log.

---

## 10. Checklist sebelum pilot

- [ ] Signature webhook diverifikasi dan diuji dengan payload palsu.
- [ ] 2FA aktif untuk owner & kasir.
- [ ] Panel admin lama tidak lagi publik.
- [ ] Tidak ada PII di log (sampling 100 baris).
- [ ] Retensi & penghapusan berjalan (uji satu pelanggan).
- [ ] Opt-out diuji end-to-end.
- [ ] DPA Meta ditandatangani.
- [ ] Runbook insiden + kontak eskalasi tersedia.
- [ ] Backup DB diuji restore.
