# PillCare: Status Project, Phase, dan To-Do

**Per 24 Nov 2026, diperbarui 3 Des dan 7 Des 2026.** Dasar analisis awal: `origin/main` di commit **`f5a85cd`** (17 Nov 2026), ditambah semua branch remote. Pembaruan 3 Des: `git fetch --all`, cek semua branch remote terhadap `feat/roles-invitations` (`b03ca47`), uji merge PR #5 dengan `git merge-tree`, dan to-do (bagian 7) disusun ulang menurut apa yang bisa dikerjakan lebih dulu. Pembaruan 7 Des: semua branch yang tersisa masuk ke `main` lewat PR #8 (merge `5102c91`); dokumen ini, `docs/ai/`, dan README dicocokkan ulang dengan kode `main` di commit itu. Dokumen ini menggantikan laporan verifikasi lama 17 Okt.

**Metode.** Membaca riwayat git, diff, dan kode di `main`. Test emulator dijalankan lokal (hasil di bagian 8). Test backend berjalan di CI GitHub Actions (Postgres 16), tidak di mesin lokal. Aplikasi dan build EAS tidak dijalankan; deployment Vercel hanya dicek dari luar dengan curl (7 Des).

**Legenda:** ✅ selesai · 🟡 sebagian / perlu keputusan · ❌ belum · 🐞 bug terverifikasi

## Isi

1. [Ringkasan](#1-ringkasan)
2. [Posisi branch dan git](#2-posisi-branch-dan-git)
3. [Riwayat perubahan](#3-riwayat-perubahan)
4. [Status per komponen](#4-status-per-komponen)
5. [Phase project](#5-phase-project)
6. [Bug dan risiko terbuka](#6-bug-dan-risiko-terbuka)
7. [To-Do](#7-to-do)
8. [Verifikasi yang dilakukan](#8-verifikasi-yang-dilakukan)
9. [Peta dokumen](#9-peta-dokumen)

---

## 1. Ringkasan

1. **Semua pekerjaan sudah terkumpul di `main`.** Tiga pull request (#1 integrasi backend, #2 onboarding dan auth mobile, #3 *robustness hardening*) sudah di-merge pada 23 Okt dan 5 Nov. Setelah itu ada 11 commit langsung ke `main` (6–17 Nov).
2. **Perubahan terbaru (6–17 Nov) ada di Mobile:**
   - login Google di web memakai alur redirect OAuth Supabase (`/auth/google-callback`);
   - perbaikan register email ganda;
   - deployment web dan server auth ke **Vercel**;
   - konfigurasi build **EAS**.
   Backend dan SmartDevice **tidak berubah** sejak 4 Nov (`f40b196`).
3. **Fungsi inti sudah lengkap.** Provisioning, pairing dengan PIN, jadwal 8 slot, sinkron jadwal lewat WebSocket, penilaian dosis (TAKEN/MISSED), notifikasi realtime, offline-first di emulator, role per lansia, dan rate limit autentikasi semuanya ada di kode.
4. **Pembaruan 24 Nov (PR #4, di-merge ke `main` 3 Des):** push notification, halaman jadwal profil lansia, Roles dan undangan berkode, mute per pillbox, factory reset, sesi auth (handoff 5–9), perbaikan B1 dan B2, serta konfigurasi hosting backend.
5. **Pembaruan 3 Des:** PR #5 (`feat/mobile-ui-onboarding-auth`) mendesain ulang onboarding dan menggabungkan Masuk/Buat akun menjadi satu alur. Di-merge ke `main` 3 Des, setelah PR #4.
6. **Pembaruan 3 Des (PR #6 dan branch `chore/status-followups`):** to-do A.2–A.11 dan B.1–B.2 selesai, termasuk CI GitHub Actions. Seluruh test backend kini lulus di CI. Emulator didesain ulang menjadi tampilan perangkat yang realistis (hanya lapisan tampilan).
7. **Pembaruan 3–7 Des (PR #8, branch `hezki`, di-merge ke `main` 7 Des):** layar Notifikasi dan Pengaturan didesain ulang (kartu dan detail notifikasi, filter per pillbox, filter rentang tanggal dengan kalender; di Pengaturan: akun, preferensi notifikasi, ganti PIN, daftar caregiver), layar Profil Lansia (daftar dan edit), filter `created_from`/`created_before` di `GET /notifications`, dan mode preview UI khusus development. PR #8 juga membawa isi PR #6 dan `chore/status-followups`, sehingga PR #6 tercatat merged dan PR #7 ditutup.
8. **Yang belum:** Backend sudah hidup di Vercel, tetapi sebagai fungsi serverless sehingga rules engine (keputusan dosis terlewat di sisi server) dan deteksi offline tidak berjalan (B4); host resminya diputuskan Render (7 Des) tetapi belum di-deploy karena terhambat verifikasi kartu. Push belum dicoba di HP sungguhan. Rincian di bagian 7.

---

## 2. Posisi branch dan git

Per 7 Des 2026 (setelah `git fetch --all --prune`). **Semua branch remote sudah masuk ke `main`**; tidak ada pekerjaan yang tertinggal di branch lain.

| Branch | Commit teratas | Status |
|---|---|---|
| `main` (remote) | `5102c91` (7 Des) | Memuat semua pekerjaan: PR #4 (merge `df607e5`), PR #5 (merge `039f752`), PR #8 (merge `5102c91`, membawa isi PR #6 dan #7) |
| `feat/roles-invitations` | `b03ca47` (24 Nov) | **PR #4, MERGED** 3 Des. Aman dihapus |
| `feat/mobile-ui-onboarding-auth` | `dbe3f22` (3 Des) | **PR #5, MERGED** 3 Des: redesign onboarding (`ee733fc`), alur Masuk/Buat akun digabung (`3362ef2`), `.gitignore` skill pribadi (`dbe3f22`). Hanya Mobile. Aman dihapus |
| `chore/status-a-items` | `42b65a9` (3 Des) | **PR #6, MERGED** 7 Des (otomatis, karena isinya masuk lewat PR #8): to-do A.2–A.11 dan CI. Aman dihapus |
| `chore/status-followups` | `5882552` (3 Des) | **PR #7, CLOSED** 7 Des: base-nya `chore/status-a-items`, dan semua commit-nya sudah di `main` lewat PR #8. Isi: B.1–B.2, log token provisioning ditolak, waktu emulator ber-offset, redesain tampilan emulator, perapian dokumen. Aman dihapus |
| `hezki` | `86ed431` (7 Des) | **PR #8, MERGED** 7 Des (merge commit, semua 37 commit tetap terlihat). Isi sendiri: `3b3a022` "notification & setting" (Yehezkiel), `6a2e497` mode preview UI, `86ed431` Postman. Masih dipakai pemiliknya; jangan dihapus tanpa bertanya |
| `feat/ui-beranda-pillbox` | `6a2e497` (7 Des) | Nama lain untuk `hezki` sebelum commit Postman; isinya sudah di `main`. Aman dihapus |

Pengecekan ulang 3 Des: sepuluh branch remote lama (`backend/connect-pillbox`, `feat/eldery-option`, `feat/mobile-auth`, `feat/mobile-onboarding-auth`, `feat/mobile-ui-onboarding-auth`, `feat/roles-invitations`, `feat/smart-device-redesign`, `fix/backend-iot-audit`, `fix/robustness-hardening`, `frontend/connect-pillbox`) tidak punya commit yang belum ada di `main`. `hezki` hanya berisi commit merge, dengan tree yang sama dengan `feat/roles-invitations`. Branch lokal yang sudah di-merge (`backend/connect-pillbox`, `feat/mobile-ui-onboarding-auth`, `feat/roles-invitations`, `feat/smart-device-redesign`) dihapus dari repo lokal pada 3 Des; delapan branch remote yang sudah ter-merge dan commit terakhirnya lebih dari dua minggu (`backend/connect-pillbox` `d98ca74`, `feat/eldery-option` `d777e44`, `feat/mobile-auth` `7c71260`, `feat/mobile-onboarding-auth` `4d84a0c`, `feat/smart-device-redesign` `e6d1a0e`, `fix/backend-iot-audit` `8154667`, `fix/robustness-hardening` `9df4bd6`, `frontend/connect-pillbox` `53b6e73`) dihapus dari GitHub pada 3 Des. Semua commit-nya ada di `main`; branch bisa dibuat ulang dari SHA itu. Yang lebih baru (`feat/roles-invitations`, `feat/mobile-ui-onboarding-auth`, `hezki`) masih ada (to-do C.6).

**PR #4 + PR #5:** tidak ada konflik. File yang diubah keduanya hanya `Mobile/src/app/_layout.tsx` dan `Mobile/src/constants/strings.ts`. Hasil gabungan diuji sebelum merge (lihat to-do A.1).

**PR #6, #7, #8 (7 Des):** ketiganya bertumpuk (`main` ← `chore/status-a-items` ← `chore/status-followups` ← `hezki`) dan bercabang dari `039f752`, sehingga merge ke `main` bisa fast-forward tanpa konflik (dicek dengan `git merge-tree`). PR #8 di-merge dengan merge commit setelah semua cek CI hijau.

**Kondisi repo lokal:** ada 2 stash GitHub Desktop (10 Nov) berisi catatan tugas mata kuliah, sudah disalin ke `docs/notes/` (lokal saja). Stash tidak dihapus.

---

## 3. Riwayat perubahan

| Tanggal | Isi | Commit / PR |
|---|---|---|
| 28–30 Sep | Monorepo awal; emulator PySide6 dengan SQLite, scheduler 8 slot, digital twin 3 zona, refill mode | `622c3c8` … `e6d1a0e` |
| 5–17 Okt | Backend inti: model dan migrasi, protokol perangkat (heartbeat, config, config-ack, telemetry), rules engine, adherence, auth server dan app terhubung ke backend nyata. WebSocket `/ws/device` dan `/ws/app`, sinkron emulator yang dipicu event | `1c09597` … `341e9bd` |
| 17–18 Okt | Konteks devices di app, swipe-to-delete, ikon speaker, dokumentasi Postman | `53b6e73` … `3dde8f6` |
| 23 Okt | Pooler transaksi Supabase, pool kecil, `503` saat database sibuk, *advisory lock* untuk tugas latar. Panduan agent (`CLAUDE.md`, `.claude/`, `.agents/`, `docs/ai/`) | `607aa0a`, `f2e8664`, `d98ca74`; **PR #1** |
| 24 Okt – 3 Nov | Validasi profil lansia; Expo SDK 58; protokol perangkat diperkuat; tombol hentikan alarm; outbox emulator lebih tahan error; layar onboarding, masuk, dan buat akun; panggilan jurnal, jam, dan preferensi notifikasi; redesain tab; laporan audit backend dan IoT | `6dc2845` … `4d84a0c`; **PR #2** |
| 4 Nov | *Robustness hardening*: penghitung percobaan PIN di database (migrasi 0007), indeks log event (0008), default `notify_on_taken` TRUE (0009); rate limit route auth; rotasi refresh token atomik; penerapan config di emulator atomik; beban polling app dikurangi | `aa5037f` … `9df4bd6`; **PR #3** (merge 5 Nov) |
| 6 Nov | Login Google di web lewat redirect OAuth (PKCE); perbaikan deteksi email ganda di Prisma; folder Postman *Access control demo* | `445382b`, `79d047c`, `41052cd` |
| 16–17 Nov | Deployment Vercel (Expo server output dan adapter `api/index.js`); `binaryTargets` Prisma untuk Linux; skrip salin query engine; konfigurasi EAS | `e4f8645` … `f5a85cd` |
| 24 Nov | Roles: ubah akses dan undangan berkode sekali pakai (migrasi `0010`, `0011`), layar Anggota; push notification lewat Expo Push API; mute per pillbox (migrasi `0012`); factory reset; sesi auth (batas 30 hari, "Ingat saya" pendek, cookie `HttpOnly`, Prisma `20261124000000`); perbaikan B1 dan B2; Dockerfile dan `render.yaml`; audit sistem 24 Nov | `c6f5525` … `b03ca47`; **PR #4** (merge 3 Des) |
| 3 Des | Onboarding baru dengan tata letak terbelah (responsif) dan alur Masuk/Buat akun digabung | `ee733fc`, `3362ef2`; **PR #5** (KnoWingFly) |
| 3 Des | To-do A.2–A.11: CI GitHub Actions (Backend, SmartDevice, Mobile, image Docker), dasbor tetap jalan saat server mati, header keamanan Vercel, pengerasan secret, IP klien tepercaya, waktu emulator ber-offset, Postman sinkron 81 request, hapus sisa template Expo | `96b8197` … `5882552`; **PR #6**, **PR #7** |
| 3 Des | Emulator didesain ulang seperti perangkat sungguhan: cangkang putih, LED, layar OLED, animasi pop-up, efek suara, tekstur; logika tidak berubah, ditambah test render | `e6d5c1c`, `072fe99` |
| 3–7 Des | Notifikasi dan Pengaturan didesain ulang, layar Profil Lansia (daftar dan edit), filter rentang tanggal notifikasi di backend; mode preview UI; Postman diperbarui | `3b3a022` (Yehezkiel), `6a2e497`, `86ed431`; **PR #8** (merge 7 Des) |

### Detail perubahan terbaru (6–17 Nov)

| Area | Perubahan | File |
|---|---|---|
| Login Google (web) | Web tidak lagi memakai SDK native. Aplikasi memanggil `supabase.auth.signInWithOAuth` dengan `redirectTo` ke `/auth/google-callback`. Layar callback menukar `code` menjadi sesi Supabase (`exchangeCodeForSession`, alur PKCE), lalu menukarnya ke token PillCare lewat `POST /api/auth/google`. Sesi Supabase di web disimpan sementara di `sessionStorage`, lalu di-sign-out | `Mobile/context/auth-context.tsx`, `Mobile/src/app/auth/google-callback.tsx`, `Mobile/utils/supabase.ts` |
| Login Google (native) | Pesan error lebih jelas: tahap mana yang gagal (`googleSignInStage`) dan alasan tombol tidak tersedia (web client ID kosong, modul native tidak ada di Expo Go) | `Mobile/src/lib/google-signin.ts` |
| Register email ganda | Sebelumnya bisa menghasilkan 500 karena `instanceof Prisma...` gagal di bundel server. Kini dicek dari kode error `P2002` | `Mobile/src/server/users.ts` |
| Deployment web | `vercel.json`: build `prisma generate`, lalu `expo export --platform web`, lalu salin query engine Prisma. Semua request diarahkan ke satu fungsi `api/index.js` (`expo-server/adapter/vercel`). URL yang disebut di README: `https://mpc-mobile.vercel.app` | `Mobile/vercel.json`, `Mobile/api/index.js`, `Mobile/scripts/copy-prisma-engine.js`, `Mobile/prisma/schema.prisma` |
| Build EAS | Profil `development`, `preview` (APK), `production`; `projectId` EAS di `app.json` (juga dipakai untuk token push Expo) | `Mobile/eas.json`, `Mobile/app.json` |
| Postman | Folder *Access control demo*: login sebagai caregiver lain, lalu mencoba mengubah jadwal milik caregiver pertama (`404`) | `docs/postman/*` |

---

## 4. Status per komponen

### 4.1 Backend (FastAPI)

| Aspek | Status |
|---|---|
| Endpoint | ✅ **65 operasi HTTP** (24 Nov: +6 Roles, +2 mute per pillbox, +1 factory reset, −1 undangan email) + 2 WebSocket (`/ws/device/{code}`, `/ws/app`). 7 Des: `GET /notifications` menerima rentang `created_from`/`created_before` (opsional, ISO 8601 dengan offset, `422 VALIDATION_ERROR` bila tanpa offset atau terbalik) |
| Protokol perangkat | ✅ Heartbeat, config bernomor versi (`304` bila tidak berubah), config-ack, telemetry idempoten per `event_id`, penolakan per event |
| Perintah ke perangkat | ✅ `trigger_alarm`, `stop_alarm`, `schedule_updated`, `time_sync`, `refill_mode`, `release_slot`, dengan ack ≤ 10 detik |
| Tugas latar | ✅ Rules engine (30 detik) dan presence (5 detik), pool koneksi terpisah, *advisory lock* agar hanya satu instance yang menjalankan |
| Keamanan | ✅ JWT HS256, device key SHA-256, PIN scrypt, batas percobaan PIN per perangkat di database, 404 vs 403, `lock_timeout` |
| Push notification ke HP | ✅ Expo Push API setelah commit (`services/push.py`), judul per bahasa, prioritas tinggi untuk peringatan, receipt dibaca 15 menit kemudian. Diuji dengan server Expo tiruan; belum dicoba ke HP sungguhan |
| WhatsApp | ❌ Hanya kolom `whatsapp_enabled`/`whatsapp_number` di model lansia, tanpa pengiriman |
| Hosting | 🟡 **Berjalan di Vercel** (project `mpc-backend`, `https://mpc-backend-delta.vercel.app`, deteksi otomatis FastAPI, tanpa konfigurasi di repo), dan web `mpc-mobile` sudah memakainya. Cek 7 Des: REST, CORS dan handshake WebSocket jalan, tetapi `/health` menunjukkan `"background": {}` (rules engine dan presence monitor tidak berjalan) dan `/docs` terbuka. **Keputusan 7 Des: host resmi Render** (`render.yaml` + `Backend/Dockerfile`), belum di-deploy. Detail: `docs/DEPLOY_BACKEND.md` dan B4 |
| Roles (24 Nov, PR #4) | ✅ Ubah akses, undangan berkode sekali pakai, batas anggota dan batas undangan, ADMIN hanya memberi PEMANTAU, push `roles` lewat `/ws/app`. Migrasi `0010`–`0011` sudah diterapkan ke database bersama (24 Nov). Uji alur lewat API: 54/54 cek lulus setelah perbaikan review kode. Rincian `docs/ROLES_FEATURE_PLAN.md` |
| Test | ✅ 125 fungsi test di `Backend/tests/` (7 Des, termasuk `test_notification_feed_range.py`); seluruh suite lulus di CI (job Backend, Postgres 16) pada PR #8 |

### 4.2 Server auth (Expo API routes)

| Aspek | Status |
|---|---|
| Endpoint | ✅ 14 operasi: register, login, Google, refresh, logout, lupa/reset/ganti password, setting, push token |
| Keamanan | ✅ bcrypt, rotasi refresh token atomik dengan grace 10 detik, rate limit login/register/forgot/reset di tabel `auth_attempts`, akun OWNER tidak bisa dihapus (`409 CANNOT_REMOVE_OWNER`) |
| Hosting | ✅ Berjalan di Vercel (`https://mpc-mobile.vercel.app`; `/api/auth/*` menjawab, dicek dari luar 7 Des). Lokal tetap di dev server Expo `:8081` |
| Yang diminta tim mobile | ✅ Batas sesi absolut 30 hari di server, refresh token pendek untuk "Ingat saya" mati, refresh token di cookie `HttpOnly` untuk web, pembersihan push token saat sesi berakhir (`BACKEND_HANDOFF.md` item 9, PR #4) |

### 4.3 Aplikasi caregiver (Expo SDK 58)

| Aspek | Status |
|---|---|
| Layar | ✅ Onboarding, masuk/buat akun (satu alur, PR #5), lupa dan reset password, callback Google, dashboard 5 tab (beranda, jadwal, notifikasi, perangkat, pengaturan), Profil Lansia (daftar `elderly/index.tsx`, tambah, edit `elderly/[id]/edit.tsx`, anggota, jadwal) |
| Notifikasi (PR #8) | ✅ Kartu dan lembar detail notifikasi, filter per pillbox, filter rentang tanggal dengan kalender bulanan (memakai `created_from`/`created_before`) |
| Pengaturan (PR #8) | ✅ Kartu akun (edit profil, perangkat push, hapus akun dengan mengetik ulang email), preferensi akun, bagian Caregiver dengan daftar anggota, pengaturan pillbox (ganti PIN khusus OWNER), kartu preferensi notifikasi, tautan "Kelola Akun Google" (`EXPO_PUBLIC_GOOGLE_ACCOUNT_URL`) |
| Mode preview UI | ℹ️ `EXPO_PUBLIC_UI_PREVIEW=true` di build development melewati login dengan caregiver tiruan; diabaikan di luar `__DEV__` (`6a2e497`) |
| Realtime | ✅ Satu klien `/ws/app`; polling cadangan melambat menjadi 60 detik saat socket hidup |
| Pairing | ✅ Pindai QR atau ketik kode, buat PIN (pillbox baru) atau gabung dengan PIN (pillbox yang sudah dipakai) |
| Jadwal | ✅ Simpan batch `PUT /devices/{id}/schedules` |
| Halaman jadwal lansia | ✅ `src/app/elderly/[id]/schedule.tsx`: satu pillbox langsung membuka tab Jadwal, beberapa pillbox ditanya pilih yang mana, tanpa pillbox ditawari pairing (PR #4) |
| Anggota keluarga (PR #4) | ✅ Layar Anggota (`elderly/[id]/members.tsx`): daftar, ubah akses, keluarkan, alih kepemilikan, keluar, undang lewat kode (bagikan), batalkan undangan. Gabung lewat kode dari Pengaturan dan layar Hubungkan Pillbox |
| Sisa template | ✅ `explore.tsx` dan komponen template Expo sudah dihapus (A.3) |
| Offline | ✅ Daftar pillbox terakhir disimpan per akun dan dipakai saat server tak terjangkau (A.5) |
| Mode mock | ℹ️ Tanpa `EXPO_PUBLIC_PILLBOX_API_URL`, dashboard memakai data tiruan. Web di Vercel sudah tidak: variabel itu berisi URL Backend Vercel (terlihat di bundle web, 7 Des) |
| iOS | 🟡 `iosUrlScheme` di `app.json` masih placeholder |
| Test | Belum ada test runner. `tsc --noEmit` dan lint (0 error) berjalan di CI; lulus pada PR #8 (7 Des). Layar baru PR #8 belum dicoba lewat aplikasi oleh dokumen ini |

### 4.4 SmartDevice (emulator)

| Aspek | Status |
|---|---|
| Fungsi | ✅ Digital twin 8 slot, RTC simulasi (1x/10x/60x), offline-first dengan outbox SQLite, refill mode, multi-profil (`--profile pb2`), QR pairing |
| Komunikasi | ✅ REST (heartbeat, telemetry, config) dan klien WebSocket dengan backoff ber-jitter dan penanganan kode close `4401`/`4000`/`1011` |
| Bug lama dari Okt | ✅ Semua tertutup: `ALARM_STARTED`/`ALARM_STOPPED` sudah ada di `CHECK` SQLite, koneksi SQLite memakai lock, status pintu dikirim `OPEN`/`CLOSED` sesuai keadaan, perintah dengan `command_id` yang sama tidak dijalankan dua kali |
| Waktu ber-zona | ✅ `applied_at` config-ack, `occurred_at` telemetri, dan `sent_at`/`rtc_time` heartbeat dikirim dengan offset zona waktu perangkat (`aware_device_time` di `core/sync.py`, A.9) |
| Tampilan (3 Des) | ✅ Didesain ulang seperti perangkat sungguhan: cangkang putih, LED per kompartemen, layar OLED (jam DSEG7, Wi-Fi, baterai), animasi pop-up dan tutup, efek suara, tekstur. Hanya lapisan tampilan (`gui/`); scheduler, sinkron, outbox, dan WebSocket tidak berubah. Sumber aset di `assets/CREDITS.md` |
| Test | ✅ **140 lulus** (`QT_QPA_PLATFORM=offscreen`, dijalankan lokal 7 Des), termasuk test render tampilan baru; juga berjalan di CI |

### 4.5 Database (Supabase Postgres)

- ✅ **20 tabel**: 14 dari migrasi SQL backend (`0001`–`0012`, termasuk `device_mutes` dari `0012`) dan 6 dari Prisma (termasuk `auth_attempts`; migrasi terakhir `20261124000000_push_token_session`). Kepemilikan per tabel: `docs/ai/architecture.md`.
- ✅ RLS aktif di semua tabel tanpa policy, sehingga hanya server yang bisa membaca.
- ✅ Indeks redundan `notifications_event_key_idx` (audit L6) sudah dihapus oleh migrasi `0008` (`DROP INDEX IF EXISTS`). Catatan "masih terbuka" di audit 3 Nov dan 24 Nov (O7) sudah tidak berlaku.
- ✅ `0010` (scope `CAREGIVER_INVITE`) dan `0011` (kolom `code_hash`, `expires_at` di `invitations`) diterapkan ke database bersama pada 24 Nov 2026; database bersama kini di `0012` + Prisma `20261124000000` (to-do C.5).
- Migrasi berikutnya bernomor `0013`. PR #8 tidak menambah migrasi.

### 4.6 Dokumentasi dan tooling

- ✅ Panduan agent bersama: `CLAUDE.md` per folder, `.claude/` (rules, 3 agent reviewer, 5 command), `.agents/` (Antigravity), `docs/ai/`.
- 🟡 API list (spreadsheet): `created_from`/`created_before` dan `422 VALIDATION_ERROR` di `GET /notifications` sudah dicatat (7 Des). Belum dicatat: parameter `device_id` di `GET`/`DELETE /notifications`, pagination `GET /devices` dan `GET /elderly/{id}/caregivers` (sudah ada di kode), dan `DELETE /devices/{id}/alarm` (sheet *PerangkatPillbox* baru memuat `POST .../alarm`; dicek 7 Des).
- ✅ Koleksi Postman: 81 request, cocok dengan 65 operasi backend dan 14 operasi auth, termasuk `DELETE /devices/{id}/alarm` (A.2) dan, sejak 7 Des, `created_from`/`created_before` di *List notifications* (`docs/postman/README.md`).
- ✅ CI GitHub Actions (`.github/workflows/ci.yml`): test Backend, image Docker Backend, test emulator, typecheck dan lint Mobile.

---

## 5. Phase project

| Phase | Isi | Status |
|---|---|---|
| **0. Fondasi** | Monorepo, kontrak API dan ERD, emulator dasar | ✅ Selesai (Sep) |
| **1. Backend inti dan protokol perangkat** | Model dan migrasi, protokol REST perangkat, rules engine, adherence, role | ✅ Selesai (awal Okt) |
| **2. Integrasi dan realtime** | App terhubung ke backend nyata, WebSocket `/ws/device` dan `/ws/app`, sinkron emulator berbasis event | ✅ Selesai (17 Okt) |
| **3. UTS** | Presentasi tengah semester, Postman, slide | ✅ Selesai (Okt) |
| **4. Hardening dan audit** | Audit reliabilitas, perbaikan C1–M16, rate limit, penghitung di database, perbaikan emulator | ✅ Hampir selesai. Sisa: H9 (keputusan hosting), M8 (retensi notifikasi). L6 sudah tertutup oleh migrasi `0008` |
| **5. Auth dan Grand Bonus (Modul 8)** | Login Google web, laporan auth, video demo | 🟡 Kode selesai (6 Nov). Laporan dan video: status pengumpulan tidak tercatat di repo |
| **6. Deployment** | Web dan auth di Vercel, build mobile EAS, hosting backend | 🟡 Berjalan: web dan auth di Vercel (`mpc-mobile`), Backend di Vercel (`mpc-backend`), profil EAS siap. Backend di Vercel belum memenuhi syarat satu proses yang terus hidup (B4) |
| **7. Fitur lanjutan** | Push notification ke HP, halaman jadwal lansia, item handoff 5–9 (24 Nov); WhatsApp belum | 🟡 Sebagian besar selesai |

---

## 6. Bug dan risiko terbuka

| # | Masalah | Dampak | Bukti | Perbaikan |
|---|---|---|---|---|
| ✅ B1 | `PUT /devices/{id}/schedules/{schedule_id}` gagal 500 (jam disimpan sebagai string) | — | — | **Diperbaiki 24 Nov**: cherry-pick `a3bac7f` + test `test_single_schedule_update_*`; diuji end-to-end |
| ✅ B2 | Error umum (500, 503, 409 race) tanpa header CORS | — | — | **Diperbaiki 24 Nov**: `UnhandledErrorMiddleware` di dalam CORS (`app/core/errors.py`) + test; diuji pada app nyata |
| ✅ B3 | Push notification ke HP belum ada | — | — | **Diperbaiki 24 Nov**: `services/push.py` + `tests/test_push.py`; diuji dengan server Expo tiruan |
| 🟡 B4 | Backend di-hosting sebagai Vercel Function, bukan satu proses yang terus hidup | Tanpa loop latar, MISSED hanya datang dari pillbox (`ALARM_TIMEOUT`): pillbox yang mati atau offline tidak menghasilkan `DOSE_MISSED`, dan tidak ada notifikasi pillbox offline; perintah alarm dan push `/ws/app` hanya sampai ke socket di instance yang sama; WebSocket ditutup tiap durasi maksimum fungsi (Hobby 300 dtk) | — | Deploy ke Render (diputuskan 7 Des; `render.yaml`, `docs/DEPLOY_BACKEND.md`) lalu arahkan `EXPO_PUBLIC_PILLBOX_API_URL` ke sana |
| ⚠️ B5 | Skalabilitas satu proses | p95 di atas 500 ms setelah sekitar 100 perangkat; satu worker mendekati 100% CPU di sekitar 2.500 socket app (hasil uji beban audit) | `docs/audits/backend-iot-audit-2026-11-03.md` §9 | Butuh keputusan hosting; lebih dari satu worker berarti memindahkan state socket ke luar proses |
| ✅ B6 | `Mobile/src/app/explore.tsx` sisa template Expo | — | — | **Dihapus 3 Des** beserta komponen template yang hanya dipakai olehnya (A.3) |
| ✅ B7 | Koleksi Postman belum punya `DELETE /devices/{id}/alarm` | — | — | **Ditambahkan 3 Des** (*Devices › Stop alarm*, A.2) |

---

## 7. To-Do

Disusun ulang 3 Des 2026 menurut apa yang bisa dikerjakan lebih dulu. Kelompok A hanya butuh repo ini. Kelompok B butuh alat lokal. Kelompok C butuh akun, akses, atau keputusan tim.

### A. Bisa dikerjakan sekarang (urutan disarankan)

1. - [x] **Gabungkan PR #4 lalu PR #5** (3 Des 2026, merge commit `df607e5` dan `039f752`). Sebelum merge, gabungan keduanya diuji lokal: `tsc --noEmit` lulus, lint hanya 2 error lama, route `members` dan tap push di `_layout.tsx` utuh, "Ingat saya" tetap diteruskan ke login dan callback Google, onboarding dan login baru tampil di web tanpa error console. `main` sama persis dengan tree yang diuji. Belum dicoba: layar yang butuh login, test backend.
2. - [x] **Koleksi Postman (B7)** (3 Des): 81 request, cocok 65/65 dengan `app.openapi()` Backend ditambah 14 operasi auth. Ditambah: stop alarm, 6 request peran dan undangan berkode, mute/unmute, factory reset, `remember` di login dan Google. Undangan email dan variabel `invitee_email` dihapus. Panduan di `docs/postman/README.md` diperbarui.
3. - [x] **Hapus `explore.tsx`** (3 Des) beserta rantai template Expo yang hanya dipakai olehnya (`external-link`, `themed-text`, `themed-view`, `web-badge`, `ui/collapsible`, `constants/theme.ts`, `use-theme`, `use-color-scheme*`) dan route-nya di `_layout.tsx`.
4. - [x] **Peringatan "Hydration failed" di web:** sudah tertutup oleh PR #5 (`useHydrated` di `Icon`, `src/components/pillbox/ui.tsx`). Dicek di browser pada lebar desktop dan HP: tanpa peringatan.
5. - [x] **Aplikasi tetap bisa dipakai saat pillbox atau server mati** (3 Des). Pillbox yang offline memang tidak mengunci apa pun; yang mengunci adalah server tak terjangkau saat aplikasi dibuka. Sekarang daftar pillbox terakhir disimpan per akun (`lib/devices.ts`) dan dipakai saat server tak terjangkau (`stale` di `devices-context`); galat status dan jadwal dipisah sehingga satu kegagalan tidak menutup tab lain; dasbor memuat ulang sendiri setelah server kembali; layar galat punya tombol keluar akun.
6. - [x] **Header keamanan di `Mobile/vercel.json`** (3 Des): HSTS, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` (hanya kamera), CSP `frame-ancestors`/`base-uri`/`object-src`/`form-action`. `script-src` dan `connect-src` menunggu URL Backend ter-hosting (alasannya di `Mobile/README.md`). Belum dicoba di deployment Vercel.
7. - [x] **CI GitHub Actions (O3)** (3 Des): `.github/workflows/ci.yml`, tiga job: Backend (`uv run pytest` dengan service `postgres:16`), SmartDevice (`pytest` offscreen), Mobile (`prisma generate`, `tsc`, lint). Error lint terakhir (`src/server/env.ts`, akses `process.env` dinamis) diperbaiki agar job Mobile bisa lulus. Berjalan di PR #6; semua job hijau setelah perbaikan CI (tag `setup-uv` yang pasti, `expo-env.d.ts` ditulis sebelum `tsc`, pustaka VA-API untuk QtMultimedia). Job keempat, image Docker Backend, ditambahkan di B.2.
8. - [x] **Pengerasan kecil Backend dan server auth** (3 Des): `JWT_ACCESS_SECRET` minimal 32 karakter (S6); `/docs`, `/redoc`, `/openapi.json` mati bila `ENVIRONMENT=production`, bisa diubah dengan `API_DOCS_ENABLED` (S7); `PROVISIONING_TOKEN` minimal 43 karakter, token yang lebih pendek mematikan provisioning tanpa menghentikan server (S5); minimum secret perangkat 43 dan nilai lebih rendah dinaikkan (S10); IP klien hanya dari header tepercaya `CLIENT_IP_HEADER`, default `x-vercel-forwarded-for` di Vercel (S4). Test baru: `Backend/tests/test_secret_settings.py`. **Perhatian tim:** `.env` lama dengan `PROVISIONING_TOKEN` pendek perlu token baru (`secrets.token_urlsafe(32)`) agar emulator bisa mendaftar.
9. - [x] **SmartDevice `applied_at`** (3 Des): config-ack mengirim waktu RTC dengan offset zona waktu perangkat (`aware_device_time` di `core/sync.py`); `DEVICE_CONTRACT.md` §6 baris 3 diperbarui. Disusul `occurred_at` telemetri dan `sent_at`/`rtc_time` heartbeat (branch `chore/status-followups`); di SQLite lokal waktu tetap naif.
10. - [x] **WhatsApp belum ada** (3 Des): onboarding tidak lagi menjanjikan WhatsApp (langkah ketiga sekarang "Notifikasi ke caregiver"). Isian nomor di Buat Akun **tetap ada** karena `phone_number` wajib di kontrak register (API list); labelnya kini "Nomor HP". `whatsapp_number` di preferensi notifikasi tidak punya isian di aplikasi.
11. - [x] **Rapikan dokumen** (3 Des): status `docs/ROLES_FEATURE_PLAN.md`, catatan pembaruan di audit 24 Nov (§10), catatan lint di `Mobile/CLAUDE.md`, variabel baru di `.env.example` kedua server, `Backend/README.md`, dan `docs/DEPLOY_BACKEND.md`.

### B. Butuh alat lokal

1. - [x] **Test backend:** seluruh suite lulus di CI (job Backend, Postgres 16) pada PR #6, 3 Des 2026. Belum pernah dijalankan di mesin lokal; tidak perlu lagi selama CI berjalan.
2. - [x] **Bangun image Docker backend:** job CI `Backend (Docker image)` membangun `Backend/Dockerfile` dan mengimpor `app.main` di dalam image pada setiap push dan PR.
3. - [ ] **Coba push di HP sungguhan** dengan development build EAS (bukan Expo Go). Tap push harus membuka tab Notifikasi pillbox yang bersangkutan.

### C. Butuh akun, akses, atau keputusan tim


1. - [ ] **Deploy Backend ke Render** (diputuskan 7 Des; `docs/DEPLOY_BACKEND.md`), lalu ganti `EXPO_PUBLIC_PILLBOX_API_URL` di Vercel dan EAS serta `PILLCARE_BACKEND_URL` di emulator. Sampai saat itu Backend di Vercel (`mpc-backend`) tanpa loop latar; set `ENVIRONMENT=production` di sana (menutup `/docs`). **Terhambat (7 Des):** Render meminta verifikasi kartu dan belum ada anggota tim yang punya. Coba lagi lewat Blueprint di workspace pribadi (Hobby, tanpa undang anggota); kartu debit diterima. Cadangan tanpa kartu: Railway Free (`docs/DEPLOY_BACKEND.md`). Menyelesaikan B4.
2. - [ ] **ERD:** tempel DBML di `docs/ROLES_FEATURE_PLAN.md` ("Perubahan ERD") ke dbdiagram.io (akun pemilik diagram).
3. - [ ] **API list (spreadsheet):** tambahkan `device_id` di `GET`/`DELETE /notifications`, pagination `GET /devices` dan daftar caregiver, `DELETE /devices/{id}/alarm`. Perbaiki baris Google login (`google_id_token` → `supabase_access_token`) dan respons register (memuat token). Dicek 7 Des: semua masih belum ada di spreadsheet; yang sudah ditambahkan 7 Des hanya `created_from`/`created_before` (sheet *Notifikasi*).
4. - [ ] **Laporan Grand Bonus:** isi `[ISI LINK YOUTUBE DI SINI]` di `docs/notes/AUTH_GRAND_BONUS_REPORT.md` dan `AUTH_REPORT_FINAL.md` (lokal), lalu kumpulkan.
5. - [ ] **Kabari tim:** database bersama sudah di `0012` + Prisma `20261124000000`, API list memuat endpoint baru, undangan email dihapus, PR #4, #5, #6 dan #8 sudah di-merge ke `main` (tarik `main` sebelum mulai kerja baru). `.env` Mobile punya variabel baru `EXPO_PUBLIC_GOOGLE_ACCOUNT_URL` dan `EXPO_PUBLIC_UI_PREVIEW` (lihat `.env.example`).
6. - [ ] **Hapus branch lama di GitHub** setelah tim setuju. Delapan branch berumur lebih dari dua minggu sudah dihapus 3 Des (bagian 2). Sisa yang sudah di-merge semua (bagian 2): `feat/roles-invitations`, `feat/mobile-ui-onboarding-auth`, `chore/status-a-items`, `chore/status-followups`, `feat/ui-beranda-pillbox`, dan `hezki` (masih dipakai pemiliknya, tanya dulu).
7. - [ ] **Verifikasi email saat registrasi (S3):** butuh perubahan kontrak di API list lebih dulu.
8. - [ ] **Privasi UU PDP (P1, O5):** pemberitahuan dan persetujuan, kebijakan retensi notifikasi dan telemetri, hapus permanen setelah masa tenggang. Butuh keputusan tim.
9. - [ ] **WhatsApp:** pilih penyedia dan putuskan apakah masuk lingkup.
10. - [ ] **`iosUrlScheme`** di `Mobile/app.json` (masih `REPLACE_WITH_REVERSED_IOS_CLIENT_ID`) bila build iOS dibutuhkan. Butuh client ID iOS di Google Cloud.
11. - [ ] **Skala lebih dari satu proses (B5):** hanya bila targetnya melewati demo.
12. - [ ] **Batas percobaan token provisioning (sisa S5):** API list (sheet *PerangkatPillbox*) belum memuat `429 TOO_MANY_ATTEMPTS` untuk `/admin/devices`, `/rotate-secret` dan `/reset`, dan butuh scope baru di `attempt_counters` (migrasi). Perbarui API list dulu bila disetujui. Penolakan token sudah dicatat di log (`provisioning_token_rejected`, IP pemanggil, tanpa token).

### Selesai 3–7 Des (PR #6, #7, #8)

- [x] Semua isi kelompok A (A.1–A.11) dan B.1–B.2 di atas.
- [x] Redesain tampilan emulator (`e6d5c1c`), dengan test render dan `assets/CREDITS.md`.
- [x] Layar Notifikasi, Pengaturan, dan Profil Lansia baru dari Yehezkiel (`3b3a022`), dengan filter rentang tanggal di backend dan test-nya (`test_notification_feed_range.py`).
- [x] Mode preview UI khusus development (`6a2e497`).
- [x] `created_from`/`created_before` dicatat di koleksi Postman (`86ed431`) dan API list (sheet *Notifikasi*).
- [x] Semua branch digabung ke `main` (PR #8, merge `5102c91`, 7 Des); PR #6 merged, PR #7 ditutup.

### Selesai 24 Nov (PR #4)

- [x] Push notification lewat Expo Push API (B3).
- [x] Halaman jadwal untuk profil lansia (`Mobile/src/app/elderly/[id]/schedule.tsx`).
- [x] Item `Mobile/BACKEND_HANDOFF.md` 5, 6 (mute per pillbox), 7 (factory reset), 9 (sesi absolut, "Ingat saya" pendek, cookie `HttpOnly` di web, pembersihan push token).
- [x] Header CORS pada respons error umum (B2).
- [x] Endpoint undangan email lama dihapus (`POST /elderly/{id}/caregivers`).
- [x] Konfigurasi hosting Backend (Render/Railway).
- [x] Push branch `feat/roles-invitations` dan buka PR #4.
- [x] API list diperbarui untuk pekerjaan 24 Nov: Roles (sheet *Profil_Lansia*, *Realtime*), `PUT`/`DELETE /devices/{id}/membership`, `is_muted`, `?purge_my_notifications`, `POST /admin/devices/{code}/reset` (*PerangkatPillbox*), `remember` dan cookie di login/Google/refresh/logout (*Auth&Account*); baris undangan email ditandai DIHAPUS.
- [x] Indeks redundan `notifications_event_key_idx` (L6): sudah dihapus di migrasi `0008`.

### Selesai sejak laporan 17 Okt

- [x] WebSocket emulator, perintah alarm per slot (`ALARM_STARTED` di `CHECK`), lock SQLite, status pintu nyata.
- [x] Register email ganda tidak lagi 500 (`41052cd`).
- [x] Default `notify_on_taken` TRUE (migrasi `0009`).
- [x] Rate limit auth, penghitung PIN per perangkat di database, rotasi token atomik.
- [x] `/ws/app` ditutup saat token kedaluwarsa dan berhenti mengirim ke caregiver yang dikeluarkan.
- [x] `/pairing/scan` tidak membocorkan nama lansia ke orang asing dan dibatasi per user.
- [x] Pagination `GET /devices` dan daftar caregiver (kode).
- [x] Login Google di web, deployment Vercel, konfigurasi EAS.
- [x] Penghapusan akun OWNER ditolak `409 CANNOT_REMOVE_OWNER`.

---

## 8. Verifikasi yang dilakukan

| Yang dicek | Cara | Hasil |
|---|---|---|
| Isi branch dan commit | `git fetch`, `git log`, diff antar branch | Lihat bagian 2–3 |
| Bug B1 | Menjalankan `ScheduleUpdateIn(...).model_dump(exclude_unset=True)` dengan venv backend | Jam keluar sebagai `str`: bug masih ada |
| Bug emulator lama | Membaca `schema.sql`, `db/database.py`, `core/sync.py` | Tertutup |
| Test emulator | `QT_QPA_PLATFORM=offscreen pytest` dengan `SmartDevice/.venv` | **140 lulus** (7 Des, di `main` `5102c91`; 3 Des sebelum redesain tampilan: 121). Catatan 24 Nov: dengan `Backend/.venv` sebagian test gagal karena `segno` tidak terpasang di venv itu, bukan karena kode |
| Endpoint vs Postman | Mencocokkan `app.openapi()` dengan koleksi (3 Des) | 65 dari 65 operasi backend dan 14 dari 14 operasi auth ada di koleksi, tanpa request yatim. PR #8 tidak menambah route, hanya parameter |
| Jumlah tabel | Migrasi SQL dan model Prisma (7 Des) | 14 + 6 = 20 |
| Test backend | Tidak dijalankan lokal | Lulus di CI (bagian A.7, B.1, dan baris PR #8 di bawah) |
| Branch lain (3 Des) | `git fetch --all --prune`, `git rev-list` dan `git diff` tiap branch terhadap `b03ca47` | Hanya `feat/mobile-ui-onboarding-auth` (PR #5) yang berisi pekerjaan baru; `hezki` identik dengan `b03ca47` |
| Gabungan PR #4 + PR #5 (3 Des) | `git merge-tree --write-tree` | Tanpa konflik; typecheck dan lint hasil gabungan belum dijalankan |
| Indeks L6 (3 Des) | Membaca `Backend/migrations/0008_device_events_log_index.sql` | Sudah di-drop |
| Bagian A.2–A.11 (3 Des) | `tsc --noEmit` dan `expo lint src lib components context` di `Mobile/`; `pytest` offscreen dengan `SmartDevice/.venv`; `compileall` dan `tests/test_secret_settings.py` tanpa database (`--noconftest`) dengan `Backend/.venv`; `app.openapi()`; `/docs` di `ENVIRONMENT=production` dan `development`; onboarding dan Buat Akun di browser | Typecheck lulus, lint **0 error**; emulator **120 lulus**; 9 test pengaturan secret lulus (1 test API butuh Postgres, belum dijalankan); 65 operasi; docs 404 di production, 200 di development; teks baru tampil tanpa error konsol |
| CI GitHub Actions (3 Des) | PR #6 | Semua job hijau: Backend pytest, SmartDevice pytest, Mobile typecheck dan lint. Job image Docker (B.2) ada di branch `chore/status-followups`, belum berjalan di GitHub |
| Perapian dokumen dan branch (3 Des) | Membandingkan isi tiap dokumen `.md` dengan kode, `git branch --merged`, `git rev-list` tiap branch remote terhadap `main` | Hasil di bagian 2 dan 9 |
| Branch dan PR #6–#8 (7 Des) | `git fetch --all --prune`, `git rev-list` ahead/behind tiap branch, `git merge-tree --write-tree` tiap branch ke `main` | Semua tanpa konflik, `main` tidak bergerak sejak `039f752`. Setelah merge PR #8, semua branch remote adalah leluhur `main` |
| CI pada PR #8 (7 Des) | GitHub Actions dan Vercel | 7/7 cek hijau: Backend pytest, image Docker, Mobile typecheck dan lint, SmartDevice pytest, 3 cek Vercel (dua kali: sebelum dan sesudah commit Postman) |
| API list (7 Des) | Membaca sheet *Notifikasi*, *PerangkatPillbox*, *Auth&Account* | `created_from`/`created_before` ditambahkan; item C.3 lainnya masih belum ada |
| Dokumen `.md` (7 Des) | Semua `.md` yang di-track dan yang di-ignore (`docs/notes/`) dicocokkan dengan kode `main` `5102c91`; setiap path file yang dikutip dicek keberadaannya | Diperbarui: dokumen ini, `docs/ai/architecture.md`, `.claude/rules/database-ownership.md`, `docs/DEPLOY_BACKEND.md`, `docs/HANDOVER_SYSTEM_ARCHITECTURE.md`, `docs/ROLES_FEATURE_PLAN.md`, `Mobile/CLAUDE.md`, `Mobile/README.md`, serta (lokal) `docs/notes/README.md` dan `docs/notes/DEPLOYMENT_NOTES.md` |
| Deployment live (7 Des) | curl ke `mpc-backend-delta.vercel.app` (`/health`, `/health/db`, `/docs`, preflight CORS, handshake `/ws/app` dan `/ws/device/...`) dan ke `mpc-mobile.vercel.app`; mencari URL Backend di bundle web | Backend dan web hidup; web memakai Backend Vercel; WebSocket menjawab `101`; `background` kosong; `/docs` terbuka; *cold start* pertama 8,7 dtk |
| Aplikasi, Vercel, EAS | Tidak dijalankan | — |

---

## 9. Peta dokumen

| Dokumen | Isi | Status |
|---|---|---|
| `docs/PROJECT_STATUS.md` | Status, phase, to-do (dokumen ini) | Terkini |
| `CLAUDE.md`, `*/CLAUDE.md`, `docs/ai/*`, `.claude/rules/*` | Aturan kerja, domain, arsitektur, kepemilikan tabel | Terkini (7 Des: tabel `device_mutes` di kepemilikan tabel, layout dan mode preview di `Mobile/CLAUDE.md`) |
| `docs/DEVICE_CONTRACT.md` | Kontrak pesan perangkat dan backend | Terkini (3 Des: waktu perangkat ber-offset) |
| `docs/WEBSOCKET_DEEP_DIVE.md` | Penjelasan WebSocket langkah demi langkah dengan nomor baris | Terkini; nomor baris dicek ulang 3 Des. PR #8 tidak mengubah file yang dirujuk |
| `docs/ROLES_FEATURE_PLAN.md` | Rancangan fitur Roles: anggota keluarga, ubah akses, undangan berkode, UI layar Anggota | Diimplementasi 24 Nov, di-merge lewat PR #4; test backend lulus di CI. 7 Des: catatan nama file rencana vs implementasi (dialog, bukan sheet) |
| `docs/DEPLOY_BACKEND.md` | Kondisi Backend di Vercel, lalu langkah hosting di Render atau Railway | Terkini (7 Des: hasil cek `mpc-backend` dan risikonya; image Docker dibangun di CI). Render belum di-deploy |
| `SmartDevice/smart_pillbox/assets/CREDITS.md` | Sumber dan lisensi aset emulator (font, tekstur, suara) | Terkini (3 Des) |
| `docs/audits/system-audit-2026-11-24.md` | Audit sistem menyeluruh (keamanan, role, IoT, mobile, privasi, operasional) dengan prioritas perbaikan | Terkini (24 Nov) |
| `docs/audits/backend-iot-audit-2026-11-03.md` | Audit reliabilitas dan status perbaikannya (§9) | Rekaman per 3–4 Nov |
| `docs/postman/README.md` | Cara memakai koleksi Postman | Terkini (7 Des: filter rentang tanggal notifikasi) |
| `Backend/README.md`, `SmartDevice/README.md`, `Mobile/README.md` | Cara menjalankan tiap bagian | Terkini (7 Des: mode preview UI di `Mobile/README.md`; parameter notifikasi di `Backend/README.md`) |
| `Mobile/BACKEND_HANDOFF.md` | Permintaan backend dari tim mobile | Terkini: item 1–9 selesai (5–9 di PR #4) |
| `docs/PERFORMANCE_FINDINGS_EMULATOR.md` | Audit delay emulator 17 Okt | Historis; status D1–D7 ditambahkan di atas |
| `docs/HANDOVER_SYSTEM_ARCHITECTURE.md` | Serah-terima awal (30 Sep) | Historis; dipertahankan karena dirujuk migrasi `0001` |
| `docs/SMART_DEVICE_SPEC_AND_FEATURES.md` | Spesifikasi awal emulator (30 Sep) | Historis |
| `AUTH_REPORT_NOTES.md` (root) | Catatan bahan laporan auth (berbasis `d777e44`) | **Dikeluarkan dari git** (24 Nov); salinan lokal di `docs/notes/` |
| `docs/notes/` | Catatan tugas mata kuliah (laporan auth, panduan demo, panduan UTS, catatan deployment M13, diagram, slide) | Lokal saja, dikecualikan lewat `.git/info/exclude`. Status tiap file di `docs/notes/README.md` |
| `Mobile/.claude/`, `.agents/`, `.cursor/`, `.devin/` | Skill Prisma yang disinkronkan `pnpm install` | Dibiarkan (sesuai `docs/ai/README.md`) |
