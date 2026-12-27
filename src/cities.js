const CITY_DATA = Object.freeze({
  Jakarta: [-6.1753, 106.8271, 'Asia/Jakarta', 7],
  Cilacap: [-7.7279, 109.0090, 'Asia/Jakarta', 7],
  'Banda Aceh': [5.5483, 95.3238, 'Asia/Jakarta', 7],
  Makassar: [-5.1477, 119.4327, 'Asia/Makassar', 8],
  Jayapura: [-2.5337, 140.7181, 'Asia/Jayapura', 9],
  Bandung: [-6.9175, 107.6191, 'Asia/Jakarta', 7],
  Semarang: [-6.9667, 110.4167, 'Asia/Jakarta', 7],
  Surabaya: [-7.2575, 112.7521, 'Asia/Jakarta', 7],
  Yogyakarta: [-7.7956, 110.3695, 'Asia/Jakarta', 7],
  Malang: [-7.9826, 112.6308, 'Asia/Jakarta', 7],
  Medan: [3.5952, 98.6722, 'Asia/Jakarta', 7],
  Padang: [-0.9471, 100.4172, 'Asia/Jakarta', 7],
  Pekanbaru: [0.5071, 101.4478, 'Asia/Jakarta', 7],
  Palembang: [-2.9761, 104.7754, 'Asia/Jakarta', 7],
  Bengkulu: [-3.7928, 102.2608, 'Asia/Jakarta', 7],
  'Bandar Lampung': [-5.45, 105.2667, 'Asia/Jakarta', 7],
  Denpasar: [-8.65, 115.2167, 'Asia/Makassar', 8],
  Mataram: [-8.5833, 116.1167, 'Asia/Makassar', 8],
  Kupang: [-10.1772, 123.6070, 'Asia/Makassar', 8],
  Pontianak: [-0.0263, 109.3425, 'Asia/Pontianak', 7],
  Banjarmasin: [-3.3194, 114.5908, 'Asia/Makassar', 8],
  Samarinda: [-0.5022, 117.1536, 'Asia/Makassar', 8],
  Balikpapan: [-1.2675, 116.8289, 'Asia/Makassar', 8],
  Manado: [1.4748, 124.8421, 'Asia/Makassar', 8],
  Ambon: [-3.6954, 128.1814, 'Asia/Jayapura', 9],
  Sorong: [-0.8833, 131.25, 'Asia/Jayapura', 9]
});

if (typeof window !== 'undefined') window.KOTA = CITY_DATA;
if (typeof module !== 'undefined') module.exports = CITY_DATA;
