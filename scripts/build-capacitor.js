const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const sourceDir = path.join(root, 'src');
const webDir = path.join(root, 'www');
const assets = [
  'index.html',
  'hisab.js',
  'notifications.js',
  'manifest.webmanifest',
  'icon.svg',
  'sw.js'
];

fs.rmSync(webDir, { recursive: true, force: true });
fs.mkdirSync(webDir, { recursive: true });

for (const asset of assets) {
  fs.copyFileSync(path.join(sourceDir, asset), path.join(webDir, asset));
}

fs.copyFileSync(
  path.join(root, 'node_modules', '@capacitor', 'local-notifications', 'dist', 'plugin.js'),
  path.join(webDir, 'local-notifications.js')
);

console.log(`Copied ${assets.length + 1} web assets to ${webDir}`);
