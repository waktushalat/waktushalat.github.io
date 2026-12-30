const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('halaman pengaturan terpisah memuat kontrol kota dan notifikasi', () => {
  const html = fs.readFileSync('src/settings.html', 'utf8');
  const script = fs.readFileSync('src/settings-page.js', 'utf8');

  assert.match(html, /id="tema"/);
  assert.match(html, /id="kota"/);
  assert.match(html, /id="notif-subuh"/);
  assert.match(html, /id="buka-battery"/);
  assert.match(html, /bar kemajuan/);
  assert.match(html, /hemat baterai/);
  assert.match(html, /Alarm &amp; pengingat/);
  assert.match(html, /src="settings-page\.js"/);
  assert.match(script, /window\.KOTA/);
  assert.match(script, /waktuSholatNotifications\.activate/);
  assert.match(script, /gpsLocation/);
  assert.doesNotMatch(script, /Kota terdekat/);
});
