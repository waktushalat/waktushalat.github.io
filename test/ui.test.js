const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

test('halaman utama memiliki fallback hero dan gaya bersama', () => {
  const html = fs.readFileSync('src/index.html', 'utf8');
  const css = fs.readFileSync('src/style.css', 'utf8');
  const gradle = fs.readFileSync('android/app/build.gradle', 'utf8');

  assert.match(html, /<h2 id="judul">Menuju waktu sholat berikutnya<\/h2>/);
  assert.match(html, /<div id="sisa"[^>]*>--:--:--<\/div>/);
  assert.match(html, /<span id="hero-city">Jakarta<\/span>/);
  assert.match(html, /<link rel="stylesheet" href="style\.css">/);
  assert.match(html, /href="settings\.html"/);
  assert.doesNotMatch(html, /id="pengaturan"/);
  assert.match(css, /--hero:linear-gradient/);
  assert.match(css, /\.countdown-panel:before/);
  assert.match(html, /Unduh Android · APK/);
  assert.match(html, /releases\/latest/);
  assert.match(html, /Versi 1\.1/);
  assert.match(html, /Update 31 Desember 2026/);
  assert.doesNotMatch(html, /<details class="android-update-details"/);
  assert.match(gradle, /versionCode 2/);
  assert.match(gradle, /versionName "1\.1"/);
});

test('workflow Android membuat GitHub Release untuk tag versi', () => {
  const workflow = fs.readFileSync('.github/workflows/build-android.yml', 'utf8');

  assert.match(workflow, /tags:/);
  assert.match(workflow, /'v\*'/);
  assert.match(workflow, /contents: write/);
  assert.match(workflow, /softprops\/action-gh-release@v2/);
  assert.match(workflow, /generate_release_notes: true/);
  assert.match(workflow, /waktu-sholat-\$\{\{ github\.ref_name \}\}\.apk/);
});
