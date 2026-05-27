// Regenerates favicon.png and all PWA icon sizes from scratch/logo.svg.
// Run with: node scratch/generate_icons.mjs
//
// Output:
//   public/favicon.png        (512x512, also used as social preview)
//   public/icons/icon-XXxXX.png  for the manifest-required sizes
//
// Sharp does the SVG → PNG raster step at high quality.

import sharp from 'sharp';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..');
const SVG_PATH = resolve(ROOT, 'scratch/logo.svg');
const FAVICON_OUT = resolve(ROOT, 'public/favicon.png');
const ICONS_DIR = resolve(ROOT, 'public/icons');

const PWA_SIZES = [72, 96, 128, 144, 152, 192, 384, 512];

async function main() {
  const svg = await readFile(SVG_PATH);

  await mkdir(ICONS_DIR, { recursive: true });

  // Favicon (also serves as the social preview image)
  await sharp(svg)
    .resize(512, 512)
    .png({ compressionLevel: 9 })
    .toFile(FAVICON_OUT);
  console.log('✓ favicon.png');

  for (const size of PWA_SIZES) {
    const out = resolve(ICONS_DIR, `icon-${size}x${size}.png`);
    await sharp(svg)
      .resize(size, size)
      .png({ compressionLevel: 9 })
      .toFile(out);
    console.log(`✓ icon-${size}x${size}.png`);
  }

  console.log('\nAll icons regenerated from scratch/logo.svg');
}

main().catch((err) => {
  console.error('Icon generation failed:', err);
  process.exit(1);
});
