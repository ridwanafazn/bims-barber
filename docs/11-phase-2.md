# 11 — Fase 2: Concierge (Implementation Notes)

| | |
|---|---|
| Status | Selesai (kode) — menunggu kredensial untuk uji nyata |
| Tanggal | 20 Nov 2026 |
| Lingkup | M2 — Agent, booking, reschedule/cancel, handoff, inbox |
| Dokumen terkait | [PRD](./02-prd.md) · [TRD](./04-trd.md) · [10 — Fase 1](./10-phase-1.md) |

---

## 1. Ringkasan

Fase 2 membuat bot **bisa menyelesaikan pekerjaan**, bukan hanya membalas:

- Memahami pesan Indonesia/Sunda tanpa LLM (deterministik).
- Menjawab harga, jam, lokasi, dan hari libur barber dari data asli.
- Menjalankan slot filling: layanan → barber → tanggal → jam → konfirmasi.
- Membuat, memindah, dan membatalkan booking lewat bridge Apps Script.
- Menyerahkan ke manusia saat ragu, dan admin bisa membalas dari inbox.
- Mencatat opt-in/opt-out dan event analytics.

LLM hanya dipakai sebagai **fallback klasifikasi** ketika aturan deterministik tidak paham. Semua kebenaran (harga, slot, status) tetap dari tool.

```mermaid
flowchart LR
  WA[Pesan WhatsApp] --> D[Dedupe]
  D --> A[Agent deterministik]
  A -->|tidak paham| L[LLM fallback]
  A --> S[State machine]
  S --> T[Tools]
  T --> V[Cek ketersediaan]
  T --> B[Booking service]
  B --> BR[Apps Script]
  BR --> GS[(Google Sheets)]
  B --> PG[(Mirror Postgres)]
  A --> H[Handoff]
  H --> IN[Admin inbox]
  IN --> WA
```

---

## 2. Yang dibangun

| Kapabilitas | Status |
|---|---|
| NLU deterministik (intent + entitas) | Selesai |
| Slot filling dengan state persisten | Selesai |
| Booking create + recheck anti-bentrok | Selesai |
| Reschedule atomik (lepas + ambil) | Selesai |
| Cancel + konfirmasi | Selesai |
| FAQ: harga, jam, lokasi, libur barber | Selesai |
| Handoff + notifikasi WA admin | Selesai |
| Opt-in / opt-out + consent log | Selesai |
| Admin inbox (reply, kembalikan ke bot) | Selesai |
| Shadow mode | Selesai |
| LLM fallback (opsional) | Selesai, butuh API key |
| Waitlist & campaign | Belum (Fase 4) |
| Reminder H-1 | Belum (Fase 3) |

---

## 3. File

```
src/server/agent/
  types.ts          state, deps, entitas
  intent.ts         deteksi intent + parsing tanggal/jam
  orchestrator.ts   state machine + tool invocation
  llm.ts            fallback klasifikasi via AI Gateway
  run.ts            adapter DB + bridge + analytics
src/server/booking/
  service.ts        slot, create, reschedule, cancel, mirror
src/server/
  catalog.ts        cache katalog 60 detik
  admin-session.ts  token sesi + verifikasi password
  admin-auth.ts     cookie, requireAdmin, signIn/out
src/app/admin/
  page.tsx          inbox + booking hari ini
  login/page.tsx    form login
  actions.ts        login, logout, reply, return-to-bot
```

---

## 4. Alur percakapan

### 4.1 State

```
idle
 ├─ choose_service → choose_barber → choose_date → choose_time → confirm_booking
 ├─ confirm_cancel
 └─ reschedule_date → reschedule_time → confirm_reschedule
      (kapan saja) → awaiting_human
```

State disimpan di `conversation.state` (jsonb), jadi percakapan bisa dilanjutkan setelah restart.

### 4.2 Contoh

> **Pelanggan:** mau cukur saja besok jam 4 sama alin
>
> **BIMS:** Ini ringkasannya:
> • Cukur Saja (Rp 30.000)
> • Alin
> • Sabtu, 21 November 2026 · 16:00
>
> Balas YA kalau sudah betul.
>
> **Pelanggan:** ya
>
> **BIMS:** Booking masuk ✅
> Kode: BK2611201600
> Sabtu, 21 November 2026 · 16:00 sama Alin.
>
> Saya ingatkan H-1 ya kak.

Jika slot baru diambil:

> **BIMS:** Maaf kak, slot itu baru saja diambil.
> Yang masih kosong:
> • 15:00
> • 17:00
>
> Pilih jam lain ya.

### 4.3 Aturan penting

- **Konfirmasi eksplisit** sebelum semua write.
- **Cek ulang slot** tepat sebelum `booking.create` (anti-race).
- **Jangan mengarang harga**: output dari katalog.
- **Dua kali tidak paham** → handoff.
- **Opt-out** langsung menghentikan marketing.

---

## 5. Booking pipeline

```
createBooking
  ├─ getCatalog (cache 60s)
  ├─ getSlots (durasi + buffer + libur + booking aktif)
  ├─ pastikan startAt masih ada
  ├─ Apps Script booking.create (requestId = idempotencyKey)
  ├─ mirror ke Postgres (best effort)
  └─ return externalId
```

- `requestId` dipakai sebagai kunci idempotensi di Apps Script (sheet `BimsIdempotency`, retensi 7 hari).
- Jika mirror Postgres gagal, booking **tetap dianggap sukses** karena Sheets adalah sumber kebenaran.
- `reschedule`: cek slot tujuan → panggil bridge → update mirror.
- `cancel`: panggil bridge → update mirror.

---

## 6. Admin inbox

| Fitur | Catatan |
|---|---|
| Login password | `ADMIN_PASSWORD`, cookie HMAC 8 jam |
| Daftar `human` | 20 percakapan terbaru |
| Riwayat pesan | 6 pesan terakhir per percakapan |
| Balas | Kirim via WhatsApp + simpan pesan + audit |
| Kembalikan ke bot | Set status `bot`, state `idle` |
| Booking hari ini | Read-only, dari mirror |

**Caveat:** ini auth v0 (satu password, tanpa 2FA). Jangan dipakai di produksi terbuka sebelum Fase 3. ADR-013.

---

## 7. Mode agent

| Mode | Perilaku |
|---|---|
| `live` | Agent menjawab dan menulis booking |
| `shadow` | Agent menghitung saran, **tidak menulis**, pelanggan dapat balasan holding; saran disimpan sebagai event `agent_suggestion` |
| `off` | Balasan holding saja |

Default: `live`. Untuk pilot, jalankan `shadow` satu hari lalu bandingkan saran dengan balasan admin.

---

## 8. Verifikasi

| Pemeriksaan | Hasil |
|---|---|
| `npm test` | **71 test, 9 file — lulus** |
| `npm run typecheck` | lulus |
| `npm run build` | lulus |
| `/` | 200 |
| `/admin` tanpa sesi | 307 → `/admin/login` |
| `POST /admin/login` | 303 → `/admin`, cookie sesi aktif |
| `/admin` dengan sesi | 200 (tanpa DB menampilkan status "belum siap") |
| `/admin/login` | 200 |
| `/api/health` tanpa env | 503 (benar) |

Cakupan test baru:

- intent & parsing tanggal/jam: 18
- orchestrator end-to-end: 10 (booking, slot filling, slot taken, cancel, reschedule, handoff, FAQ, opt-out, status, harga)
- sesi admin: 4

---

## 9. Penyimpangan & catatan

| Hal | Keputusan | Alasan |
|---|---|---|
| AI SDK 7 | Tidak dipakai; LLM lewat HTTP OpenAI-compatible | Menghindari dependensi besar sebelum terbukti perlu. ADR-012. |
| Tool calling | Registry fungsi + state machine | Deterministik lebih murah & bisa diuji. |
| Auth admin | Password tunggal + cookie | Cepat untuk pilot. ADR-013. |
| Blocks | Belum dibaca dari Sheet | Bridge belum punya action `blocks.list`. |
| Mirror booking | Best effort | Sheets tetap SoR. |
| Race dua pelanggan | Bergantung pada pengecekan di `saveBooking` | Lock lintas request di bridge belum diterapkan; pantau `SLOT_TAKEN` di pilot. |
| ID barber | Dicocokkan via ID **atau** nama | Sheet lama menyimpan nama di Booking, katalog bisa memakai ID. |
| Durasi booking lama | Diambil dari katalog berdasarkan nama layanan | Jika nama tidak cocok, dipakai `blocked_until` dari Sheet. |

---

## 10. Yang belum

1. **10 booking nyata** — butuh nomor WhatsApp + DB + bridge.
2. **Template H-1** — Fase 3.
3. **Queue & retry persisten** — Fase 3.
4. **2FA admin** — Fase 3.
5. **Waitlist** — Fase 4.
6. **Validasi `saveBooking`** — pastikan signature fungsi existing cocok.

---

## 11. Checklist acceptance Fase 2

- [x] Booking end-to-end lewat percakapan (diuji dengan fake bridge).
- [x] Slot bentrok ditolak dan ditawari alternatif.
- [x] Reschedule & cancel berjalan.
- [x] Handoff setelah dua kali tidak paham.
- [x] Opt-out tercatat.
- [x] Admin bisa membalas dan mengembalikan ke bot.
- [x] Shadow mode tidak menulis.
- [ ] Uji dengan nomor WhatsApp nyata.
- [ ] `saveBooking` existing tervalidasi.
- [ ] 10 booking nyata tanpa admin.

Tiga item terakhir adalah gerbang Fase 3.
