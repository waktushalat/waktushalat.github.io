# Waktu Sholat — Posisi Matahari Add-on v2

Add-on ini menambahkan halaman astronomi Matahari dengan pengalaman interaksi yang mendekati halaman Posisi Matahari gerhana.id, tetapi menggunakan identitas visual Waktu Sholat dan implementasi SVG sendiri. Ini bukan salinan kode atau aset visual gerhana.id.

## Fitur v2

- Kubah langit SVG dengan kompas 8 arah dan cincin ketinggian.
- Putar arah pandang dengan drag mouse atau gesture horizontal pada touch screen.
- Drag Matahari sepanjang lintasan untuk mengubah waktu; waktu diinterpolasi di antara sampel lintasan.
- Navigasi tanggal, pilihan kota, GPS dengan koordinat aktual, dan mode waktu sekarang.
- Posisi Matahari: azimuth, arah kompas, altitude, dan deklinasi yang digunakan untuk perhitungan fenomena.
- Terbit, transit, terbenam, arah terbit/terbenam, panjang siang, dan tinggi Matahari saat transit.
- Bayangan Kiblat harian untuk tanggal yang dipilih.
- Hari Tanpa Bayangan, ekuinoks, solstis, dan dua peristiwa Rashdul Kiblat tahunan.
- Perhitungan di perangkat, aset library lokal, dan cache service worker untuk penggunaan offline setelah aset tersedia.
- Mesin jadwal sholat lama (`src/hisab.js`) tidak diubah.

## Teknologi

- Astronomy Engine 2.1.19 (MIT) untuk posisi Matahari, koordinat horizontal, sunrise/sunset, transit, dan peristiwa musim.
- Vanilla JavaScript + SVG + CSS; tanpa framework frontend baru dan tanpa WebGL.
- Satu codebase web yang tetap kompatibel dengan pipeline Capacitor project.

## Cara pasang

1. Buat branch kerja lokal dari repository Waktu Sholat. Jangan jalankan installer di `main`.
2. Ekstrak folder `solar-position-addon` dari ZIP ke root repository sehingga `solar-position-addon/install.js` terlihat.
3. Jalankan dari root repository:

   ```powershell
   node solar-position-addon/install.js
   npm run prepare:astronomy
   npm test
   ```

4. Preview halaman:

   ```powershell
   python -m http.server 8000 --directory src
   ```

   Buka `http://localhost:8000/posisi-matahari.html`.

5. Build aset web/Capacitor:

   ```powershell
   npm run build:capacitor
   ```

   Pipeline build menyiapkan vendor secara otomatis jika belum ada.

## Cara interaksi

- Geser area kubah ke kiri atau kanan untuk memutar kompas dan arah pandang.
- Geser marker Matahari mengikuti garis lintasan untuk mengubah jam pengamatan.
- Tombol `Utara` mengembalikan orientasi awal.
- Slider waktu di bawah kubah dapat digunakan sebagai alternatif drag.
- Gunakan `Pakai GPS` untuk memakai koordinat perangkat, bukan titik tengah kota.

## Catatan perhitungan

- Astronomy Engine menghitung posisi astronomis; ia tidak mengganti parameter hisab Subuh, Isya, Ashar, ihtiyat, atau koreksi waktu sholat yang ada.
- Waktu terbit dan terbenam menggunakan definisi apparent rise/set dari Astronomy Engine, termasuk jari-jari tampak Matahari dan refraksi atmosfer standar.
- Waktu Bayangan Kiblat harian dicari ketika azimuth Matahari berlawanan dengan bearing kiblat sehingga bayangan benda tegak mengarah ke Kaaba.
- Rashdul Kiblat pada kalender fenomena adalah peristiwa tahunan global ketika Matahari transit di atas Kaaba. Waktu ditampilkan menurut zona waktu lokasi pengamat.
- Hari Tanpa Bayangan dihitung ketika deklinasi Matahari melintasi lintang pengamat dan Matahari mencapai transit lokal; hanya relevan di wilayah tropis.
- Cuaca, refraksi aktual, elevasi horizon bangunan/pegunungan, dan ketidakrataan medan tidak dimodelkan.
- Tetap cocokkan informasi ibadah dengan jadwal resmi setempat/BMKG atau otoritas terkait.

## Aset dan lisensi

`npm run prepare:astronomy` mengunduh browser bundle Astronomy Engine dan teks lisensinya dari tag `v2.1.19` ke `src/vendor/`. Library tidak dipanggil dari CDN saat aplikasi berjalan. Lisensi MIT dipertahankan di dalam repository.

## Pengujian yang tersedia

Unit tests memeriksa konversi zona waktu, koordinat horizontal melalui adapter mock, sunrise/transit/sunset, bearing kiblat, waktu bayangan kiblat, dua lintasan Rashdul Kiblat, format tanggal, dan elemen halaman/urutan pemuatan script. Build APK dan pengujian GPS/performa pada HP Android tetap perlu dilakukan di perangkat nyata sebelum rilis.
