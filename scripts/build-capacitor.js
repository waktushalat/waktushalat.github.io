const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const sourceDir = path.join(root, 'src');
const webDir = path.join(root, 'www');

// Pastikan Astronomy Engine dan lisensinya tersedia sebagai aset lokal sebelum web assets disalin.
const astronomyBundle = path.join(sourceDir, 'vendor', 'astronomy.browser.min.js');
const astronomyLicense = path.join(sourceDir, 'vendor', 'ASTRONOMY-ENGINE-LICENSE.txt');
if (!fs.existsSync(astronomyBundle) || !fs.existsSync(astronomyLicense)) {
  const prepareScript = path.join(root, 'scripts', 'prepare-astronomy.js');
  const result = spawnSync(process.execPath, [prepareScript], { stdio: 'inherit' });
  if (result.status !== 0) throw new Error('Astronomy Engine belum tersedia. Jalankan npm run prepare:astronomy.');
}

fs.rmSync(webDir, { recursive: true, force: true });
fs.mkdirSync(webDir, { recursive: true });
fs.cpSync(sourceDir, webDir, { recursive: true });

console.log(`Copied web assets from ${sourceDir} to ${webDir}`);
