'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '../src/index.html'), 'utf8');
const controller = fs.readFileSync(path.join(__dirname, '../src/solar/sun-dome.js'), 'utf8');

test('loads the local astronomy bundle before the solar modules', () => {
  const vendor = html.indexOf('src="vendor/astronomy.browser.min.js"');
  const adapter = html.indexOf('src="solar/sun-position.js"');
  const events = html.indexOf('src="solar/sun-events.js"');
  const view = html.indexOf('src="solar/sun-dome.js"');
  assert.ok(html.indexOf('src="settings.js"') >= 0);
  assert.ok(vendor >= 0 && vendor < adapter && adapter < events && events < view);
  assert.doesNotMatch(html, /<script[^>]+src="https?:/i);
});

test('menampilkan judul sholat utama dan posisi Matahari di kartu Matahari', () => {
  assert.match(html, /id="solar-page-title-main">Jadwal Sholat di Jakarta<\/span>/);
  assert.match(html, /class="solar-section-title">Posisi Matahari<\/h2>/);
  assert.match(controller, /Jadwal Sholat di \$\{locationLabel\}/);
  assert.doesNotMatch(html, /id="solar-page-title-sub"/);
});

test('menampilkan titik pengamatan dinamis setelah ganti kota atau memakai GPS', () => {
  assert.match(html, /id="solar-location-name">Titik pengamatan: Jakarta<\/h2>/);
  assert.match(html, /id="solar-coordinates"/);
  assert.match(html, /id="solar-location-note-copy"/);
  assert.match(controller, /Titik pengamatan: \$\{locationLabel\}/);
  assert.match(controller, /Koordinat pusat \$\{name\} digunakan sebagai titik pengamatan/);
  assert.match(html, /106\.8271° · WIB/);
  assert.match(controller, /SolarEventsUI\.zoneAbbr\(zone\(\)\)/);
});

test('provides the interactive dome, date, timeline, GPS and event panels', () => {
  for (const id of [
    'solar-dome', 'sun-marker', 'sun-path', 'solar-date', 'solar-time',
    'solar-gps', 'solar-qibla-jump', 'solar-special-days', 'solar-prayer-card'
  ]) {
    assert.match(html, new RegExp(`id="${id}"`), `missing ${id}`);
  }
  assert.match(html, /role="slider"/);
  assert.match(controller, /addEventListener\('pointerdown'/);
  assert.match(controller, /addEventListener\('pointermove'/);
  assert.match(controller, /ArrowRight/);
});

test('shares exact saved GPS coordinates between hisab and astronomy', () => {
  assert.match(controller, /gpsLocation/);
  assert.match(controller, /Lokasi GPS perangkat/);
  assert.match(controller, /saveGpsLocation/);
  assert.match(controller, /loadGpsLocation/);
  assert.doesNotMatch(controller, /citySelect\.value = ''/);
});

test('has only the top GPS control', () => {
  assert.match(html, /id="solar-gps"/);
  assert.doesNotMatch(html, /id="solar-gps-bottom"/);
  assert.doesNotMatch(controller, /solar-gps-bottom/);
});

test('includes canonical and social metadata on the unified home page', () => {
  assert.match(html, /rel="canonical" href="https:\/\/waktushalat\.github\.io\/"/);
  assert.match(html, /property="og:url" content="https:\/\/waktushalat\.github\.io\/"/);
  assert.equal(fs.existsSync(path.join(__dirname, '../src/posisi-matahari.html')), false);
});

test('excludes standalone posisi-matahari.html from the sitemap', () => {
  const sitemap = fs.readFileSync(path.join(__dirname, '../src/sitemap.xml'), 'utf8');
  assert.doesNotMatch(sitemap, /posisi-matahari\.html/);
});
