# 08 — Tasks & Rencana Eksekusi

| | |
|---|---|
| Status | Arsip v0.1 — sebagian task sudah tidak relevan |
| Pemilik | PM |
| Terakhir diperbarui | 21 Nov 2026 |
| Dokumen terkait | [Arsitektur baru](./15-simplified-architecture.md) · [Decisions](./09-decisions.md) |

> **Catatan:** task yang menyebut Apps Script/Sheets, LLM, atau bridge dua arah sudah **dibatalkan** (ADR-016/017). Dokumen ini disimpan sebagai jejak perencanaan awal. Status implementasi terkini ada di [15 — Arsitektur Sederhana](./15-simplified-architecture.md) dan halaman `/status`.

---

## 1. Milestone

| ID | Milestone | Durasi | Tujuan | Exit criteria |
|---|---|---|---|---|
| **M0** | Akses & baseline | 1 minggu | Semua blocker akses beres, baseline terukur | 5 metrik baseline + akses Google/Meta/domain |
| **M1** | Fondasi | 2 minggu | Pesan masuk → keluar, jadwal terbaca | Echo bot + `availability.get` akurat |
| **M2** | Concierge | 2 minggu | Booking nyata lewat WhatsApp | 10 booking tanpa admin, 0 double booking |
| **M3** | Reminder & keandalan | 1 minggu | Pengingat otomatis, sistem tahan gagal | >95% reminder terkirim, chaos test lulus |
| **M4** | Waitlist & demand | 1 minggu | Slot batal terisi kembali | 1 slot terisi < 30 menit dalam uji |
| **M5** | Brand surface & pilot | 1 minggu + 30 hari | Landing, dashboard, pilot terukur | Laporan pilot + go/no-go |

Total build: **8 minggu**. Pilot: 30 hari setelahnya.

### Status per 20 Nov 2026

| Milestone | Status |
|---|---|
| M0 — Akses & baseline | Sebagian: dokumen selesai; akses Google/Meta & baseline belum |
| M1 — Fondasi | **Selesai (kode)** — lihat [10-phase-1.md](./10-phase-1.md) |
| M2 — Concierge | **Selesai (kode)** — lihat [11-phase-2.md](./11-phase-2.md) |
| M3 — Reminder & keandalan | **Selesai (kode)** — lihat [12-phase-3.md](./12-phase-3.md) |
| M4–M5 | Belum mulai |

---

## 2. Backlog

Estimasi: `S` = ≤1 hari, `M` = 2–3 hari, `L` = 4–5 hari.

### M0 — Akses & baseline

| ID | Task | Est | Dep | Ref |
|---|---|---|---|---|
| BIMS-001 | Kontrak akses: akun Google, deployment Apps Script, salinan Sheet | S | — | A-01 |
| BIMS-002 | Ekspor Sheet, hitung 5 metrik baseline | M | 001 | [07 §5](./07-analytics.md) |
| BIMS-003 | Setup Meta Business, verifikasi bisnis, siapkan nomor | L | — | A-02 |
| BIMS-004 | Provision repo, Vercel, Neon, CI, env | S | — | TRD §9 |
| BIMS-005 | Domain + DNS + email | S | — | F-14 |
| BIMS-006 | Cek requirement template & kategori Meta | S | 003 | Q-05 |
| BIMS-007 | Wawancara admin: 20 pertanyaan yang paling sering | S | — | PRD §6 |

### M1 — Fondasi

| ID | Task | Est | Dep | Ref |
|---|---|---|---|---|
| BIMS-010 | Skema DB + migrasi + seed | M | 004 | [ERD](./03-erd.md) |
| BIMS-011 | Webhook: signature, dedupe, ack, enqueue | M | 010 | TRD §6 |
| BIMS-012 | Worker skeleton + retry + dead letter | M | 011 | TRD §7 |
| BIMS-013 | Kirim/terima teks WA + echo bot | M | 011 | F-01 |
| BIMS-014 | Apps Script `doPost`: HMAC, lock, idempotensi | L | 001 | TRD §4 |
| BIMS-015 | `catalog.get` + `availability.get` (durasi-aware) | L | 014 | F-03 |
| BIMS-016 | Sinkron katalog & jadwal ke PG | M | 015 | ERD §6 |
| BIMS-017 | Auth admin + RBAC + TOTP | M | 004 | SEC §3.2 |
| BIMS-018 | Logging, trace id, alert dasar | S | 012 | TRD §8 |
| BIMS-019 | Test harness: fixture Sheet + mock Apps Script | M | 014 | TRD §11 |

### M2 — Concierge

| ID | Task | Est | Dep | Ref |
|---|---|---|---|---|
| BIMS-020 | Agent orchestrator + 8 tool | L | 015 | TRD §5 |
| BIMS-021 | State machine slot filling + resume | M | 020 | US-02 |
| BIMS-022 | `booking.create` end-to-end + kode | L | 014 | US-02 |
| BIMS-023 | Reschedule atomik | L | 022 | US-04 |
| BIMS-024 | Cancel + alasan + late cancel | M | 022 | BR-12 |
| BIMS-025 | FAQ: jam, lokasi, harga, libur barber | M | 020 | US-01 |
| BIMS-026 | Handoff + notifikasi admin | M | 017 | US-06 |
| BIMS-027 | Opt-in/out + consent log | S | 010 | US-07 |
| BIMS-028 | Admin inbox v0 | L | 017 | US-08 |
| BIMS-029 | Shadow mode (saran, tidak kirim) | S | 020 | TRD §13 |
| BIMS-030 | Uji 10 booking nyata | M | 022 | DoD |

### M3 — Reminder & keandalan

| ID | Task | Est | Dep | Ref |
|---|---|---|---|---|
| BIMS-031 | Cron tick + `SKIP LOCKED` + dedupe | M | 012 | TRD §7 |
| BIMS-032 | Reminder H-1 + parsing balasan | M | 031 | US-05 |
| BIMS-033 | Ajukan & uji template utility | S | 003 | Design §4 |
| BIMS-034 | Retry, backoff, alert pengiriman | S | 012 | TRD §8 |
| BIMS-035 | Event analytics + dashboard harian | M | 010 | [07 §6](./07-analytics.md) |
| BIMS-036 | Load test 50 pesan/menit + chaos Apps Script | M | 022 | TRD §11 |

### M4 — Waitlist & demand

| ID | Task | Est | Dep | Ref |
|---|---|---|---|---|
| BIMS-040 | Model waitlist + pencocokan slot | L | 022 | US-09 |
| BIMS-041 | Tawaran, expiry, kandidat berikutnya | M | 040 | US-09 |
| BIMS-042 | Deteksi slot kosong + kampanye | M | 035 | F-15 |
| BIMS-043 | Repeat reminder berbasis interval | M | 032 | F-12 |

### M5 — Brand & pilot

| ID | Task | Est | Dep | Ref |
|---|---|---|---|---|
| BIMS-050 | Landing page (konten + implementasi) | L | 005 | Design §6 |
| BIMS-051 | SEO, schema, OG, performance budget | S | 050 | F-14 |
| BIMS-052 | Dashboard mingguan/bulanan | M | 035 | 07 §6 |
| BIMS-053 | Runbook, training admin, dokumentasi serah terima | M | 028 | SEC §9 |
| BIMS-054 | Pilot 30 hari + laporan | M | semua | PRD §14 |
| BIMS-055 | Hygiene: perbaiki tombol konfirmasi & tanggal hardcoded | S | 001 | F-16 |

---

## 3. Sprint 1 (2 minggu)

**Tujuan:** membuktikan bahwa kita bisa membaca jadwal yang benar dari sistem lama, dan mengirim pesan.

| Hari | Fokus | Output |
|---|---|---|
| 1–2 | Akses, salinan Sheet, baseline | Laporan 5 metrik |
| 3–4 | Skema DB, repo, Vercel, Neon | `main` ter-deploy, migrasi jalan |
| 5–6 | Webhook + verifikasi + dedupe | Pesan masuk tercatat |
| 7–8 | Kirim teks + echo bot | Balasan otomatis |
| 9 | Apps Script `doPost` + HMAC | `catalog.get` hidup |
| 10 | `availability.get` + sinkron | Slot akurat untuk 7 hari |
| 11 | Test harness + fixture | 20 test hijau |
| 12 | Demo internal + retro | Keputusan lanjut/tidak |

**Demo akhir sprint:** kirim "Alin kosong kapan?" → dapat jawaban dari data asli.

---

## 4. Critical path

```
Akses Google (001) ──► doPost bridge (014) ──► availability (015) ──► booking (022)
                                                              │
Meta verifikasi (003) ──► webhook (011) ──► worker (012) ─────┘
                                                              ▼
                                                    reminder (032) ──► pilot (054)
```

Yang paling sering telat: **verifikasi Meta** dan **akses akun Google**. Mulai keduanya di hari pertama.

---

## 5. Dependensi ke klien

| # | Yang dibutuhkan | Kapan | Blocker |
|---|---|---|---|
| C-01 | Akses/ownership akun Google & deployment | Hari 1 | Ya |
| C-02 | Salinan Sheet (read) | Hari 1 | Ya |
| C-03 | Durasi tiap layanan | Hari 2 | Ya |
| C-04 | Daftar barber + hari libur | Hari 2 | Ya |
| C-05 | Meta Business + verifikasi | Hari 1 | Ya |
| C-06 | Nomor WA untuk Cloud API | Hari 1 | Ya |
| C-07 | Keputusan auto-confirm | Hari 3 | Ya |
| C-08 | Aset brand (logo, foto) | Minggu 4 | Tidak |
| C-09 | Domain | Minggu 6 | Tidak |
| C-10 | PIC admin untuk training | Minggu 7 | Tidak |

---

## 6. Definition of Ready

Sebuah task boleh masuk sprint jika:

- [ ] Punya ID requirement (`US-*`, `F-*`, `BR-*`).
- [ ] Acceptance criteria jelas.
- [ ] Copy/desain tersedia (jika user-facing).
- [ ] Kontrak data jelas (input/output).
- [ ] Data uji tersedia.
- [ ] Dependensi selesai atau di-mock.

## 7. Definition of Done

- [ ] Sudah di-review minimal 1 engineer lain.
- [ ] Unit/integration test relevan hijau.
- [ ] Ada preview deployment yang bisa dicoba.
- [ ] Event analytics terkirim.
- [ ] Dokumen terkait diperbarui (ERD/TRD/ADR).
- [ ] Tidak ada PII di log.
- [ ] Runbook diperbarui jika menyentuh operasional.

---

## 8. Ritme

| Ritme | Isi |
|---|---|
| Harian | 15 menit: kemarin, hari ini, blocker |
| Mingguan | Demo ke klien + metrik |
| Akhir milestone | Retro + keputusan lanjut |
| Setiap ADR baru | Dicatat di [Decisions](./09-decisions.md) |
