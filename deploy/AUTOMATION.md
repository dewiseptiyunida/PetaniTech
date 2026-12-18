# Push, pemeriksaan, APK, dan deployment

Workflow `.github/workflows/ci-deploy.yml` berjalan pada push main/master, pull request, dan pemicu manual. Deployment otomatis hanya dari main, setelah job backend, ML, stack container, dan APK Buyer lolos. APK Seller dibangun pada job terpisah.

## Pengaturan sekali saja

1. Siapkan `~/petanitech/.env` di VM berdasarkan `.env.example`, dengan permission 600, DNS dan port sesuai `deploy/README.md`. Secret runtime hanya berada di server.
2. Siapkan akun SSH deployment yang dapat menjalankan Docker, dan pasang public key CI pada authorized_keys. Hak Docker setara kontrol host; batasi pemilik repository/workflow yang bisa memakai key tersebut.
3. GitHub repository Settings > Secrets and variables > Actions: isi secrets `DEPLOY_HOST` (IP/hostname), `DEPLOY_USER` (misalnya azureuser), `DEPLOY_SSH_KEY` (private key khusus deployment), `DEPLOY_KNOWN_HOSTS` (entri host key server yang fingerprint-nya diverifikasi dari kanal tepercaya), dan opsional `DEPLOY_PORT` (default 22). Jangan kirim secret ke chat atau repository.
4. Siapkan environment GitHub `production`. Jika memakai required reviewers, deployment menunggu persetujuan; tanpa reviewer berjalan otomatis setelah checks.
5. Setelah pemeriksaan dan staging diterima, set repository variable `ENABLE_AZURE_DEPLOY=true`. Sebelum diaktifkan, push hanya menjalankan pemeriksaan dan membuat APK bila build berhasil.
6. NSG/firewall harus mengizinkan SSH dari runner GitHub atau gunakan runner ber-IP tetap/jalur privat yang diatur sendiri. Jangan membuka SSH luas tanpa kebijakan akses yang sesuai.

Workflow Azure memilih konfigurasi Compose untuk Nginx saat menjalankan deploy. Pasang virtual host PetaniTech sekali saja dan set `COMPOSE_FILE` di `.env` VM untuk perintah Compose manual. Ikuti bagian [VM dengan Nginx](README.md#vm-dengan-nginx-yang-sudah-melayani-domain-lain).

## Yang dikirim ke server

Archive menggunakan daftar file eksplisit yang mencakup source API dan admin, model ML, manifest dan lockfile, Dockerfile, Compose, Caddyfile, template Nginx, dan update script. Tidak mengirim .env, database, upload pengguna, node_modules, cache, aplikasi mobile, atau firmware. Data persisten tetap di Docker volumes. Source diperbarui lewat tar extract. File lama tidak dihapus otomatis. Build server diulang dari dependency registry.

## APK

Di GitHub Actions, buka hasil workflow lalu unduh dan ekstrak APK dari bagian **Artifacts**.

- `apk buyer` berisi `apk buyer.apk` dari build Flutter untuk ARM32, ARM64, dan x86_64. URL API HTTPS publik dimasukkan melalui `--dart-define=API_BASE_URL`.
- `apk seller` berisi `apk seller.apk` dari build Android React Native dan Expo. APK memuat bundle JavaScript dan memakai `EXPO_PUBLIC_API_URL` untuk terhubung ke API HTTPS publik.

Kedua APK memakai tanda tangan debug untuk pengujian perangkat. Sertifikat debug dapat berbeda antar-run. Pembaruan instalasi dan Google Sign-In membutuhkan sertifikat yang sesuai. Distribusi Play Store memerlukan penandatanganan release.

WebView stable upstream 1.1.3 masih memakai ProGuard API yang dihapus AGP 9. `petanitech/tool/prepare_android.py` memberi patch sempit setelah pub get; CI menjalankannya sebelum build. Local: `python tool/prepare_android.py`. Skrip mengubah cache package upstream, bukan menghapus validasi Gradle.

## Pemeriksaan dan blocker aktual

- `go test ./...` lolos, termasuk request/response ML dan fallback saat respons ML tidak valid.
- Backend kini memvalidasi rentang durasi dan menanam tzdata agar jam model Asia/Jakarta tersedia di container minimal.
- CI ML memakai Python 3.11 + requirements pinned dan httpx 0.28.1. CI stack mengirim payload simulasi alat melalui API dengan key, lalu memeriksa penyimpanan database.
- Belum ada Docker lokal; full-stack Linux test baru akan dibuktikan oleh CI. Tes simulasi bukan tes ESP32 fisik, relay, koneksi WiFi/TLS, atau akurasi ilmiah model.
- Build APK buyer lokal melewati blocker ProGuard setelah patch, kemudian cache Kotlin lintas drive diperbaiki dengan nonincremental compilation dan NDK diselaraskan ke 28.2.13676358. Build lokal yang didokumentasikan gagal **disk penuh** saat merge native libraries.
- Firmware masih memakai IP HTTP lokal dan key kosong. Jangan menganggap alat siap mengakses server; perlu provisioning URL HTTPS, sertifikat CA terpercaya, key perangkat, dan tes lapangan.
- Semua fitur belum bebas error: pembayaran sandbox, otorisasi lintas akun, Google login, reset password/email, shipping, serta seluruh UI masih perlu tes integrasi dengan konfigurasi nyata. Kompilasi firmware dan tes seluruh fitur masih di luar cakupan workflow.
- Fallback ML masih memakai rule durasi saat layanan gagal. Hasil deteksi tidak membuktikan model benar-benar digunakan; perlu observabilitas source/failure sebelum klaim validasi AI produksi.
- Jangan memakai `docker compose down -v` pada server. CI menggunakannya hanya untuk database sekali pakai runner. Deployment belum punya rollback otomatis atau backup otomatis; lihat panduan backup sebelum update produksi.
