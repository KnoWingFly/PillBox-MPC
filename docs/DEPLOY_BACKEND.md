# Hosting Backend (FastAPI)

**Status (7 Des 2026):** keputusan tim: Backend di-hosting di **Render** (langkah di bawah). Render belum di-deploy: saat membuat web service, bahkan dengan instance Free, Render meminta verifikasi kartu (otorisasi sementara $1, tidak ditagih) dan belum ada anggota tim yang punya (lihat "Kartu" di tabel pilihan). Sementara itu Backend berjalan di **Vercel** (project `mpc-backend`), yang belum memenuhi syarat "satu proses yang terus hidup" (lihat bagian berikut). Dibuat 24 Nov 2026 untuk B4 di `docs/PROJECT_STATUS.md`.

## Syarat yang menentukan pilihan host

| Syarat | Alasan |
|---|---|
| **Satu proses yang terus hidup**, satu instance, satu worker | Socket perangkat (`/ws/device/...`), socket aplikasi (`/ws/app`) dan ack perintah disimpan di memori proses (`Backend/CLAUDE.md`). Fungsi serverless (Vercel Functions, Lambda) bisa menjawab REST dan, di Vercel, WebSocket, tetapi tidak menjamin semua socket ada di satu instance dan tidak menjalankan kode saat tidak ada permintaan |
| WebSocket masuk | Perintah ke pillbox dan push ke aplikasi |
| Tugas latar terus berjalan | Rules engine (dosis terlewat) dan presence (pillbox offline) |
| Koneksi ke Supabase | Pakai **session pooler (port 5432)** atau koneksi langsung: satu server, prepared statement jalan (`Backend/README.md`) |

## Kondisi sekarang: Backend di Vercel (`mpc-backend`)

Project Vercel `mpc-backend` dibuat dari repo yang sama dengan *Root Directory* `Backend` dan tanpa `vercel.json`: Vercel mendeteksi FastAPI di `app/main.py` secara otomatis dan menjalankannya sebagai satu Vercel Function. Web `mpc-mobile` sudah diarahkan ke sana (`EXPO_PUBLIC_PILLBOX_API_URL=https://mpc-backend-delta.vercel.app`, terlihat di bundle web). Cek dari luar pada 7 Des 2026 (curl, tanpa akses ke dashboard Vercel):

| Yang dicek | Hasil | Arti |
|---|---|---|
| `GET /health` | `200`, `{"status":"ok","background":{}}`. Permintaan pertama 8,7 detik (*cold start*), berikutnya di bawah 1 detik | Tidak ada loop latar yang terdaftar di instance yang menjawab |
| `GET /health/db` | `200` | Koneksi ke Supabase jalan |
| Preflight CORS dari `https://mpc-mobile.vercel.app` | Diizinkan | `CORS_ORIGINS` sudah diisi |
| Handshake `/ws/app` dan `/ws/device/{code}` | `101 Switching Protocols`, lalu ditutup karena tanpa token atau kunci | WebSocket di Vercel Functions (Python) berjalan |
| `GET /docs`, `/openapi.json` | `200` | `ENVIRONMENT` belum `production`, jadi dokumentasi API terbuka untuk umum (audit S7) |

Yang tidak berjalan atau tidak terjamin di sana:

- **Rules engine dan presence monitor.** Keduanya dimulai di `lifespan` sebagai tugas asyncio yang berulang tiap 30 dan 5 detik. Vercel menjalankan fungsi selama ada permintaan dan tidak menjanjikan apa pun saat tidak ada permintaan; `/health` di atas menunjukkan loop tidak terdaftar sama sekali (penyebab pastinya, `ENABLE_BACKGROUND_TASKS=false` atau `lifespan` yang tidak memulainya, hanya bisa dilihat di dashboard). Akibatnya keputusan `MISSED` dari sisi server tidak pernah terjadi. Dosis tetap bisa menjadi `MISSED` (dengan notifikasi `DOSE_MISSED`) bila pillbox sendiri mengirim `ALARM_TIMEOUT`, dan dosis `TAKEN` tetap tercatat dari telemetri. Yang hilang adalah jaring pengamannya: pillbox yang mati, kehabisan baterai atau offline tidak menghasilkan peringatan dosis terlewat, dan pillbox yang diam (Wi-Fi emulator dimatikan) tidak terdeteksi offline dan tidak memicu notifikasi `DEVICE_OFFLINE`.
- **Socket di memori.** Satu koneksi WebSocket terikat pada satu instance, dan permintaan baru tidak dijamin sampai ke instance yang sama (dokumentasi WebSockets Vercel). Perintah alarm dari aplikasi (REST) bisa mendarat di instance yang tidak memegang socket pillbox, lalu dijawab `409 DEVICE_COMMAND_CHANNEL_UNAVAILABLE` walaupun pillbox tersambung (`connection_manager` hanya melihat socket di prosesnya sendiri). Push `/ws/app` dari instance lain juga hilang; aplikasi tetap mendapat data lewat polling.
- **Durasi koneksi.** WebSocket ditutup saat fungsi mencapai durasi maksimum (paket Hobby: 300 detik), jadi emulator dan aplikasi tersambung ulang kira-kira tiap 5 menit. Keduanya punya *reconnect* dengan *backoff*, tetapi tiap penutupan juga menandai pillbox offline sebentar.

Keputusan (7 Des): deploy ke Render dengan `render.yaml` di bawah, lalu ganti `EXPO_PUBLIC_PILLBOX_API_URL` (Vercel dan EAS) dan `PILLCARE_BACKEND_URL` (emulator) ke URL Render. Setelah itu project Vercel `mpc-backend` tidak dipakai lagi. Subdomain `pillcare-backend.onrender.com` sudah terpakai oleh sebuah layanan Render (dicek 7 Des, tidak merespons), jadi pakai URL yang diberikan dashboard Render. Menjalankan rules engine lewat Vercel Cron tidak cukup: di paket Hobby cron paling sering sekali sehari. Menyimpan socket dan antrean perintah di luar proses (misalnya Redis) berarti merancang ulang Backend. Selama masih di Vercel, set `ENVIRONMENT=production` di project `mpc-backend` agar `/docs` tertutup.

## Pilihan yang disiapkan

| | Render (disarankan untuk demo) | Railway |
|---|---|---|
| File di repo | `render.yaml` (root) + `Backend/Dockerfile` | `Backend/Dockerfile` saja |
| Paket gratis | Ada. **Tidur setelah 15 menit tanpa trafik masuk**, bangun sekitar 1 menit. Heartbeat pillbox yang menyala (tiap 15 detik) membuatnya tetap bangun | Ada (dicek 7 Des 2026): paket Free, kredit pemakaian $5 per bulan. Tidur setelah 5–10 menit tanpa trafik **keluar**; loop latar yang terus memanggil database kemungkinan membuatnya tetap bangun dan terus memakai kredit. Akun perlu diverifikasi lewat GitHub agar akses jaringan keluar (Supabase, Expo Push) tidak dibatasi |
| Kartu | Dokumen resmi tidak mewajibkan kartu untuk instance Free, tetapi akun tim tetap diminta verifikasi kartu saat membuat web service Free (dicek 7 Des; otorisasi sementara $1, tidak ditagih). Kartu **debit** diterima. Pasti meminta pembayaran: Blueprint tanpa `plan` (default `0.5c-512mb`, berbayar), membuat workspace baru, atau mengundang anggota (Hobby hanya 1 anggota) | Tidak perlu |
| Migrasi otomatis sebelum deploy | Hanya paket berbayar (`preDeployCommand`) | Ada (*pre-deploy command* di dashboard) |
| Region dekat | `singapore` | Pilih Asia Tenggara di dashboard |

`railway.json` sengaja tidak dibuat: dokumentasi Railway (dibaca 24 Nov 2026) menyatakan *config as code* sudah deprecated dan berhenti untuk layanan lama pada 1 Des 2026. Railway otomatis membangun `Dockerfile` di folder layanan.

## Langkah: Render

1. Render Dashboard, **New**, **Blueprint**, pilih repo ini. Render membaca `render.yaml`.
2. Isi variabel rahasia saat diminta (sekali saja, tidak tersimpan di repo):
   - `DATABASE_URL`: URI Supabase **session pooler** (port 5432).
   - `JWT_ACCESS_SECRET`: **sama persis** dengan nilai di Vercel (server auth). Untuk produksi pakai nilai acak minimal 32 karakter, lalu ganti di kedua tempat.
   - `PROVISIONING_TOKEN`: token pabrik untuk emulator, minimal 43 karakter (`python -c "import secrets; print(secrets.token_urlsafe(32))"`). Token yang lebih pendek mematikan `/admin/devices`, sama seperti bila dikosongkan.
   - `EXPO_ACCESS_TOKEN`: kosongkan kecuali *enhanced push security* aktif di Expo.
3. Jalankan migrasi sekali dari laptop (paket gratis tidak punya pre-deploy): di `Backend/`, `uv run python -m scripts.migrate` dengan `DATABASE_URL` yang sama. Migrasi Prisma lebih dulu (`Mobile/`: `pnpm exec prisma migrate deploy`).
4. Setelah deploy, buka `https://<nama>.onrender.com/health` dan `/health/db`.
5. Hubungkan aplikasi dan emulator:
   - Vercel (`mpc-mobile`): ganti `EXPO_PUBLIC_PILLBOX_API_URL` dari URL `mpc-backend` ke `https://<nama>.onrender.com`, lalu redeploy (nilai `EXPO_PUBLIC_*` masuk saat build). Build APK EAS juga perlu nilai yang sama.
   - Emulator: `PILLCARE_BACKEND_URL=https://<nama>.onrender.com`.
   - `CORS_ORIGINS` di `render.yaml` sudah memuat `https://mpc-mobile.vercel.app`; tambahkan origin lain bila perlu.

## Langkah: Railway

1. **New Project**, **Deploy from GitHub repo**, lalu di pengaturan layanan set **Root Directory** = `Backend`. Railway memakai `Backend/Dockerfile`.
2. **Variables**: isi variabel yang sama seperti Render (lihat `Backend/.env.example`), termasuk `CORS_ORIGINS` dan `AUTH_MODE=app_jwt`.
3. **Settings**: *Pre-deploy command* `/app/.venv/bin/python -m scripts.migrate`, *Healthcheck path* `/health`, *Replicas* 1.
4. **Networking**: *Generate Domain*, lalu isi URL itu di Vercel dan emulator seperti langkah Render nomor 5.

## Yang belum diverifikasi

- Image Docker sudah dibangun oleh CI (job `Backend (Docker image)` di `.github/workflows/ci.yml`, sejak 3 Des 2026): build `Backend/Dockerfile` lalu impor `app.main` di dalam image. Yang belum: menjalankan image itu sebagai server (`docker run`) dan deploy ke Render/Railway.
- Port: `Dockerfile` memakai `$PORT` dari host (Render 10000) dan 8000 bila tidak ada. Untuk Railway, pastikan domain diarahkan ke port yang sama dengan `PORT`.
- Uji beban pernah menunjukkan satu proses mulai lambat sekitar 100 perangkat (audit 3 Nov, B5). Cukup untuk demo kelas.
