// Separa la foto de las tres botellas (ya con fondo transparente) en una webp por botella.
// Uso: node scripts/cutout.mjs assets-src/botellas.webp
import sharp from 'sharp';

const src = process.argv[2] || 'assets-src/botellas.webp';
const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const solid = (x, y) => data[(y * W + x) * 4 + 3] > 40;

// Columns with enough opaque pixels belong to a bottle (ignores faint floor shadows).
const colHas = (x) => { let n = 0; for (let y = 0; y < H; y++) if (solid(x, y)) n++; return n > H * 0.08; };
const spans = []; let start = -1;
for (let x = 0; x <= W; x++) {
  const h = x < W && colHas(x);
  if (h && start < 0) start = x;
  if (!h && start >= 0) { if (x - start > 80) spans.push([start, x]); start = -1; }
}
const names = ['blanco', 'verde', 'rojo'];
if (spans.length !== 3) throw new Error(`esperaba 3 botellas, encontré ${spans.length}: ${JSON.stringify(spans)}`);

for (const [k, [x0, x1]] of spans.entries()) {
  let y0 = H, y1 = 0;
  for (let y = 0; y < H; y++) for (let x = x0; x < x1; x++) if (solid(x, y)) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); break; }
  const out = `public/img/botella-${names[k]}.webp`;
  let img = sharp(src).extract({ left: x0, top: y0, width: x1 - x0, height: y1 - y0 + 1 }).resize({ height: 900, withoutEnlargement: true });
  // En la foto el Blanco salió café; el jugo es blanco: casi sin saturación y más claro, conservando el volumen
  if (names[k] === 'blanco') img = sharp(await img.png().toBuffer()).modulate({ saturation: 0.22, brightness: 1.75, hue: 8 }).linear(0.82, 44);
  await img.webp({ quality: 86, alphaQuality: 90 }).toFile(out);
  console.log(out, x1 - x0, 'x', y1 - y0 + 1);
}
