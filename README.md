# Waktu Sholat

Jadwal sholat statis untuk beberapa kota di Indonesia, dengan hitung mundur dan jadwal bulanan.

## Menjalankan

Buka folder `src` lewat server lokal:

```powershell
python -m http.server 8000 --directory src
```

Lalu buka `http://localhost:8000`.

## Pengujian

```powershell
npm test
```

## Android dengan Capacitor

Project ini menggunakan satu codebase web untuk situs dan APK Android.

```powershell
npm install
npm run cap:sync
npm run android
```

- `npm run cap:sync` menyalin aset web ke `www`, lalu sinkronkan ke project Android.
- `npm run generate:icons` membuat ikon launcher Android dari `src/icon.svg`.
- `npm run android` membuka project Android di Android Studio.
- APK debug dapat dibuat dengan `android\gradlew.bat -p android assembleDebug`.
- Hasil APK berada di `android\app\build\outputs\apk\debug\app-debug.apk`.
- Membuat dan push tag `v*` secara otomatis membangun APK dan membuat GitHub Release beserta file APK.

Contoh rilis:

```powershell
git tag v1.1
git push origin v1.1
```

Local Notifications dijadwalkan oleh plugin native dan menyimpan beberapa hari ke depan. Jangan mengandalkan JavaScript yang berjalan di background untuk alarm.

Pengingat Android dijadwalkan native untuk 30 hari, diperbarui oleh WorkManager,
dan dipulihkan setelah reboot. Pengguna dapat memilih waktu sholat aktif,
pengingat sebelum waktu, alarm tepat, serta pengaturan baterai.

Sebelum rilis, tes notifikasi dan suara adzan pada beberapa HP Android asli. Widget layar utama sudah tersedia sebagai implementasi native dan perlu diuji pada beberapa ukuran launcher.

## Widget Android

Widget layar utama dibuat native di `android/app/src/main/java/id/waktushalat/app/widget`.

- Menampilkan kota, waktu sholat berikutnya, countdown, dan lima waktu wajib.
- Menghitung jadwal langsung pada perangkat dengan Kotlin.
- Diperbarui setiap 30 menit dan saat aplikasi dibuka.
- Kota dipilih dari aplikasi web/Capacitor lalu disinkronkan ke SharedPreferences native.
- Klik widget membuka aplikasi Waktu Sholat.

Widget dapat ditambahkan dari layar utama Android melalui menu widget.

## Perhitungan

`src/hisab.js` menggunakan parameter:

- Subuh: -20 derajat
- Isya: -18 derajat
- Terbit: -0.833 derajat
- Ihtiyat: 2 menit
- Dzuhur dan Terbit memiliki koreksi tambahan

Perhitungan saat ini dikalibrasi terutama untuk Jakarta. Hasil kota lain perlu dicocokkan dengan jadwal resmi atau masjid setempat.

## Menambah kota

Tambahkan entri kota pada objek `KOTA` di `src/cities.js` dengan format:

```js
NamaKota: [latitude, longitude, zonaIANA, offsetUTC]
```

Contoh:

```js
Jakarta: [-6.1753, 106.8271, 'Asia/Jakarta', 7]
```

## Verifikasi kepemilikan Google

Taruh file HTML verifikasi Google langsung di `src/` dengan nama yang diberikan Google.
Build akan menyalin seluruh isi `src/`, sehingga file tersebut otomatis masuk ke GitHub Pages.

## Halaman kota

`npm run generate:city-pages` membuat halaman SEO untuk setiap kota dari data `src/cities.js`.
`npm run build:capacitor` menjalankan generator ini sebelum menyalin aset web.

## Batas akurasi

- Daftar kota masih terbatas.
- Koreksi waktu belum disesuaikan untuk setiap kota.
- Geolocation memilih kota terdekat dari daftar yang tersedia, bukan koordinat pengguna secara langsung.
- Jadwal sebaiknya digunakan sebagai perkiraan dan diverifikasi dengan jadwal resmi setempat.

## Posisi Matahari

Halaman astronomi Matahari tersedia di `src/posisi-matahari.html`. Modul ini menggunakan Astronomy Engine 2.1.19 (MIT) untuk menghitung azimuth, altitude, terbit, transit, terbenam, lintasan harian, Bayangan Kiblat harian, Rashdul Kiblat tahunan, Hari Tanpa Bayangan, ekuinoks, dan solstis. Kubah SVG mendukung rotasi arah pandang dengan drag dan penggantian waktu dengan menyeret marker Matahari. Gunakan koordinat GPS aktual atau pilih kota.

Mesin jadwal sholat `src/hisab.js` tidak diganti. Halaman astronomi adalah modul terpisah dan aset library disimpan lokal agar tidak bergantung pada CDN ketika aplikasi berjalan.

Siapkan library browser lokal sebelum menjalankan halaman secara langsung:

```powershell
npm run prepare:astronomy
python -m http.server 8000 --directory src
```

Buka `http://localhost:8000/posisi-matahari.html`. Build Capacitor akan menyiapkan vendor secara otomatis jika belum ada.
