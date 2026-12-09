# Docs — BIMS Front Desk

Dokumen kerja proyek. Semua keputusan produk, data, teknis, dan desain harus bisa dilacak ke salah satu file di sini.

**Fase sekarang:** Fase 0–4 selesai; Fase 5 (Retensi) berikutnya. Arah dan gate ada di [Nakhoda](./00-nakhoda.md). Penyegaran UI/UX 9–10 Des 2026 selesai ([05](./05-design-ux.md) §12–14, [17](./17-rencana-ui-ux-9-des-2026.md), [ADR-026–029](./09-decisions.md)).

## Peta dokumen

| # | Dokumen | Menjawab pertanyaan | Audiens | Status |
|---|---|---|---|---|
| 00 | [Nakhoda Pengembangan](./00-nakhoda.md) | Arah, fase, gate, metrik, dan batas proyek | Semua | Living |
| 01 | [Discovery](./01-discovery.md) | Klien ini siapa, punya apa, masalahnya apa? | Semua | Selesai |
| 02 | [PRD](./02-prd.md) | Kenapa kita membangun ini, untuk siapa, batasnya apa? | Klien, PM, eng, design | Draft |
| 03 | [ERD](./03-erd.md) | Data apa yang disimpan, di mana, dan bagaimana hubungannya? | Eng, data | Draft |
| 04 | [TRD](./04-trd.md) | Bagaimana sistem dibangun dan dioperasikan? | Eng, DevOps | Draft |
| 05 | [Design & UX](./05-design-ux.md) | Bagaimana rasanya produk ini, dan copy-nya apa? | Design, eng, klien | Living |
| 06 | [Security & Privacy](./06-security-privacy.md) | Apa risikonya dan bagaimana kita melindungi data? | Eng, klien | Draft |
| 07 | [Analytics](./07-analytics.md) | Bagaimana kita tahu ini berhasil? | PM, klien, eng | Draft |
| 08 | [Tasks](./08-tasks.md) | Arsip rencana awal; arah baru ada di Nakhoda | PM, eng | Arsip |
| 09 | [Decisions](./09-decisions.md) | Kenapa kita memilih jalan ini, bukan yang lain? | Semua | Living |
| 10 | [Fase 1 — Implementation notes](./10-phase-1.md) | Apa yang sudah dibangun, apa yang belum, dan bagaimana menjalankannya? | Eng, PM, klien | Selesai |
| 11 | [Fase 2 — Concierge](./11-phase-2.md) | Bot booking, handoff, dan admin inbox | Eng, PM, klien | Selesai |
| 12 | [Fase 3 — Reminder & keandalan](./12-phase-3.md) | Queue, cron, reminder H-1, dashboard, 2FA | Eng, PM, klien | Selesai |
| 13 | [Environment & Setup](./13-env-setup.md) | Apa yang sudah disiapkan, apa yang masih perlu dari klien | Semua | Living |
| 14 | [Model Managed Service](./14-managed-service.md) | Scope, SLA, roadmap, komersial, exit plan | Klien, PM | Living |
| 15 | [Arsitektur Sederhana](./15-simplified-architecture.md) | Postgres + WhatsApp, tanpa Apps Script/AI | Eng, PM | Living |
| 16 | [Peran, Rekap, Responsif, Channel](./16-peran-rekap-channel.md) | Siapa login, rekap apa, responsif, Fonnte vs Meta | Semua | Disepakati |
| 17 | [Rencana UI/UX 9 Des 2026](./17-rencana-ui-ux-9-des-2026.md) | Temuan tinjauan klien, analisis, paket kerja, urutan rilis; bagian 7 memuat tindak lanjut 10 Des | Eng, design, klien | Selesai |
| 18 | [Aset portofolio](./18-aset-portofolio.md) | Banner, screenshot mobile, cara membuat ulang, aturan konten | Pemilik, eng | Living |

## Urutan baca per peran

- **Klien / pemilik bisnis:** 00 → 01 → 02 → 07 → 05 (bagian copy) → 08 (milestone).
- **Engineer baru:** 00 → 01 → 02 → 03 → 04 → 06 → 09.
- **Designer:** 00 → 01 → 02 → 05 → 07 (metrik).
- **PM:** 00 → 02 → 08 → 07 → 09.

## Aturan dokumen

1. **PRD menjawab *kenapa & apa*.** Tidak boleh berisi detail implementasi. Kalau ada keputusan teknis, pindahkan ke TRD/ADR.
2. **TRD menjawab *bagaimana*.** Setiap pilihan arsitektur yang tidak obvious harus punya ADR di `09-decisions.md`.
3. **ERD adalah satu-satunya sumber kebenaran skema.** Perubahan kolom wajib update ERD di PR yang sama.
4. **Design memuat copy final, bukan placeholder.** Copy adalah bagian dari produk.
5. **Tasks tidak boleh lebih pintar dari PRD.** Kalau task tidak punya rujukan requirement, task itu dicurigai.
6. **Satu keputusan, satu tempat.** Jangan menduplikasi aturan bisnis di banyak dokumen; rujuk ID-nya (`BR-07`, `ADR-003`).

## Status

| Label | Arti |
|---|---|
| Draft | Boleh berubah, jangan dipakai untuk eksekusi final |
| Review | Menunggu feedback klien/internal |
| Approved | Dasar eksekusi; perubahan butuh catatan |
| Living | Selalu diperbarui (ADR, tasks) |

## Yang tidak masuk repo ini

Proposal komersial, SOW, invoice, dan kontrak disimpan terpisah. Repo ini hanya untuk eksekusi produk.

## Legenda penanda

- `TBD` — belum ada jawaban.
- `[PERLU KEPUTUSAN]` — butuh keputusan klien/internal sebelum lanjut.
- `[ASUMSI]` — dipakai sementara, wajib diverifikasi.
