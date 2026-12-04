# Rekap pengamanan — 4 Desember 2026

## Status

Hardening awal diterapkan dan diuji. **Belum merupakan audit keamanan lengkap atau persetujuan produksi.** Route bisnis yang belum tervalidasi kepemilikannya dibatasi administrator. Ini pembatasan sementara dengan dampak nyata: sebagian fitur pembeli dan seller menghasilkan 403 sampai otorisasi per-resource dibenahi.

## Kontrol, maksud, dan tujuan

| Kontrol | Maksud dan tujuan |
|---|---|
| JWT tanpa secret default; minimal 32 byte | Mencegah pemalsuan token memakai secret bawaan yang diketahui publik |
| Hanya HS256; expiry wajib; identitas string wajib | Menolak algoritma, token tanpa masa berlaku, dan identitas tidak valid |
| Boundary akses global | Menutup endpoint anonim dan seluruh alias; public read memakai daftar eksplisit; bisnis lainnya admin-only sementara |
| Admin diverifikasi dari database | Memastikan role admin dan status tidak suspended sebelum handler bisnis dipanggil |
| IoT `X-Device-Key`, minimal 32 byte | Mencegah laporan sensor anonim; key kosong selalu ditolak |
| Registrasi password minimal 12 karakter, maksimal 72 | Menghapus password seller default dan menghormati batas bcrypt; token palsu cadangan dihapus |
| Rate limit autentikasi 10 percobaan/IP/menit | Mengurangi brute force; memory dibatasi; implementasi per-proses |
| Trusted proxy dinonaktifkan | Mencegah pemalsuan IP melalui forwarded header dari client langsung |
| CORS origin eksplisit | Membatasi origin browser; CORS bukan pengganti autentikasi |
| Batas body 6 MiB dan timeout HTTP | Mengurangi konsumsi sumber daya dari request besar atau lambat |
| `nosniff`, frame DENY, referrer no-referrer | Mengurangi MIME sniffing, framing, dan kebocoran referrer |
| Upload gambar maksimal 5 MiB dan MIME dari bytes | Menolak upload tipe aktif seperti HTML/SVG dan ekstensi palsu pada upload umum/avatar |
| Rentang ML, finite numbers, field tambahan ditolak | Menolak durasi/jeda negatif, jam di luar 0–23, NaN/Infinity, dan field tidak dikenal |
| Error inferensi generik | Menahan detail exception internal dari respons publik |
| Path model relatif file aplikasi | Menghindari pemuatan model dari working directory yang keliru |
| Patch dependensi admin/seller | Menghapus advisory yang ditemukan scanner npm; Next.js diperbarui ke 16.5.0; minimatch seller dioverride ke ^11.0.8 |
| Reconnect WiFi hanya saat blower tidak aktif | Menghindari penundaan pemadaman blower oleh reconnect blocking |

## Verifikasi aktual

- `go test ./...`: lolos, termasuk tes JWT secret kosong, token tanpa expiry, token expired, identitas hilang, algoritma HS512, akses anonim ke route bisnis, dan device key kosong.
- `go vet ./...`: lolos.
- HTTP ML lokal: health 200; prediksi valid 200; payload kosong, tipe salah, durasi/jeda negatif, dan jam 99 ditolak 422.
- `npm audit` admin: **0 vulnerabilities** setelah patch.
- `npm audit --omit=dev` seller: **0 vulnerabilities** setelah patch dan override.
- Instalasi seller termasuk dev masih melaporkan **4 moderate**. Audit produksi yang bersih tidak mencakup seluruh tool development.
- Build produksi admin: berhasil setelah update Next.js.
- Export Android seller: berhasil setelah update dependensi, 2999 modul.
- ESLint admin kini berfungsi: masih **27 error dan 14 warning** pada kode aplikasi. Tidak disembunyikan lewat pelonggaran aturan.

## Konfigurasi yang wajib disediakan saat deployment

1. Isi `backend/.env` berdasarkan `.env.example`. Buat `JWT_SECRET` dan `IOT_API_KEY` acak terpisah dengan setidaknya 32 byte. Backend menolak startup tanpa JWT secret yang memadai. Rotasi secret membatalkan token lama.
2. Isi `CORS_ALLOWED_ORIGINS` dengan origin frontend aktual, dipisahkan koma tanpa spasi. Untuk reverse proxy, tetapkan daftar proxy tepercaya yang benar; konfigurasi saat ini menganggap koneksi langsung.
3. Provision `deviceApiKey` firmware sesuai key backend. Terapkan HTTPS dan validasi sertifikat sebelum dipakai melalui jaringan tidak tepercaya. URL firmware saat ini masih HTTP lokal; key tidak terlindungi saat transit.
4. Letakkan ML di jaringan internal; endpoint ML belum memakai autentikasi antarlayanan. Jangan paparkan langsung ke internet.
5. Gunakan PostgreSQL uji dan kredensial layanan sandbox untuk tes integrasi sebelum deployment. Jangan memakai database produksi untuk percobaan migrasi/seed.

## Pekerjaan keamanan yang belum selesai

- Otorisasi detail buyer/seller/admin per order, pembayaran, chat, produk, promosi, notifikasi, farm, dan prediksi belum direkayasa ulang. Route belum tepercaya dikarantina admin-only; ini bukan pengganti permanen ownership checks.
- Helper fallback identitas lama masih ada dalam handler bisnis, tetapi akses route-nya dibatasi boundary admin. Perlu dihapus bersamaan refactor ownership, bukan dipakai sebagai identitas pengguna.
- Penghentian akun suspended pada semua route profil/seller dan pencabutan sesi per-token belum tersedia.
- ML masih memiliki ketidaksesuaian versi model/runtime/requirements dari laporan testing sebelumnya. Dataset acuan dan validasi ulang model belum tersedia.
- Signature webhook Midtrans dan penggunaan nominal server sudah ada dan dipertahankan. Replay, transisi status, settlement, konkurensi saldo, dan endpoint pembayaran belum diuji dengan sandbox/DB.
- Upload memakai signature MIME awal, belum re-encode gambar, batas dimensi/decompression, antivirus, atau penyimpanan terpisah. Path asset lokal sudah punya containment leksikal, tetapi symlink dan redirect eksternal masih perlu review.
- Audit paket Python, Go, Flutter, secrets seluruh riwayat Git, konfigurasi Android/iOS, penyimpanan token client, TLS, backup/restore, audit log, CI keamanan, serta pentest deployment belum selesai.
- Firmware belum dikompilasi atau diuji hardware. Shared device key belum memberi identitas unik per perangkat, anti-replay, atau provisioning aman.
- Rate limit per-proses belum distributed; deployment multi-instance perlu shared store dan batas reverse proxy.
- Cakupan tes baru masih terbatas pada kontrol yang disebut di atas; belum ada DB terisolasi dan pengujian integrasi seluruh route.

## Kesimpulan

Tujuan pengamanan: menjaga kerahasiaan data, mencegah tindakan tanpa hak, menjaga integritas transaksi/prediksi, serta mengurangi gangguan layanan. Hasil saat ini menutup akses anonim berisiko, memperketat token/input/upload, dan menambal dependensi terdeteksi. Fitur buyer/seller yang dibatasi perlu dipulihkan dengan ownership checks dan tes lintas akun sebelum proyek layak produksi.
