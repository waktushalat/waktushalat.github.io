#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const addonRoot = __dirname;
const payloadRoot = path.join(addonRoot, 'payload');
const repoRoot = path.resolve(process.argv[2] || process.cwd());

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

function read(relativePath) {
  const file = path.join(repoRoot, relativePath);
  if (!fs.existsSync(file)) fail(`File tidak ditemukan: ${relativePath}. Jalankan installer dari root repository.`);
  return { file, content: fs.readFileSync(file, 'utf8') };
}

function write(relativePath, content) {
  const file = path.join(repoRoot, relativePath);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

function copyPayloadDirectory(source, destination) {
  if (!fs.existsSync(source)) return;
  fs.cpSync(source, destination, { recursive: true, force: true });
}

function addHomeShortcut() {
  const { file, content } = read('src/index.html');
  if (content.includes('class="solar-shortcut"')) return;
  const anchor = '</header>';
  const index = content.indexOf(anchor);
  if (index < 0) fail('Tidak menemukan </header> pada src/index.html. Tambahkan tautan halaman Posisi Matahari secara manual.');
  const shortcut = `</header>\n<nav class="solar-shortcut" aria-label="Fitur astronomi"><a href="posisi-matahari.html">☼ Posisi Matahari</a><span>Lihat arah dan lintasan Matahari berdasarkan lokasi</span></nav>`;
  fs.writeFileSync(file, content.replace(anchor, shortcut), 'utf8');
}

function updateHomeStyles() {
  const { file, content } = read('src/style.css');
  if (content.includes('.solar-shortcut{')) return;
  const addition = `\n\n/* Shortcut to the solar astronomy page */\n.solar-shortcut{display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin:14px 0 4px;padding:12px 14px;border:1px solid var(--border);border-radius:14px;background:var(--surface)}\n.solar-shortcut a{color:var(--primary-text);font-weight:700;text-decoration:none;font-size:13px}\n.solar-shortcut a:hover{text-decoration:underline}\n.solar-shortcut span{color:var(--text-3);font-size:11px}\n`;
  fs.writeFileSync(file, content + addition, 'utf8');
}

function updateServiceWorker() {
  const { file, content } = read('src/sw.js');
  const required = [
    "  './posisi-matahari.html',",
    "  './posisi-matahari.css',",
    "  './solar/sun-position.js',",
    "  './solar/sun-events.js',",
    "  './solar/sun-dome.js',",
    "  './vendor/astronomy.browser.min.js',",
    "  './vendor/ASTRONOMY-ENGINE-LICENSE.txt',"
  ];
  const hasMissingAssets = required.some(asset => !content.includes(asset));
  let updated = hasMissingAssets
    ? content.replace(/const CACHE = ['"]waktu-sholat-v(\d+)['"];?/, (_, version) => `const CACHE = 'waktu-sholat-v${Number(version) + 1}';`)
    : content;
  for (const asset of required) {
    if (!updated.includes(asset)) {
      const marker = "  './city-page.js',";
      if (!updated.includes(marker)) fail('Tidak menemukan daftar aset pada src/sw.js. Tambahkan aset solar secara manual.');
      updated = updated.replace(marker, `${marker}\n${asset}`);
    }
  }
  fs.writeFileSync(file, updated, 'utf8');
}


function backupFile(relativePath) {
  const file = path.join(repoRoot, relativePath);
  if (!fs.existsSync(file)) return;
  const backup = path.join(repoRoot, '.solar-position-backup', relativePath);
  if (fs.existsSync(backup)) return;
  fs.mkdirSync(path.dirname(backup), { recursive: true });
  fs.copyFileSync(file, backup);
}

function updateBuildScript() {
  const { file, content } = read('scripts/build-capacitor.js');
  if (content.includes('astronomyBundle') && content.includes('astronomyLicense')) return;
  if (content.includes('astronomyBundle')) {
    const upgraded = content
      .replace(
        "const astronomyBundle = path.join(sourceDir, 'vendor', 'astronomy.browser.min.js');\nif (!fs.existsSync(astronomyBundle)) {",
        "const astronomyBundle = path.join(sourceDir, 'vendor', 'astronomy.browser.min.js');\nconst astronomyLicense = path.join(sourceDir, 'vendor', 'ASTRONOMY-ENGINE-LICENSE.txt');\nif (!fs.existsSync(astronomyBundle) || !fs.existsSync(astronomyLicense)) {"
      );
    fs.writeFileSync(file, upgraded, 'utf8');
    return;
  }
  const pathImport = "const path = require('node:path');";
  const webDirLine = "const webDir = path.join(root, 'www');";
  if (!content.includes(pathImport) || !content.includes(webDirLine)) {
    fail('Struktur scripts/build-capacitor.js berbeda dari versi yang dikenali. Tidak ditimpa; tambahkan langkah persiapan vendor secara manual.');
  }
  let updated = content.replace(pathImport, `${pathImport}\nconst { spawnSync } = require('node:child_process');`);
  const prepareBlock = `${webDirLine}\n\n// Pastikan Astronomy Engine dan lisensinya tersedia sebagai aset lokal sebelum web assets disalin.\nconst astronomyBundle = path.join(sourceDir, 'vendor', 'astronomy.browser.min.js');\nconst astronomyLicense = path.join(sourceDir, 'vendor', 'ASTRONOMY-ENGINE-LICENSE.txt');\nif (!fs.existsSync(astronomyBundle) || !fs.existsSync(astronomyLicense)) {\n  const prepareScript = path.join(root, 'scripts', 'prepare-astronomy.js');\n  const result = spawnSync(process.execPath, [prepareScript], { stdio: 'inherit' });\n  if (result.status !== 0) throw new Error('Astronomy Engine belum tersedia. Jalankan npm run prepare:astronomy.');\n}`;
  updated = updated.replace(webDirLine, prepareBlock);
  fs.writeFileSync(file, updated, 'utf8');
}

function updateGitignore() {
  const file = path.join(repoRoot, '.gitignore');
  if (!fs.existsSync(file)) return;
  const content = fs.readFileSync(file, 'utf8');
  if (content.split(/\r?\n/).includes('.solar-position-backup/')) return;
  fs.writeFileSync(file, `${content.replace(/\s*$/, '')}\n.solar-position-backup/\n`, 'utf8');
}

function updatePackageScripts() {
  const { file, content } = read('package.json');
  const pkg = JSON.parse(content);
  pkg.scripts = pkg.scripts || {};
  pkg.scripts['prepare:astronomy'] = 'node scripts/prepare-astronomy.js';
  fs.writeFileSync(file, `${JSON.stringify(pkg, null, 2)}\n`, 'utf8');
}

function updateReadme() {
  const { file, content } = read('README.md');
  const marker = '## Posisi Matahari';
  const section = `${marker}\n\nHalaman astronomi Matahari tersedia di \`src/posisi-matahari.html\`. Modul ini menggunakan Astronomy Engine 2.1.19 (MIT) untuk menghitung azimuth, altitude, terbit, transit, terbenam, lintasan harian, Bayangan Kiblat harian, Rashdul Kiblat tahunan, Hari Tanpa Bayangan, ekuinoks, dan solstis. Kubah SVG mendukung rotasi arah pandang dengan drag dan penggantian waktu dengan menyeret marker Matahari. Gunakan koordinat GPS aktual atau pilih kota.\n\nMesin jadwal sholat \`src/hisab.js\` tidak diganti. Halaman astronomi adalah modul terpisah dan aset library disimpan lokal agar tidak bergantung pada CDN ketika aplikasi berjalan.\n\nSiapkan library browser lokal sebelum menjalankan halaman secara langsung:\n\n\`\`\`powershell\nnpm run prepare:astronomy\npython -m http.server 8000 --directory src\n\`\`\`\n\nBuka \`http://localhost:8000/posisi-matahari.html\`. Build Capacitor akan menyiapkan vendor secara otomatis jika belum ada.\n`;
  const existingStart = content.indexOf(marker);
  if (existingStart >= 0) {
    const nextHeading = content.indexOf('\n## ', existingStart + marker.length);
    const updated = nextHeading >= 0
      ? `${content.slice(0, existingStart)}${section}${content.slice(nextHeading + 1)}`
      : `${content.slice(0, existingStart)}${section}`;
    fs.writeFileSync(file, updated.endsWith('\n') ? updated : `${updated}\n`, 'utf8');
  } else {
    fs.writeFileSync(file, `${content.replace(/\s*$/, '')}\n\n${section}`, 'utf8');
  }
}

function main() {
  const packagePath = path.join(repoRoot, 'package.json');
  const sourceIndex = path.join(repoRoot, 'src', 'index.html');
  if (!fs.existsSync(packagePath) || !fs.existsSync(sourceIndex)) {
    fail(`Repository Waktu Sholat tidak ditemukan di ${repoRoot}. Gunakan: node solar-position-addon/install.js <path-repository>`);
  }

  const existingFiles = [
    'src/index.html', 'src/style.css', 'src/sw.js',
    'src/posisi-matahari.html', 'src/posisi-matahari.css',
    'src/solar/sun-position.js', 'src/solar/sun-events.js', 'src/solar/sun-dome.js',
    'src/vendor/astronomy.browser.min.js', 'src/vendor/ASTRONOMY-ENGINE-LICENSE.txt',
    'scripts/build-capacitor.js', 'scripts/prepare-astronomy.js',
    'package.json', 'README.md', '.gitignore',
    'test/sun-position.test.js', 'test/sun-events.test.js'
  ];
  for (const relativePath of existingFiles) backupFile(relativePath);

  copyPayloadDirectory(path.join(payloadRoot, 'src'), path.join(repoRoot, 'src'));
  copyPayloadDirectory(path.join(payloadRoot, 'scripts'), path.join(repoRoot, 'scripts'));
  copyPayloadDirectory(path.join(payloadRoot, 'test'), path.join(repoRoot, 'test'));

  addHomeShortcut();
  updateHomeStyles();
  updateServiceWorker();
  updateBuildScript();
  updateGitignore();
  updatePackageScripts();
  updateReadme();

  process.stdout.write('Add-on Posisi Matahari berhasil dipasang ke working copy.\n');
  process.stdout.write('Langkah berikutnya: npm run prepare:astronomy && npm test\n');
  process.stdout.write('Backup file awal tersimpan di .solar-position-backup/.\n');
  process.stdout.write('File yang dimodifikasi hanya pada working copy; belum ada push atau deploy ke GitHub.\n');
}

main();
