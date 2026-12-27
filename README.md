# Waktu Sholat

Jadwal sholat statis untuk beberapa kota di Indonesia, dengan hitung mundur dan jadwal bulanan.

## Menjalankan

Buka `index.html` langsung atau jalankan server lokal:

```powershell
python -m http.server 8000
```

Lalu buka `http://localhost:8000`.

## Pengujian

```powershell
npm test
```

## Perhitungan

`hisab.js` menggunakan parameter:

- Subuh: -20 derajat
- Isya: -18 derajat
- Terbit: -0.833 derajat
- Ihtiyat: 2 menit
- Dzuhur dan Terbit memiliki koreksi tambahan

Perhitungan saat ini dikalibrasi terutama untuk Jakarta. Hasil kota lain perlu dicocokkan dengan jadwal resmi atau masjid setempat.

## Menambah kota

Tambahkan entri kota pada objek `KOTA` di `index.html` dengan format:

```js
NamaKota: [latitude, longitude, zonaIANA, offsetUTC]
```

Contoh:

```js
Jakarta: [-6.1753, 106.8271, 'Asia/Jakarta', 7]
```

## Batas akurasi

- Daftar kota masih terbatas.
- Koreksi waktu belum disesuaikan untuk setiap kota.
- Geolocation memilih kota terdekat dari daftar yang tersedia, bukan koordinat pengguna secara langsung.
- Jadwal sebaiknya digunakan sebagai perkiraan dan diverifikasi dengan jadwal resmi setempat.
