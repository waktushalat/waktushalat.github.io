const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('halaman utama memiliki fallback hero dan gaya bersama', () => {
  const html = fs.readFileSync('src/index.html', 'utf8');
  const css = fs.readFileSync('src/style.css', 'utf8');

  assert.match(html, /<h2 id="judul">Menuju waktu sholat berikutnya<\/h2>/);
  assert.match(html, /<div id="sisa"[^>]*>--:--:--<\/div>/);
  assert.match(html, /<span id="hero-city">Jakarta<\/span>/);
  assert.match(html, /<link rel="stylesheet" href="style\.css">/);
  assert.match(html, /id="pengaturan"/);
  assert.match(html, /id="tema"/);
  assert.match(html, /src="settings\.js"/);
  assert.match(html, /id="buka-alarm"/);
  assert.match(html, /id="matikan-notifikasi"/);
  assert.match(html, /id="notif-detail"/);
  assert.match(html, /id="notif-subuh"/);
  assert.match(html, /id="notif-before"/);
  assert.match(html, /id="buka-battery"/);
  assert.match(css, /--hero:linear-gradient/);
  assert.match(css, /\.countdown-panel:before/);
});
