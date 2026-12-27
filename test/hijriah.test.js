const test = require('node:test');
const assert = require('node:assert/strict');
const toHijriah = require('../src/hijriah');

test('mengonversi tanggal Gregorian ke Hijriah', () => {
  const cases = [
    ['2026-12-27', '18 Rajab 1448 H'],
    ['2024-03-11', '1 Ramadan 1445 H'],
    ['2025-06-07', '11 Dzulhijjah 1446 H']
  ];

  for (const [iso, expected] of cases) {
    const date = new Date(`${iso}T00:00:00Z`);
    assert.equal(toHijriah(date).label, expected);
  }
});
