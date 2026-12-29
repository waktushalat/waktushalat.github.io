#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const VENDOR_DIR = path.join(ROOT, 'src', 'vendor');
const VERSION = '2.1.19';
const BASE = `https://raw.githubusercontent.com/cosinekitty/astronomy/v${VERSION}`;
const FILES = [
  {
    name: 'astronomy.browser.min.js',
    url: `${BASE}/source/js/astronomy.browser.min.js`,
    minBytes: 50000
  },
  {
    name: 'ASTRONOMY-ENGINE-LICENSE.txt',
    url: `${BASE}/LICENSE`,
    minBytes: 900
  }
];

async function main() {
  fs.mkdirSync(VENDOR_DIR, { recursive: true });
  for (const file of FILES) {
    const destination = path.join(VENDOR_DIR, file.name);
    if (fs.existsSync(destination) && !process.argv.includes('--force')) {
      const existingBytes = fs.statSync(destination).size;
      if (existingBytes >= file.minBytes) {
        process.stdout.write(`Using existing ${file.name} (${existingBytes} bytes)\n`);
        continue;
      }
    }

    process.stdout.write(`Downloading ${file.name} from Astronomy Engine ${VERSION}…\n`);
    const response = await fetch(file.url, {
      headers: { 'User-Agent': 'WaktuSholat-Solar-Position-Installer' },
      signal: AbortSignal.timeout(30000)
    });
    if (!response.ok) {
      throw new Error(`Download failed for ${file.name}: HTTP ${response.status}`);
    }
    const body = Buffer.from(await response.arrayBuffer());
    if (body.length < file.minBytes) {
      throw new Error(`Downloaded ${file.name} is unexpectedly small (${body.length} bytes).`);
    }
    fs.writeFileSync(destination, body);
    process.stdout.write(`Saved ${destination} (${body.length} bytes)\n`);
  }
  process.stdout.write(`Astronomy Engine ${VERSION} is ready.\n`);
}

main().catch(error => {
  process.stderr.write(`${error.stack || error.message}\n`);
  process.exitCode = 1;
});
