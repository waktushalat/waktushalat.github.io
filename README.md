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

Local Notifications dijadwalkan oleh plugin native dan menyimpan beberapa hari ke depan. Jangan mengandalkan JavaScript yang berjalan di background untuk alarm.

Sebelum rilis, tes notifikasi dan suara adzan pada beberapa HP Android asli. Widget layar utama belum disertakan dan membutuhkan implementasi native terpisah.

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
