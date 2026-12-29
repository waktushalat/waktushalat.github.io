const test = require('node:test');
const assert = require('node:assert/strict');
const hitung = require('../src/hisab');

test('menghasilkan jadwal Jakarta dengan format waktu yang valid', () => {
  const jadwal = hitung(2026, 12, 27, -6.1753, 106.8271, 7);

  assert.deepEqual(jadwal, {
    Imsak: '04:05',
    Subuh: '04:16',
    Terbit: '05:36',
    Dhuha: '06:05',
    Dzuhur: '11:57',
    Ashar: '15:23',
    Maghrib: '18:12',
    Isya: '19:27'
  });
});

test('menghasilkan semua waktu untuk akhir bulan dan tahun kabisat', () => {
  const akhirBulan = hitung(2026, 2, 28, -6.1753, 106.8271, 7);
  const tahunKabisat = hitung(2024, 2, 29, -6.1753, 106.8271, 7);

  for (const jadwal of [akhirBulan, tahunKabisat]) {
    assert.equal(Object.keys(jadwal).length, 8);
    for (const waktu of Object.values(jadwal)) {
      assert.match(waktu, /^(?:[01]\d|2[0-3]):[0-5]\d$/);
    }
  }
});

test('menolak parameter tanggal dan koordinat yang tidak valid', () => {
  assert.throws(() => hitung(2027, 2, 30, -6.1753, 106.8271, 7), /tanggal/i);
  assert.throws(() => hitung(2026, 12, 27, 91, 106.8271, 7), /rentang/i);
  assert.throws(() => hitung(2026, 12, 27, -6.1753, 181, 7), /rentang/i);
});
