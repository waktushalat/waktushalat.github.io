const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { CITIES, generateCityPages } = require('../scripts/generate-city-pages');
const cityDataSource = fs.readFileSync('src/cities.js', 'utf8');

test('menghasilkan halaman kota dengan SEO dan sitemap', () => {
  const sourceDir = fs.mkdtempSync(path.join(os.tmpdir(), 'waktu-sholat-'));

  try {
    generateCityPages(sourceDir);

    for (const city of CITIES) {
      const html = fs.readFileSync(path.join(sourceDir, city.slug, 'index.html'), 'utf8');
      assert.match(html, new RegExp(`<title>Jadwal Sholat ${city.name} Hari Ini</title>`));
      assert.match(html, new RegExp(`href="https://waktushalat.github.io/${city.slug}/"`));
      assert.match(html, new RegExp(`<h1>Jadwal Sholat ${city.name} Hari Ini</h1>`));
      assert.doesNotMatch(html, /undefined|NaN/);
    }

    const sitemap = fs.readFileSync(path.join(sourceDir, 'sitemap.xml'), 'utf8');
    assert.match(sitemap, /https:\/\/waktushalat\.github\.io\/privacy\.html/);
    assert.match(sitemap, /https:\/\/waktushalat\.github\.io\/metode-hisab\.html/);
    for (const city of CITIES) {
      assert.match(sitemap, new RegExp(`https://waktushalat.github.io/${city.slug}/`));
    }
  } finally {
    fs.rmSync(sourceDir, { recursive: true, force: true });
  }
});

test('Jakarta menjadi kota default dan daftar kota mencakup kota utama', () => {
  assert.equal(CITIES[0].name, 'Jakarta');
  assert.ok(CITIES.length >= 25);
  assert.ok(CITIES.some(city => city.name === 'Bandung'));
  assert.ok(CITIES.some(city => city.name === 'Surabaya'));
  assert.ok(CITIES.some(city => city.name === 'Denpasar'));
  assert.ok(CITIES.some(city => city.name === 'Sorong'));
});

test('data kota tidak mendeklarasikan const global yang bentrok', () => {
  assert.doesNotMatch(cityDataSource, /^(?:const|let|var) KOTA\b/m);
  assert.match(cityDataSource, /window\.KOTA\s*=\s*CITY_DATA/);
});
