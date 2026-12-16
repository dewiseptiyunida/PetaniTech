# Push, pemeriksaan, APK, dan deployment

Workflow `.github/workflows/ci-deploy.yml` berjalan pada push main/master, pull request, dan pemicu manual. Deployment otomatis hanya dari main, setelah job backend, ML, stack container, dan APK lolos. Belum dijalankan di GitHub pada sesi ini; tidak ada commit/push otomatis.

## Pengaturan sekali saja

1. Siapkan `~/petanitech/.env` di VM berdasarkan `.env.example`, dengan permission 600, DNS dan port sesuai `deploy/README.md`. Secret runtime hanya berada di server.
2. Siapkan akun SSH deployment yang dapat menjalankan Docker, dan pasang public key CI pada authorized_keys. Hak Docker setara kontrol host; batasi pemilik repository/workflow yang bisa memakai key tersebut.
3. GitHub repository Settings > Secrets and variables > Actions: isi secrets `DEPLOY_HOST` (IP/hostname), `DEPLOY_USER` (misalnya azureuser), `DEPLOY_SSH_KEY` (private key khusus deployment), `DEPLOY_KNOWN_HOSTS` (entri host key server yang fingerprint-nya diverifikasi dari kanal tepercaya), dan opsional `DEPLOY_PORT` (default 22). Jangan kirim secret ke chat atau repository.
4. Siapkan environment GitHub `production`. Jika memakai required reviewers, deployment menunggu persetujuan; tanpa reviewer berjalan otomatis setelah checks.
5. Setelah pemeriksaan dan staging diterima, set repository variable `ENABLE_AZURE_DEPLOY=true`. Sebelum diaktifkan, push hanya menjalankan pemeriksaan dan membuat APK bila build berhasil.
6. NSG/firewall harus mengizinkan SSH dari runner GitHub atau gunakan runner ber-IP tetap/jalur privat yang diatur sendiri. Jangan membuka SSH luas tanpa kebijakan akses yang sesuai.

Jika port 80 dan 443 dimiliki Nginx, aktifkan konfigurasi Compose untuk Nginx pada `.env` VM dan pasang virtual host PetaniTech sekali saja. Lihat bagian [VM dengan Nginx](README.md#vm-dengan-nginx-yang-sudah-melayani-domain-lain). Script deploy memakai pilihan Compose dari `.env` server.

## Yang dikirim ke server

Archive menggunakan daftar file eksplisit yang mencakup source API dan admin, model ML, manifest dan lockfile, Dockerfile, Compose, Caddyfile, template Nginx, dan update script. Tidak mengirim .env, database, upload pengguna, node_modules, cache, aplikasi mobile, atau firmware. Data persisten tetap di Docker volumes. Source diperbarui lewat tar extract. File lama tidak dihapus otomatis. Build server diulang dari dependency registry.

## APK

Actions > workflow run > Artifacts > `petanitech-buyer-universal-debug-<commit>` > unduh dan ekstrak APK. Ini APK buyer Flutter **untuk pengujian**, bukan APK seller dan bukan release Play Store. Memuat target ARM32, ARM64 dan x86_64 sejauh didukung toolchain/plugin. Minimum Android mengikuti hasil manifest gabungan SDK/plugin; tidak mendukung semua Android. Belum ada bukti instalasi lintas perangkat atau APK berhasil pada runner.

APK memakai API HTTPS publik melalui `--dart-define=API_BASE_URL=...`. Debug certificate runner tidak dijamin tetap antar-run; update instalasi dan Google Sign-In membutuhkan certificate/SHA yang sesuai. Release publik memerlukan signing key tetap tersimpan sebagai GitHub secret dan konfigurasi OAuth yang sesuai.

WebView stable upstream 1.1.3 masih memakai ProGuard API yang dihapus AGP 9. `petanitech/tool/prepare_android.py` memberi patch sempit setelah pub get; CI menjalankannya sebelum build. Local: `python tool/prepare_android.py`. Skrip mengubah cache package upstream, bukan menghapus validasi Gradle.

## Pemeriksaan dan blocker aktual

- `go test ./...` lolos, termasuk request/response ML dan fallback saat respons ML tidak valid.
- Backend kini memvalidasi rentang durasi dan menanam tzdata agar jam model Asia/Jakarta tersedia di container minimal.
- CI ML memakai Python 3.11 + requirements pinned dan httpx 0.28.1. CI stack mengirim payload simulasi alat melalui API dengan key, lalu memeriksa penyimpanan database.
- Belum ada Docker lokal; full-stack Linux test baru akan dibuktikan oleh CI. Tes simulasi bukan tes ESP32 fisik, relay, koneksi WiFi/TLS, atau akurasi ilmiah model.
- Build APK lokal melewati blocker ProGuard setelah patch, kemudian cache Kotlin lintas drive diperbaiki dengan nonincremental compilation dan NDK diselaraskan ke 28.2.13676358. Build terakhir gagal **disk penuh** saat merge native libraries; belum ada APK terverifikasi.
- Firmware masih memakai IP HTTP lokal dan key kosong. Jangan menganggap alat siap mengakses server; perlu provisioning URL HTTPS, sertifikat CA terpercaya, key perangkat, dan tes lapangan.
- Semua fitur belum bebas error: pembayaran sandbox, otorisasi lintas akun, Google login, reset password/email, shipping, serta seluruh UI masih perlu tes integrasi dengan konfigurasi nyata. Workflow ini belum mencakup tes seluruh fitur atau kompilasi firmware dan seller native.
- Fallback ML masih memakai rule durasi saat layanan gagal. Hasil deteksi tidak membuktikan model benar-benar digunakan; perlu observabilitas source/failure sebelum klaim validasi AI produksi.
- Jangan memakai `docker compose down -v` pada server. CI menggunakannya hanya untuk database sekali pakai runner. Deployment belum punya rollback otomatis atau backup otomatis; lihat panduan backup sebelum update produksi.
