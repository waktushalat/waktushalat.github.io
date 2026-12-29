const fs = require('node:fs');
const path = require('node:path');
const KOTA = require('../src/cities');

const slugify = name => name.toLowerCase().replace(/\s+/g, '-');
const CITIES = Object.entries(KOTA).map(([name, [lat, lon, , offset]]) => ({
  name,
  slug: slugify(name),
  lat,
  lon,
  offset
}));

function cityPage(city) {
  const canonical = `https://waktushalat.github.io/${city.slug}/`;
  const description = `Jadwal sholat ${city.name} hari ini, imsakiyah, countdown, dan jadwal bulanan.`;
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: `Jadwal Sholat ${city.name}`,
    url: canonical,
    description,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'Web, Android',
    inLanguage: 'id-ID',
    areaServed: {
      '@type': 'City',
      name: city.name,
      geo: {
        '@type': 'GeoCoordinates',
        latitude: city.lat,
        longitude: city.lon
      }
    }
  };

  return `<!doctype html><html lang="id"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Jadwal Sholat ${city.name} Hari Ini</title>
<meta name="description" content="${description}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="geo.region" content="ID">
<meta name="geo.placename" content="${city.name}, Indonesia">
<meta name="geo.position" content="${city.lat};${city.lon}">
<meta name="ICBM" content="${city.lat}, ${city.lon}">
<link rel="canonical" href="${canonical}">
<link rel="alternate" hreflang="id" href="${canonical}">
<link rel="alternate" hreflang="x-default" href="${canonical}">
<meta property="og:type" content="website">
<meta property="og:locale" content="id_ID">
<meta property="og:title" content="Jadwal Sholat ${city.name} Hari Ini">
<meta property="og:description" content="${description}">
<meta property="og:url" content="${canonical}">
<meta property="og:site_name" content="Waktu Sholat">
<meta property="og:image" content="https://waktushalat.github.io/og.png">
<link rel="icon" href="../icon.svg" type="image/svg+xml">
<script type="application/ld+json">${JSON.stringify(schema)}</script>
<style>
:root{--bg:#eef3f6;--fg:#10283a;--soft:#587084;--line:#c5d4de;--mark:#0b6b78}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,sans-serif}
main{max-width:640px;margin:auto;padding:24px 16px}
h1,h2{line-height:1.3}h1{font-size:1.7rem}h2{font-size:1.1rem}
#countdown{font-size:clamp(3rem,17vw,6rem);font-weight:200;font-variant-numeric:tabular-nums}
dl div{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px solid var(--line)}
dd{margin:0}.scroll{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:.85rem}
td,th{padding:6px;border-bottom:1px solid var(--line);text-align:right}
p,li{color:var(--soft)}
</style><link rel="stylesheet" href="../style.css"></head><body data-city="${city.name}">
<main>
<header class="app-header"><img src="../icon.svg" alt=""><div><strong>Waktu Sholat</strong><span>Jadwal sholat Indonesia</span></div></header>
<h1>Jadwal Sholat ${city.name} Hari Ini</h1>
<p>Jadwal sholat ${city.name} untuk hari ini, imsakiyah, countdown, dan jadwal bulanan.</p>
<section class="countdown-panel">
<h2 id="next-prayer">Menuju waktu sholat berikutnya di ${city.name}</h2>
<div id="countdown" aria-live="polite">--:--:--</div>
</section>
<section class="schedule-panel">
<dl id="today"></dl>
</section>
<section class="monthly-panel">
<h2 id="month">Jadwal bulanan</h2>
<div class="scroll"><table id="monthly"></table></div>
<p id="hijriah-date" class="seo-copy"></p>
</section>
<section class="content-panel">
<h2>Jadwal sholat ${city.name} dengan parameter Kemenag</h2>
<p>Jadwal dihitung menggunakan parameter Kemenag dengan sudut Subuh 20 derajat dan Isya 18 derajat. Hasil merupakan perkiraan dan sebaiknya dicocokkan dengan jadwal resmi atau masjid setempat.</p>
<h2>Lokasi ${city.name}</h2>
<p>Koordinat perkiraan: ${city.lat}, ${city.lon}. Kota terdekat dipilih dari daftar kota yang tersedia.</p>
</section>
<p><a href="../">Kembali ke jadwal sholat semua kota</a> · <a href="../metode-hisab.html">Metode hisab</a> · <a href="../privacy.html">Kebijakan privasi</a></p>
<p id="status" role="status"></p>
</main>
<script src="../cities.js"></script>
<script src="../hijriah.js"></script>
<script src="../hisab.js"></script>
<script src="../settings.js"></script>
<script src="../city-page.js"></script>
</body></html>`;
}

function generateSitemap(sourceDir) {
  const urls = [
    { loc: 'https://waktushalat.github.io/', priority: '1.0' },
    { loc: 'https://waktushalat.github.io/privacy.html', priority: '0.3' },
    { loc: 'https://waktushalat.github.io/metode-hisab.html', priority: '0.6' },
    { loc: 'https://waktushalat.github.io/posisi-matahari.html', priority: '0.7' },
    ...CITIES.map(city => ({
      loc: `https://waktushalat.github.io/${city.slug}/`,
      priority: '0.8'
    }))
  ];
  const lastmod = new Date().toISOString().slice(0, 10);
  const body = urls.map(url =>
    `  <url>\n    <loc>${url.loc}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>daily</changefreq>\n    <priority>${url.priority}</priority>\n  </url>`
  ).join('\n');
  fs.writeFileSync(
    path.join(sourceDir, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`
  );
}

function generateCityPages(sourceDir) {
  for (const city of CITIES) {
    const directory = path.join(sourceDir, city.slug);
    fs.mkdirSync(directory, { recursive: true });
    fs.writeFileSync(path.join(directory, 'index.html'), cityPage(city));
  }
  generateSitemap(sourceDir);
}

if (require.main === module) {
  generateCityPages(path.resolve(__dirname, '..', 'src'));
  console.log(`Generated ${CITIES.length} city pages`);
}

module.exports = { CITIES, generateCityPages };
