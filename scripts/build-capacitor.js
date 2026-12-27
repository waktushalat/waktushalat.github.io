const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const sourceDir = path.join(root, 'src');
const webDir = path.join(root, 'www');

fs.rmSync(webDir, { recursive: true, force: true });
fs.mkdirSync(webDir, { recursive: true });
fs.cpSync(sourceDir, webDir, { recursive: true });

fs.copyFileSync(
  path.join(root, 'node_modules', '@capacitor', 'local-notifications', 'dist', 'plugin.js'),
  path.join(webDir, 'local-notifications.js')
);

console.log(`Copied web assets from ${sourceDir} to ${webDir}`);
