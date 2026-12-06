# Google reCAPTCHA v2 — login admin

CAPTCHA hanya dipakai pada login admin. Login buyer PetaniTech dan seller mobile tidak memerlukan CAPTCHA.

1. Buka https://www.google.com/recaptcha/admin/create.
2. Pilih **reCAPTCHA v2 → Checkbox “I'm not a robot”**.
3. Daftarkan domain **panel admin**, tanpa protokol, port, atau path. Untuk pengembangan lokal, tambahkan `localhost`.
4. Isi `admin-panel/.env.local`:

   ```dotenv
   NEXT_PUBLIC_RECAPTCHA_SITE_KEY=site_key_dari_google
   ```

5. Isi environment backend atau `backend/.env`:

   ```dotenv
   RECAPTCHA_SECRET_KEY=secret_key_dari_google
   RECAPTCHA_ALLOWED_HOSTNAMES=localhost
   ```

   Untuk deployment, isi hostname panel admin yang terdaftar di Google. Beberapa hostname dipisahkan koma. Secret key hanya disimpan di backend, jangan masukkan ke Git.
6. Restart backend dan panel admin. Untuk produksi, build ulang panel admin setelah mengubah site key.
7. Buka halaman login admin, selesaikan checkbox/tantangan Google, lalu tekan Masuk.

Widget Google muncul langsung di form login admin. Backend memvalidasi `recaptcha_token` ke `https://www.google.com/recaptcha/api/siteverify`, termasuk `success` dan hostname. Setelah percobaan login, widget direset; token kedaluwarsa harus diperbarui. Google menentukan apakah tantangan gambar diperlukan.

Tanpa konfigurasi, login admin ditolak. Buyer dan seller tetap bisa login tanpa key reCAPTCHA. Endpoint sesi CAPTCHA dan halaman browser terpisah sebelumnya sudah dihapus.
