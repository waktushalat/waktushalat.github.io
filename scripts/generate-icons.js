const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'src', 'icon.svg');
const resDir = path.join(root, 'android', 'app', 'src', 'main', 'res');
const sizes = [
  { density: 'mdpi', launcher: 48, foreground: 108 },
  { density: 'hdpi', launcher: 72, foreground: 162 },
  { density: 'xhdpi', launcher: 96, foreground: 216 },
  { density: 'xxhdpi', launcher: 144, foreground: 324 },
  { density: 'xxxhdpi', launcher: 192, foreground: 432 }
];

async function generate() {
  const svg = fs.readFileSync(source);
  // Adaptive icon sudah punya latar sendiri: foreground hanya bulan sabit
  const foreground = Buffer.from(svg.toString().replace(/<rect width="192" height="192" rx="32"[^>]*\/>/, ''));

  for (const size of sizes) {
    const directory = path.join(resDir, `mipmap-${size.density}`);
    fs.mkdirSync(directory, { recursive: true });

    await sharp(svg)
      .resize(size.launcher, size.launcher)
      .png()
      .toFile(path.join(directory, 'ic_launcher.png'));

    await sharp(svg)
      .resize(size.launcher, size.launcher)
      .png()
      .toFile(path.join(directory, 'ic_launcher_round.png'));

    await sharp(foreground)
      .resize(size.foreground, size.foreground)
      .png()
      .toFile(path.join(directory, 'ic_launcher_foreground.png'));
  }

  console.log(`Generated launcher icons for ${sizes.length} Android densities`);
}

generate().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
