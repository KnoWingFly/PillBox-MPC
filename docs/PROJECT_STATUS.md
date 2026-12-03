# PillCare: Status Project, Phase, dan To-Do

**Per 24 Nov 2026, diperbarui 3 Des 2026.** Dasar analisis awal: `origin/main` di commit **`f5a85cd`** (17 Nov 2026), ditambah semua branch remote. Pembaruan 3 Des: `git fetch --all`, cek semua branch remote terhadap `feat/roles-invitations` (`b03ca47`), uji merge PR #5 dengan `git merge-tree`, dan to-do (bagian 7) disusun ulang menurut apa yang bisa dikerjakan lebih dulu. Dokumen ini menggantikan laporan verifikasi lama 17 Okt.

**Metode.** Membaca riwayat git, diff, dan kode di `main`. Test emulator dijalankan lokal (hasil di bagian 8). Test backend berjalan di CI GitHub Actions (Postgres 16), tidak di mesin lokal. Aplikasi, deployment Vercel, dan build EAS tidak dijalankan.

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
6. **Pembaruan 3 Des (PR #6 dan branch `chore/status-followups`):** to-do A.2–A.11 dan B.1–B.2 selesai, termasuk CI GitHub Actions. Seluruh test backend kini lulus di CI.
7. **Yang belum:** backend belum di-hosting dan push belum dicoba di HP sungguhan. Rincian di bagian 7.

---

## 2. Posisi branch dan git

Per 3 Des 2026 (setelah `git fetch --all --prune`):

| Branch | Commit teratas | Status |
|---|---|---|
| `main` (remote) | `039f752` (3 Des) | Memuat semua pekerjaan: PR #4 (merge `df607e5`) dan PR #5 (merge `039f752`) |
| `feat/roles-invitations` | `b03ca47` (24 Nov) | **PR #4, MERGED** 3 Des. Aman dihapus |
| `feat/mobile-ui-onboarding-auth` | `dbe3f22` (3 Des) | **PR #5, MERGED** 3 Des: redesign onboarding (`ee733fc`), alur Masuk/Buat akun digabung (`3362ef2`), `.gitignore` skill pribadi (`dbe3f22`). Hanya Mobile. Aman dihapus |
| `hezki` | `d865cbc` (30 Nov) | Commit merge dari `feat/roles-invitations`. Isinya **identik** dengan `b03ca47` (diff kosong); satu-satunya commit sendiri (`a3bac7f`) sudah masuk lewat cherry-pick `c0abc74`. Aman dihapus |
| `chore/status-a-items` | `42b65a9` (3 Des) | **PR #6, OPEN**: to-do A.2–A.11 dan CI. Semua cek CI hijau |
| `chore/status-followups` | dari `chore/status-a-items` | Lokal, belum di-commit: B.1–B.2, log token provisioning ditolak, waktu emulator ber-offset, perapian dokumen |

Pengecekan ulang 3 Des: sepuluh branch remote lama (`backend/connect-pillbox`, `feat/eldery-option`, `feat/mobile-auth`, `feat/mobile-onboarding-auth`, `feat/mobile-ui-onboarding-auth`, `feat/roles-invitations`, `feat/smart-device-redesign`, `fix/backend-iot-audit`, `fix/robustness-hardening`, `frontend/connect-pillbox`) tidak punya commit yang belum ada di `main`. `hezki` hanya berisi commit merge, dengan tree yang sama dengan `feat/roles-invitations`. Branch lokal yang sudah di-merge (`backend/connect-pillbox`, `feat/mobile-ui-onboarding-auth`, `feat/roles-invitations`, `feat/smart-device-redesign`) dihapus dari repo lokal pada 3 Des; delapan branch remote yang sudah ter-merge dan commit terakhirnya lebih dari dua minggu (`backend/connect-pillbox` `d98ca74`, `feat/eldery-option` `d777e44`, `feat/mobile-auth` `7c71260`, `feat/mobile-onboarding-auth` `4d84a0c`, `feat/smart-device-redesign` `e6d1a0e`, `fix/backend-iot-audit` `8154667`, `fix/robustness-hardening` `9df4bd6`, `frontend/connect-pillbox` `53b6e73`) dihapus dari GitHub pada 3 Des. Semua commit-nya ada di `main`; branch bisa dibuat ulang dari SHA itu. Yang lebih baru (`feat/roles-invitations`, `feat/mobile-ui-onboarding-auth`, `hezki`) masih ada (to-do C.6).

**PR #4 + PR #5:** tidak ada konflik. File yang diubah keduanya hanya `Mobile/src/app/_layout.tsx` dan `Mobile/src/constants/strings.ts`. Hasil gabungan diuji sebelum merge (lihat to-do A.1).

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
| Endpoint | ✅ **65 operasi HTTP** (24 Nov: +6 Roles, +2 mute per pillbox, +1 factory reset, −1 undangan email) + 2 WebSocket (`/ws/device/{code}`, `/ws/app`) |
| Protokol perangkat | ✅ Heartbeat, config bernomor versi (`304` bila tidak berubah), config-ack, telemetry idempoten per `event_id`, penolakan per event |
| Perintah ke perangkat | ✅ `trigger_alarm`, `stop_alarm`, `schedule_updated`, `time_sync`, `refill_mode`, `release_slot`, dengan ack ≤ 10 detik |
| Tugas latar | ✅ Rules engine (30 detik) dan presence (5 detik), pool koneksi terpisah, *advisory lock* agar hanya satu instance yang menjalankan |
| Keamanan | ✅ JWT HS256, device key SHA-256, PIN scrypt, batas percobaan PIN per perangkat di database, 404 vs 403, `lock_timeout` |
| Push notification ke HP | ✅ Expo Push API setelah commit (`services/push.py`), judul per bahasa, prioritas tinggi untuk peringatan, receipt dibaca 15 menit kemudian. Diuji dengan server Expo tiruan; belum dicoba ke HP sungguhan |
| WhatsApp | ❌ Hanya kolom `whatsapp_enabled`/`whatsapp_number` di model lansia, tanpa pengiriman |
| Hosting | 🟡 Konfigurasi siap (Render: `render.yaml` + `Backend/Dockerfile`; Railway: Dockerfile), belum di-deploy. Langkah: `docs/DEPLOY_BACKEND.md` |
| Roles (24 Nov, PR #4) | ✅ Ubah akses, undangan berkode sekali pakai, batas anggota dan batas undangan, ADMIN hanya memberi PEMANTAU, push `roles` lewat `/ws/app`. Migrasi `0010`–`0011` sudah diterapkan ke database bersama (24 Nov). Uji alur lewat API: 54/54 cek lulus setelah perbaikan review kode. Rincian `docs/ROLES_FEATURE_PLAN.md` |
| Test | ✅ 123 fungsi test di `Backend/tests/`; seluruh suite lulus di CI (job Backend, Postgres 16) |

### 4.2 Server auth (Expo API routes)

| Aspek | Status |
|---|---|
| Endpoint | ✅ 14 operasi: register, login, Google, refresh, logout, lupa/reset/ganti password, setting, push token |
| Keamanan | ✅ bcrypt, rotasi refresh token atomik dengan grace 10 detik, rate limit login/register/forgot/reset di tabel `auth_attempts`, akun OWNER tidak bisa dihapus (`409 CANNOT_REMOVE_OWNER`) |
| Hosting | ✅ Konfigurasi Vercel ada (tidak diverifikasi berjalan). Lokal tetap di dev server Expo `:8081` |
| Yang diminta tim mobile | ✅ Batas sesi absolut 30 hari di server, refresh token pendek untuk "Ingat saya" mati, refresh token di cookie `HttpOnly` untuk web, pembersihan push token saat sesi berakhir (`BACKEND_HANDOFF.md` item 9, PR #4) |

### 4.3 Aplikasi caregiver (Expo SDK 58)

| Aspek | Status |
|---|---|
| Layar | ✅ Onboarding, masuk, buat akun, lupa dan reset password, callback Google, dashboard 5 tab (beranda, jadwal, notifikasi, perangkat, pengaturan), tambah profil lansia |
| Realtime | ✅ Satu klien `/ws/app`; polling cadangan melambat menjadi 60 detik saat socket hidup |
| Pairing | ✅ Pindai QR atau ketik kode, buat PIN (pillbox baru) atau gabung dengan PIN (pillbox yang sudah dipakai) |
| Jadwal | ✅ Simpan batch `PUT /devices/{id}/schedules` |
| Halaman jadwal lansia | ✅ `src/app/elderly/[id]/schedule.tsx`: satu pillbox langsung membuka tab Jadwal, beberapa pillbox ditanya pilih yang mana, tanpa pillbox ditawari pairing (PR #4) |
| Anggota keluarga (PR #4) | ✅ Layar Anggota (`elderly/[id]/members.tsx`): daftar, ubah akses, keluarkan, alih kepemilikan, keluar, undang lewat kode (bagikan), batalkan undangan. Gabung lewat kode dari Pengaturan dan layar Hubungkan Pillbox |
| Sisa template | ✅ `explore.tsx` dan komponen template Expo sudah dihapus (A.3) |
| Offline | ✅ Daftar pillbox terakhir disimpan per akun dan dipakai saat server tak terjangkau (A.5) |
| Mode mock | ℹ️ Tanpa `EXPO_PUBLIC_PILLBOX_API_URL`, dashboard memakai data tiruan. Ini juga berlaku untuk web di Vercel sampai backend di-hosting |
| iOS | 🟡 `iosUrlScheme` di `app.json` masih placeholder |
| Test | Belum ada test runner. `tsc --noEmit` dan lint (0 error) berjalan di CI |

### 4.4 SmartDevice (emulator)

| Aspek | Status |
|---|---|
| Fungsi | ✅ Digital twin 8 slot, RTC simulasi (1x/10x/60x), offline-first dengan outbox SQLite, refill mode, multi-profil (`--profile pb2`), QR pairing |
| Komunikasi | ✅ REST (heartbeat, telemetry, config) dan klien WebSocket dengan backoff ber-jitter dan penanganan kode close `4401`/`4000`/`1011` |
| Bug lama dari Okt | ✅ Semua tertutup: `ALARM_STARTED`/`ALARM_STOPPED` sudah ada di `CHECK` SQLite, koneksi SQLite memakai lock, status pintu dikirim `OPEN`/`CLOSED` sesuai keadaan, perintah dengan `command_id` yang sama tidak dijalankan dua kali |
| Waktu ber-zona | ✅ `applied_at` config-ack, `occurred_at` telemetri, dan `sent_at`/`rtc_time` heartbeat dikirim dengan offset zona waktu perangkat (`aware_device_time` di `core/sync.py`, A.9) |
| Test | ✅ 121 lulus (`QT_QPA_PLATFORM=offscreen`), juga berjalan di CI |

### 4.5 Database (Supabase Postgres)

- ✅ **19 tabel**: 13 dari migrasi SQL backend (`0001`–`0011` diterapkan) dan 6 dari Prisma (termasuk `auth_attempts`). Kepemilikan per tabel: `docs/ai/architecture.md`.
- ✅ RLS aktif di semua tabel tanpa policy, sehingga hanya server yang bisa membaca.
- ✅ Indeks redundan `notifications_event_key_idx` (audit L6) sudah dihapus oleh migrasi `0008` (`DROP INDEX IF EXISTS`). Catatan "masih terbuka" di audit 3 Nov dan 24 Nov (O7) sudah tidak berlaku.
- ✅ `0010` (scope `CAREGIVER_INVITE`) dan `0011` (kolom `code_hash`, `expires_at` di `invitations`) diterapkan ke database bersama pada 24 Nov 2026.
- Migrasi berikutnya bernomor `0012`.

### 4.6 Dokumentasi dan tooling

- ✅ Panduan agent bersama: `CLAUDE.md` per folder, `.claude/` (rules, 3 agent reviewer, 5 command), `.agents/` (Antigravity), `docs/ai/`.
- 🟡 API list (spreadsheet) belum mencatat: parameter `device_id` di `GET`/`DELETE /notifications`, pagination `GET /devices` dan `GET /elderly/{id}/caregivers` (sudah ada di kode), dan `DELETE /devices/{id}/alarm`.
- ✅ Koleksi Postman: 81 request, cocok dengan 65 operasi backend dan 14 operasi auth, termasuk `DELETE /devices/{id}/alarm` (A.2, `docs/postman/README.md`).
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
| **6. Deployment** | Web dan auth di Vercel, build mobile EAS, hosting backend | 🟡 Berjalan: konfigurasi Vercel dan EAS ada; **hosting backend belum ada**, sehingga web yang di-hosting masih memakai data tiruan |
| **7. Fitur lanjutan** | Push notification ke HP, halaman jadwal lansia, item handoff 5–9 (24 Nov); WhatsApp belum | 🟡 Sebagian besar selesai |

---

## 6. Bug dan risiko terbuka

| # | Masalah | Dampak | Bukti | Perbaikan |
|---|---|---|---|---|
| ✅ B1 | `PUT /devices/{id}/schedules/{schedule_id}` gagal 500 (jam disimpan sebagai string) | — | — | **Diperbaiki 24 Nov**: cherry-pick `a3bac7f` + test `test_single_schedule_update_*`; diuji end-to-end |
| ✅ B2 | Error umum (500, 503, 409 race) tanpa header CORS | — | — | **Diperbaiki 24 Nov**: `UnhandledErrorMiddleware` di dalam CORS (`app/core/errors.py`) + test; diuji pada app nyata |
| ✅ B3 | Push notification ke HP belum ada | — | — | **Diperbaiki 24 Nov**: `services/push.py` + `tests/test_push.py`; diuji dengan server Expo tiruan |
| 🟡 B4 | Backend belum di-hosting | Web di Vercel hanya menampilkan data tiruan | — | Konfigurasi Render/Railway siap (`docs/DEPLOY_BACKEND.md`), tim tinggal membuat akun dan deploy |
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


1. - [ ] **Deploy backend** (Render/Railway, `docs/DEPLOY_BACKEND.md`), lalu isi `EXPO_PUBLIC_PILLBOX_API_URL` di Vercel. Menyelesaikan B4 (web memakai data tiruan) dan M2 (APK tidak bisa ke HTTP).
2. - [ ] **ERD:** tempel DBML di `docs/ROLES_FEATURE_PLAN.md` ("Perubahan ERD") ke dbdiagram.io (akun pemilik diagram).
3. - [ ] **API list (spreadsheet):** tambahkan `device_id` di `GET`/`DELETE /notifications`, pagination `GET /devices` dan daftar caregiver, `DELETE /devices/{id}/alarm`. Perbaiki baris Google login (`google_id_token` → `supabase_access_token`) dan respons register (memuat token).
4. - [ ] **Laporan Grand Bonus:** isi `[ISI LINK YOUTUBE DI SINI]` di `docs/notes/AUTH_GRAND_BONUS_REPORT.md` dan `AUTH_REPORT_FINAL.md` (lokal), lalu kumpulkan.
5. - [ ] **Kabari tim:** database bersama sudah di `0012` + Prisma `20261124000000`, API list memuat endpoint baru, undangan email dihapus, PR #4 dan #5 sudah di-merge ke `main` (tarik `main` sebelum mulai kerja baru).
6. - [ ] **Hapus branch lama di GitHub** setelah tim setuju. Delapan branch berumur lebih dari dua minggu sudah dihapus 3 Des (bagian 2). Sisa: `feat/roles-invitations` dan `feat/mobile-ui-onboarding-auth` (sudah di-merge), `hezki` (isinya identik dengan `feat/roles-invitations`, tanya pemiliknya).
7. - [ ] **Verifikasi email saat registrasi (S3):** butuh perubahan kontrak di API list lebih dulu.
8. - [ ] **Privasi UU PDP (P1, O5):** pemberitahuan dan persetujuan, kebijakan retensi notifikasi dan telemetri, hapus permanen setelah masa tenggang. Butuh keputusan tim.
9. - [ ] **WhatsApp:** pilih penyedia dan putuskan apakah masuk lingkup.
10. - [ ] **`iosUrlScheme`** di `Mobile/app.json` (masih `REPLACE_WITH_REVERSED_IOS_CLIENT_ID`) bila build iOS dibutuhkan. Butuh client ID iOS di Google Cloud.
11. - [ ] **Skala lebih dari satu proses (B5):** hanya bila targetnya melewati demo.
12. - [ ] **Batas percobaan token provisioning (sisa S5):** API list (sheet *PerangkatPillbox*) belum memuat `429 TOO_MANY_ATTEMPTS` untuk `/admin/devices`, `/rotate-secret` dan `/reset`, dan butuh scope baru di `attempt_counters` (migrasi). Perbarui API list dulu bila disetujui. Penolakan token sudah dicatat di log (`provisioning_token_rejected`, IP pemanggil, tanpa token).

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
| Test emulator | `QT_QPA_PLATFORM=offscreen pytest` dengan `SmartDevice/.venv` | **121 lulus** (3 Des, setelah waktu ber-offset). Catatan 24 Nov: dengan `Backend/.venv` sebagian test gagal karena `segno` tidak terpasang di venv itu, bukan karena kode |
| Endpoint vs Postman | Mencocokkan `app.openapi()` dengan koleksi (3 Des) | 65 dari 65 operasi backend dan 14 dari 14 operasi auth ada di koleksi, tanpa request yatim |
| Jumlah tabel | Migrasi SQL dan model Prisma | 13 + 6 = 19 |
| Test backend | Tidak dijalankan | — |
| Branch lain (3 Des) | `git fetch --all --prune`, `git rev-list` dan `git diff` tiap branch terhadap `b03ca47` | Hanya `feat/mobile-ui-onboarding-auth` (PR #5) yang berisi pekerjaan baru; `hezki` identik dengan `b03ca47` |
| Gabungan PR #4 + PR #5 (3 Des) | `git merge-tree --write-tree` | Tanpa konflik; typecheck dan lint hasil gabungan belum dijalankan |
| Indeks L6 (3 Des) | Membaca `Backend/migrations/0008_device_events_log_index.sql` | Sudah di-drop |
| Bagian A.2–A.11 (3 Des) | `tsc --noEmit` dan `expo lint src lib components context` di `Mobile/`; `pytest` offscreen dengan `SmartDevice/.venv`; `compileall` dan `tests/test_secret_settings.py` tanpa database (`--noconftest`) dengan `Backend/.venv`; `app.openapi()`; `/docs` di `ENVIRONMENT=production` dan `development`; onboarding dan Buat Akun di browser | Typecheck lulus, lint **0 error**; emulator **120 lulus**; 9 test pengaturan secret lulus (1 test API butuh Postgres, belum dijalankan); 65 operasi; docs 404 di production, 200 di development; teks baru tampil tanpa error konsol |
| CI GitHub Actions (3 Des) | PR #6 | Semua job hijau: Backend pytest, SmartDevice pytest, Mobile typecheck dan lint. Job image Docker (B.2) ada di branch `chore/status-followups`, belum berjalan di GitHub |
| Perapian dokumen dan branch (3 Des) | Membandingkan isi tiap dokumen `.md` dengan kode, `git branch --merged`, `git rev-list` tiap branch remote terhadap `main` | Hasil di bagian 2 dan 9 |
| Aplikasi, Vercel, EAS | Tidak dijalankan | — |

---

## 9. Peta dokumen

| Dokumen | Isi | Status |
|---|---|---|
| `docs/PROJECT_STATUS.md` | Status, phase, to-do (dokumen ini) | Terkini |
| `CLAUDE.md`, `*/CLAUDE.md`, `docs/ai/*` | Aturan kerja, domain, arsitektur, kepemilikan tabel | Terkini (keputusan hosting auth dan hapus akun OWNER diperbarui 24 Nov) |
| `docs/DEVICE_CONTRACT.md` | Kontrak pesan perangkat dan backend | Terkini (3 Des: waktu perangkat ber-offset) |
| `docs/WEBSOCKET_DEEP_DIVE.md` | Penjelasan WebSocket langkah demi langkah dengan nomor baris | Terkini; nomor baris dicek ulang 3 Des |
| `docs/ROLES_FEATURE_PLAN.md` | Rancangan fitur Roles: anggota keluarga, ubah akses, undangan berkode, UI layar Anggota | Diimplementasi 24 Nov, di-merge lewat PR #4; test backend lulus di CI |
| `docs/audits/system-audit-2026-11-24.md` | Audit sistem menyeluruh (keamanan, role, IoT, mobile, privasi, operasional) dengan prioritas perbaikan | Terkini (24 Nov) |
| `docs/audits/backend-iot-audit-2026-11-03.md` | Audit reliabilitas dan status perbaikannya (§9) | Rekaman per 3–4 Nov |
| `docs/postman/README.md` | Cara memakai koleksi Postman | Terkini (angka diperbarui 24 Nov) |
| `Backend/README.md`, `SmartDevice/README.md`, `Mobile/README.md` | Cara menjalankan tiap bagian | Terkini (`Mobile/README.md` dirapikan 24 Nov) |
| `Mobile/BACKEND_HANDOFF.md` | Permintaan backend dari tim mobile | Terkini: item 1–9 selesai (5–9 di PR #4) |
| `docs/PERFORMANCE_FINDINGS_EMULATOR.md` | Audit delay emulator 17 Okt | Historis; status D1–D7 ditambahkan di atas |
| `docs/HANDOVER_SYSTEM_ARCHITECTURE.md` | Serah-terima awal (30 Sep) | Historis; dipertahankan karena dirujuk migrasi `0001` |
| `docs/SMART_DEVICE_SPEC_AND_FEATURES.md` | Spesifikasi awal emulator (30 Sep) | Historis |
| `AUTH_REPORT_NOTES.md` (root) | Catatan bahan laporan auth (berbasis `d777e44`) | **Dikeluarkan dari git** (24 Nov); salinan lokal di `docs/notes/` |
| `docs/notes/` | Catatan tugas mata kuliah (laporan auth, panduan demo, panduan UTS, diagram) | Lokal saja, dikecualikan lewat `.git/info/exclude` |
| `Mobile/.claude/`, `.agents/`, `.cursor/`, `.devin/` | Skill Prisma yang disinkronkan `pnpm install` | Dibiarkan (sesuai `docs/ai/README.md`) |
