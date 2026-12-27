const KOTA = Object.freeze({
  Jakarta: [-6.1753, 106.8271, 'Asia/Jakarta', 7],
  Cilacap: [-7.7279, 109.0090, 'Asia/Jakarta', 7],
  'Banda Aceh': [5.5483, 95.3238, 'Asia/Jakarta', 7],
  Makassar: [-5.1477, 119.4327, 'Asia/Makassar', 8],
  Jayapura: [-2.5337, 140.7181, 'Asia/Jayapura', 9]
});

if (typeof window !== 'undefined') window.KOTA = KOTA;
if (typeof module !== 'undefined') module.exports = KOTA;
