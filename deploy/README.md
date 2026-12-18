# Deployment Azure Ubuntu + Docker

Target: `https://petanitech.senindrai.my.id`, dashboard admin pada `/`, API pada `/api/v1`. Aplikasi Flutter/seller tidak disajikan oleh stack ini; keduanya harus memakai URL API publik saat dibangun. Firmware dipasang ke ESP32.

## Status verifikasi

Build Next.js standalone berhasil di komputer pengembangan. Docker tidak tersedia di komputer tersebut, sehingga image Linux, Compose, sertifikat, dan startup database **belum diuji**. Jalankan pemeriksaan berikut di Azure. Versi scikit-learn diselaraskan menjadi 1.6.1 sesuai metadata model; akurasi model masih perlu fixture acuan.

**Stack ini untuk staging terlebih dahulu.** Banyak route buyer/seller masih admin-only; jangan menganggap seluruh fitur siap produksi. Belum ada akun admin otomatis. Jangan mengaktifkan seeder lama berpassword default.

## 1. DNS dan jaringan

- Buat record DNS A untuk `petanitech.senindrai.my.id` menuju IP publik statis VM Azure.
- Jika ada record AAAA, pastikan IPv6 benar atau hapus record yang tidak digunakan.
- Azure NSG: buka TCP 80 dan 443 untuk publik. Batasi SSH 22 ke IP pengelola.
- Jangan buka port 5432, 8000, 8080, atau 3000. Compose hanya mempublikasikan 80/443.
- Pastikan port 80/443 belum dipakai aplikasi lain. Jika VM sudah punya reverse proxy, integrasikan host ini ke proxy tersebut; jangan menjalankan dua listener pada port sama.
- Bila UFW aktif, sesuaikan izin 80/443 tanpa memutus akses SSH.

### VM dengan Nginx yang sudah melayani domain lain

Untuk Azure yang sudah melayani `hopely.senindrai.my.id` dan `vita.senindrai.my.id`, gunakan Nginx host untuk HTTPS PetaniTech. Siapkan `deploy/compose.nginx.yaml` dan `deploy/nginx-petanitech.conf` di `~/petanitech/deploy/`. Workflow mengirim kedua file tersebut bersama sumber aplikasi. Untuk pemasangan sebelum push, salin kedua file melalui SSH ke direktori itu.

Workflow Azure memilih konfigurasi Compose untuk Nginx secara langsung. Setelah mengisi konfigurasi server pada langkah 3, tambahkan satu baris berikut ke `~/petanitech/.env` agar perintah Compose manual memakai konfigurasi yang sama.

```dotenv
COMPOSE_FILE=compose.yaml:deploy/compose.nginx.yaml
```

Dari `~/petanitech`, jalankan Compose dan cek kedua layanan melalui loopback. Proxy Docker masuk profil opsional `caddy`. Nginx host mengakses API pada `127.0.0.1:18080` dan panel admin pada `127.0.0.1:13000`. Sebelum pemasangan pertama, cek ketersediaan kedua port dengan `sudo ss -ltnp '( sport = :13000 or sport = :18080 )'`.

```bash
docker compose config --quiet
docker compose up -d --wait --wait-timeout 180
curl -fsS http://127.0.0.1:18080/health
curl -fsS http://127.0.0.1:13000/login -o /dev/null
```

Pasang virtual host PetaniTech sekali saja. Setelah DNS domain mengarah ke VM, aktifkan HTTPS dengan plugin Nginx dari Certbot.

```bash
site=petanitech.senindrai.my.id
if ! sudo test -e "/etc/nginx/sites-available/$site"; then
  sudo install -m 644 deploy/nginx-petanitech.conf "/etc/nginx/sites-available/$site"
fi
sudo ln -sfn "/etc/nginx/sites-available/$site" "/etc/nginx/sites-enabled/$site"
sudo nginx -t && sudo systemctl reload nginx && sudo certbot --nginx --redirect -d "$site"
curl -fsS https://petanitech.senindrai.my.id/health
curl -fsS https://petanitech.senindrai.my.id/login -o /dev/null
```

## 2. Salin proyek ke server

Gunakan clone repository melalui kredensial Git milik sendiri atau transfer file. Jangan menyertakan `.env` lokal, `node_modules`, hasil build, atau upload lokal. Konfigurasi Dockerfile/Compose harus ikut tersalin; perubahan lokal belum otomatis berada di repository remote.

Masuk ke root proyek yang berisi `compose.yaml`. Seluruh perintah berikut dijalankan dari root tersebut.

## 3. Konfigurasi server

```bash
cp .env.example .env
chmod 600 .env
openssl rand -hex 32
openssl rand -hex 32
openssl rand -hex 32
nano .env
```

Masukkan tiga hasil berbeda ke `DB_PASSWORD`, `JWT_SECRET`, dan `IOT_API_KEY`. Isi `ACME_EMAIL` dengan email pengelola sertifikat yang valid. `DOMAIN=petanitech.senindrai.my.id`. Jangan kirim atau commit nilai secret. Credential Midtrans/RajaOngkir boleh kosong jika fitur tersebut belum diuji; pembayaran tetap sandbox (`MIDTRANS_IS_PRODUCTION=false`).

Login admin membutuhkan pasangan kunci Google reCAPTCHA v2 Checkbox yang mengizinkan `petanitech.senindrai.my.id`. Isi `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` dan `RECAPTCHA_SECRET_KEY` di `~/petanitech/.env` pada VM. `RECAPTCHA_ALLOWED_HOSTNAMES` menggunakan `DOMAIN` bila kosong. Compose memasukkan site key saat build image admin dan meneruskan secret ke container API. Jalankan build dan deploy kembali setelah mengganti site key agar bundle browser memakai nilai baru.

## 4. Validasi, build, dan jalankan

```bash
docker compose config --quiet
docker compose build --pull
docker compose up -d
docker compose ps
docker compose logs --tail=100 api ml proxy
```

Caddy menerbitkan HTTPS otomatis pada instalasi yang memakai Caddy. Untuk Nginx host, gunakan langkah konfigurasi Nginx dan Certbot pada bagian di atas. ML dan PostgreSQL hanya terhubung ke jaringan internal. Database dan upload disimpan di named volume.

```bash
curl -fsS https://petanitech.senindrai.my.id/health
curl -I https://petanitech.senindrai.my.id/login
```

Health harus mengembalikan `{"status":"healthy"}`; halaman login harus dapat dibuka. Jangan menyalin output `docker compose config` tanpa `--quiet` ke chat karena dapat memuat secret.

## 5. Akun admin awal

Setelah image API terbaru berjalan, buat akun admin dari terminal SSH di VM. Masukkan password baru dengan minimal 12 karakter dan maksimal 72 byte. Input password disembunyikan oleh terminal.

```bash
cd ~/petanitech
read -rsp 'Password admin: ' admin_password
printf '\n'
printf '%s\n' "$admin_password" | docker compose -f compose.yaml -f deploy/compose.nginx.yaml \
  exec -T api /app/api seed-admin admin@petanitech.com
unset admin_password
```

Seed membuat akun dengan role `admin` dan status `active`. Jika email sudah dipakai oleh admin aktif, seed melaporkan bahwa akun tersebut sudah ada dan mempertahankan password yang tersimpan. Login melalui `https://petanitech.senindrai.my.id/login`.

## 6. Update dan backup

Sebelum update, buat backup PostgreSQL dan upload. File backup berisi data sensitif; simpan di lokasi terbatas dan salinan terenkripsi terpisah dari VM.

```bash
umask 077
docker compose exec -T db pg_dump -U petanitech -d petanitech > petanitech-backup.sql
docker compose build --pull
docker compose up -d
```

Backup upload perlu mencakup named volume `uploads`; uji restore sebelum dipakai produksi. Jangan menjalankan `docker compose down -v`: opsi `-v` menghapus volume data. Mengubah `DB_PASSWORD` di `.env` setelah inisialisasi PostgreSQL tidak otomatis mengubah password role database.

## Batasan operasional sebelum produksi

- API belum mempercayai reverse proxy; rate limit login akan melihat IP proxy bersama, sehingga 10 percobaan/menit dapat berlaku bersama untuk semua pengguna. Konfigurasi trusted proxy khusus dan tes header spoofing dibutuhkan untuk traffic publik sesungguhnya.
- HTTPS browser selesai di Caddy, sementara komunikasi internal Docker memakai HTTP. Akses Docker/host harus terbatas.
- URL Flutter Android masih lokal/emulator. Ubah konfigurasi client agar memakai API HTTPS publik sebelum mendistribusikan aplikasi.
- Container non-root untuk API/ML/admin; PostgreSQL dan Caddy mengikuti image upstream. Resource limit, monitoring, audit log, pemindaian image, restore drill, dan isolasi akses admin masih perlu disesuaikan kapasitas VM.
- `REKAP_KEAMANAN.md` memuat batasan otorisasi, upload, sesi, dan pembayaran yang belum selesai.
