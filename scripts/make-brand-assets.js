// @ts-check
/**
 * Generates favicons and the default social share image from the logo PNGs.
 * Run once (and again if the logo changes): node scripts/make-brand-assets.js
 * Output goes to src/assets/static/ and is committed. Replace with REA's own
 * artwork when an SVG logo and brand share image are supplied.
 */
import sharp from 'sharp';
import { writeFile } from 'node:fs/promises';

const OUT = 'src/assets/static';
const onDark = 'src/assets/brand/logo-on-dark.png';
const onLight = 'src/assets/brand/logo-on-light.png';

/** Fit the (190×200) logo into a square tile of `size` px with padding. */
async function squareIcon(src, size, bg) {
  const inner = Math.round(size * 0.82);
  const logo = await sharp(src).resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).toBuffer();
  return sharp({ create: { width: size, height: size, channels: 4, background: bg } })
    .composite([{ input: logo, gravity: 'center' }])
    .png()
    .toBuffer();
}

/** Minimal .ico container holding one PNG image. */
function ico(png, size) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(1, 4);
  const entry = Buffer.alloc(16);
  entry.writeUInt8(size >= 256 ? 0 : size, 0);
  entry.writeUInt8(size >= 256 ? 0 : size, 1);
  entry.writeUInt8(0, 2);
  entry.writeUInt8(0, 3);
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(png.length, 8);
  entry.writeUInt32LE(22, 12);
  return Buffer.concat([header, entry, png]);
}

const transparent = { r: 0, g: 0, b: 0, alpha: 0 };
await writeFile(`${OUT}/favicon.ico`, ico(await squareIcon(onLight, 32, transparent), 32));
await writeFile(`${OUT}/favicon.png`, await squareIcon(onLight, 192, transparent));
await writeFile(`${OUT}/apple-touch-icon.png`, await squareIcon(onDark, 180, { r: 5, g: 7, b: 10, alpha: 1 }));

// Default share image, 1200×630: dark background, ripple rings, logo and name.
const rings = [90, 140, 190, 240, 290, 340]
  .map((r, i) => `<circle cx="240" cy="315" r="${r}" fill="none" stroke="url(#g)" stroke-width="2" opacity="${(0.9 - i * 0.13).toFixed(2)}"/>`)
  .join('');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#03ef62"/><stop offset=".5" stop-color="#2896ff"/><stop offset="1" stop-color="#9470ff"/></linearGradient>
    <linearGradient id="t" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#03ef62"/><stop offset=".35" stop-color="#00d6aa"/><stop offset=".7" stop-color="#2896ff"/><stop offset="1" stop-color="#9470ff"/></linearGradient>
    <radialGradient id="glow" cx=".85" cy=".1" r=".6"><stop offset="0" stop-color="#1d2370"/><stop offset="1" stop-color="#05070a" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="1200" height="630" fill="#05070a"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  ${rings}
  <text x="560" y="245" font-family="Inter, Helvetica, Arial, sans-serif" font-size="24" font-weight="800" letter-spacing="6" fill="#b8c2cc">RIPPLE EFFECT AFRICA</text>
  <text x="560" y="320" font-family="Inter, Helvetica, Arial, sans-serif" font-size="46" font-weight="800" fill="#ffffff">Developing the leaders</text>
  <text x="560" y="382" font-family="Inter, Helvetica, Arial, sans-serif" font-size="46" font-weight="800" fill="#ffffff">shaping <tspan fill="url(#t)">Africa’s future.</tspan></text>
</svg>`;
const logo = await sharp(onDark).toBuffer();
await sharp(Buffer.from(svg))
  .composite([{ input: logo, left: 240 - 95, top: 315 - 100 }])
  .png({ compressionLevel: 9 })
  .toFile(`${OUT}/og-default.png`);

console.log('Brand assets written to', OUT);
