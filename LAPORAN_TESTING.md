# Laporan testing PetaniTech

Tanggal: 4 Desember 2026. Lingkungan: Windows, Go 1.27.4, Python 3.14.8, Flutter 3.50.1 / Dart 3.14.0.

## Cakupan dan struktur

| Folder | Fungsi | Hasil |
|---|---|---|
| `admin-panel/` | Admin web Next.js / React | Build berhasil; instalasi reproducible dan lint gagal |
| `backend/` | API Go / Gin / GORM / PostgreSQL; pembayaran, toko, pertanian, komunitas, IoT | Seluruh package terkompilasi; vet lolos; tidak ada tes |
| `firmware/` | Sketch ESP32, LDR, relay blower, pengiriman deteksi | Review sumber; kompilasi dan perangkat belum diuji |
| `ml-service/` | FastAPI, model Decision Tree | Health dan prediksi HTTP berhasil; validasi rentang gagal |
| `petanitech-seller/` | Seller mobile Expo / React Native | Instalasi dan bundle Android berhasil; typecheck standar gagal |
| `petanitech/` | Aplikasi pembeli/petani Flutter | Build web berhasil; analyzer belum bersih; tidak ada tes |
| `.vscode/` | Konfigurasi editor | Path TypeScript SDK menunjuk nama folder lama |
| `.git/` | Metadata Git | Status awal bersih; bukan komponen aplikasi |

Subfolder sumber diperiksa melalui compiler/analyzer masing-masing. Assets, uploads, migrations, dan konfigurasi tidak memiliki suite tes sendiri. Isi gambar, penerapan SQL, seluruh alur UI, serta seluruh endpoint bisnis belum diverifikasi lewat pengujian runtime.

## Pemeriksaan yang lolos

- Backend: `go test ./...` selesai untuk 9 package, seluruhnya `[no test files]`. Ini membuktikan kompilasi, bukan kebenaran perilaku bisnis. `go vet ./...` lolos.
- Admin: `npm run build` berhasil; artefak `.next/BUILD_ID` dan manifest build tersedia. Dependensi untuk build dipasang dengan `npm install --no-package-lock --no-audit --no-fund` setelah `npm ci` gagal.
- Seller: `npm ci --no-audit --no-fund` berhasil, 633 package. `npx expo export --platform android --output-dir .test-export` berhasil, 2999 modul dan bundle Hermes terbentuk. Ini bukan build APK/native.
- Seller: `npx tsc --noEmit -p tsconfig.app.json --ignoreDeprecations 6.0` lolos. Override hanya dipakai pada perintah diagnostik, konfigurasi proyek tidak diperbaiki.
- Seller: `npm run lint` selesai dengan 19 warning di 8 file, tanpa error.
- Flutter: `flutter pub get` dan `flutter build web --release --no-pub` berhasil; `build/web/main.dart.js` tersedia. Build Android/iOS belum diuji.
- ML: `python -m pip check` lolos untuk lingkungan Python terpasang. Model termuat dan pemanggilan prediksi langsung berhasil.
- ML HTTP melalui Uvicorn lokal: `GET /health` menghasilkan 200 dan `model_loaded: true`; prediksi valid menghasilkan 200; payload kosong dan tipe angka salah menghasilkan 422. Proses tes dihentikan setelah selesai.

## Error dan temuan terbuka

### 1. Admin: lockfile tidak sinkron

`npm ci --no-audit --no-fund` gagal `EUSAGE`. Detail: `@emnapi/runtime@1.11.3` dan `@emnapi/core@1.11.3` hilang; `@emnapi/wasi-threads@1.2.1` tidak memenuhi `1.2.3`; entri `@emnapi/core@1.10.0` dan `@emnapi/wasi-threads@1.2.1` juga diminta. Pipeline instalasi bersih belum dapat diandalkan.

### 2. Admin: konfigurasi ESLint gagal

`npm run lint` gagal: `could not find plugin "@typescript-eslint"` untuk aturan `@typescript-eslint/no-explicit-any`. Di `admin-panel/eslint.config.mjs`, konfigurasi gabungan disimpan pada `eslintConfig`, tetapi default export hanya berisi rules dan tidak memakai konfigurasi gabungan tersebut.

### 3. Seller: typecheck standar gagal

`npm run typecheck` menghasilkan TS5101 pada `tsconfig.app.json:7`: opsi `baseUrl` deprecated pada TypeScript 6.0.2. Pemeriksaan tambahan dengan `--ignoreDeprecations 6.0` lolos; hambatan utama saat ini konfigurasi compiler.

### 4. Seller: kompatibilitas Expo dan warning lint

`npx expo install --check` gagal pemeriksaan kompatibilitas: `expo@57.0.31` direkomendasikan `~57.0.34`; `expo-image-picker@57.0.20` direkomendasikan `~57.0.22`.

19 warning lint mencakup unused imports/variables, `set-state-in-effect`, pemanggilan `Date` saat render, ketidaksesuaian dependensi memoization dashboard, dan ekspor Fast Refresh. File terdampak: `ProductFormModal.tsx`, `LoginScreen.tsx`, `ChatListScreen.tsx`, `ChatRoomScreen.tsx`, `DashboardScreen.tsx`, `OrdersScreen.tsx`, `PromotionsScreen.tsx`, `ThemeContext.tsx`.

### 5. Flutter: analyzer belum bersih dan suite tes tidak tersedia

`flutter analyze`: 171 temuan, terdiri dari 8 warning dan 163 info; tidak ditemukan diagnostic severity error. Warning mencakup kode tidak digunakan dan `IconData` dengan `codePoint` nonkonstan pada `lib/modules/ecommerce/logic/models/order_model.dart:77`. Info mencakup deprecated API, `BuildContext` melintasi async gap, dan import `http` tanpa deklarasi dependensi langsung di dua file. Sebanyak 169 package memiliki versi lebih baru di luar constraint; ini informasi pemeliharaan, bukan bukti kerusakan.

`flutter test` gagal: `Test directory "test" not found.`

### 6. ML: versi lingkungan tidak sesuai requirements dan artefak model

Versi terpasang: FastAPI 0.143.0, Uvicorn 0.54.0, joblib 1.6.0, scikit-learn 1.9.1, pandas 3.0.6, Pydantic 2.14.0. Seluruhnya berbeda dari pin pada `requirements.txt`. Instalasi bersih menggunakan requirements belum diuji.

Model mengeluarkan `InconsistentVersionWarning`: dilatih/disimpan menggunakan scikit-learn 1.6.1, dimuat oleh 1.9.1, sedangkan requirements meminta 1.5.2. Prediksi sampel berhasil, tetapi konsistensi hasil model belum terbukti.

Tes `TestClient` terhambat dependensi pengujian `httpx2` yang tidak tersedia. Tes HTTP nyata kemudian dijalankan memakai Uvicorn dan standard library Python.

### 7. ML: nilai di luar rentang diterima

`POST /predict` dengan `{"durasi_halangan_ms":-1,"jeda_deteksi_detik":-1,"jam_deteksi":99}` menghasilkan 200, bukan penolakan input. Schema `InsectFeatureInput` belum membatasi durasi/jeda nonnegatif dan jam 0–23. Ekspektasi 422 pada tes ini merupakan aturan domain yang disarankan, bukan constraint yang sudah dideklarasikan proyek.

### 8. Firmware: risiko durasi blower saat WiFi terputus

Review `esp32_insect_trap.ino:75–79,142–153`: reconnect WiFi dilakukan sebelum logika timer blower dan dapat memblokir sekitar 10 detik. Jika koneksi terputus ketika blower aktif, pemadaman dapat terlambat. Perlu tes hardware untuk membuktikan durasi aktual. Kredensial WiFi masih placeholder; URL backend berupa IP lokal tetap.

### 9. Konfigurasi editor usang

`.vscode/settings.json` menunjuk `Petani-Tech-Seller-Center-Front-end/node_modules/typescript/lib`, sedangkan folder aktual `petanitech-seller/`.

## Bagian belum dapat dinyatakan benar

- Backend runtime, migrasi, seed, query PostgreSQL, dan endpoint bisnis belum diuji: konfigurasi `.env` lokal tidak tersedia. Startup memanggil AutoMigrate dan seed; tidak dijalankan ke database yang belum ditetapkan sebagai database uji.
- Integrasi Midtrans, RajaOngkir, layanan diagnosis, pembeli–seller, chat, checkout, upload, dan backend–ML belum diuji end-to-end.
- Tidak ditemukan suite tes aplikasi untuk Go, JavaScript/TypeScript, Flutter, ML, maupun firmware pada checkout awal.
- Firmware belum dikompilasi: `arduino-cli` dan PlatformIO tidak ditemukan di PATH; board dan versi library belum didefinisikan melalui manifest build. ESP32, LDR, relay, dan blower belum diuji fisik.
- Bundle/build sukses tidak membuktikan login, hak akses, pembayaran, sinkronisasi data, atau tampilan berjalan benar.

## Urutan tindak lanjut sebelum audit keamanan

1. Sinkronkan lockfile admin, benahi ESLint, dan perbaiki konfigurasi TypeScript seller agar perintah standar lolos.
2. Samakan versi runtime ML dengan versi model yang tervalidasi, lalu tambahkan batas input dan fixture prediksi yang diketahui hasilnya.
3. Siapkan database uji terisolasi serta konfigurasi layanan sandbox; uji alur login, produk, order, pembayaran, chat, dan IoT end-to-end.
4. Tambahkan tes regresi bermakna untuk aturan bisnis, otorisasi, dan isolasi data pengguna/seller.
5. Tetapkan toolchain firmware dan uji kegagalan koneksi saat blower aktif.
6. Lanjutkan audit keamanan. Review awal `backend/routes/api.go` menunjukkan banyak route mutasi tanpa middleware autentikasi pada tingkat router; pemeriksaan handler dan tes akses diperlukan sebelum menyimpulkan keterpaparan. `backend/cmd/api/main.go` juga mengaktifkan semua origin CORS. Temuan ini kandidat audit, bukan hasil pentest.

## Artefak pemeriksaan

Pemeriksaan memasang dependensi lokal dan menghasilkan `.next/`, `petanitech/build/web/`, `petanitech-seller/.test-export/`, serta cache Python. Flutter menyentuh tujuh file generated plugin registrant desktop; `git diff --numstat` tidak menunjukkan perubahan isi, sehingga status tersebut terkait normalisasi file. Kode aplikasi dan lockfile tidak diperbaiki pada tahap pengujian ini.
