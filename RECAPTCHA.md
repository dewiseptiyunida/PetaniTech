# Google reCAPTCHA v2

Login PetaniTech dan seller memakai Google reCAPTCHA v2 melalui halaman browser yang disajikan backend. Setelah verifikasi, kembali ke aplikasi dan tekan Masuk. Google menentukan apakah tantangan gambar diperlukan.

## Konfigurasi

1. Buka https://www.google.com/recaptcha/admin/create dan masuk dengan akun Google.
2. Daftarkan situs dengan jenis **reCAPTCHA v2**, **Checkbox “I'm not a robot”**.
3. Tambahkan domain halaman backend tempat CAPTCHA dibuka, tanpa protokol, port, atau path. Untuk pengembangan di komputer yang sama, tambahkan `localhost`. Untuk perangkat fisik, gunakan domain HTTPS yang bisa dijangkau perangkat dan daftarkan domain itu.
4. Isi environment backend (atau `.env` yang dimuat backend):

   ```dotenv
   RECAPTCHA_SITE_KEY=site_key_dari_google
   RECAPTCHA_SECRET_KEY=secret_key_dari_google
   RECAPTCHA_ALLOWED_HOSTNAMES=localhost,api.domainkamu.com
   ```

   Isi hostname yang benar-benar dipakai saja. Secret key hanya di backend; jangan masukkan ke aplikasi atau Git.
5. Jalankan `flutter pub get` di folder `petanitech`, lalu restart backend dan aplikasi.
6. Buka login, tekan **Buka Google reCAPTCHA**, selesaikan checkbox/tantangan Google, lalu tekan **Selesaikan verifikasi**. Setelah berhasil, kembali ke aplikasi dan tekan **Masuk**.

Alamat API aplikasi harus memakai host yang juga bisa diakses browser perangkat. Alias emulator `10.0.2.2` bukan domain situs publik; gunakan domain pengembangan yang terdaftar bila Google menolak host tersebut. Browser dan backend memerlukan akses internet ke Google.

## Perilaku

- Backend mengirim token ke `https://www.google.com/recaptcha/api/siteverify` dan memeriksa `success` serta hostname.
- Aplikasi tidak menerima secret key atau kunci jawaban.
- Sesi verifikasi berlaku 5 menit dan hanya bisa dipakai untuk satu percobaan login.
- Setelah login gagal, muat dan selesaikan CAPTCHA baru.
- Tanpa key, endpoint CAPTCHA mengembalikan HTTP 503; login tidak melewati CAPTCHA.
- Sesi disimpan di memori satu proses backend. Restart menghapus sesi; deployment multi-instance memerlukan penyimpanan sesi bersama.
