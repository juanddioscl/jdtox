// Corta la hoja de ingredientes (cuadrícula 4x4 sobre fondo blanco) en webp con transparencia.
// Uso: node scripts/ingredients.mjs assets-src/ingredientes.png
import sharp from 'sharp';
import { cutWhite } from './white-bg.mjs';

const NAMES = ['limon', 'jengibre', 'pina', 'manzana', 'apio', 'pepino', 'espinaca', 'fresa', 'remolacha', 'leche-almendras', 'banano', 'avena', 'canela', 'almendras', 'menta', 'lima'];
const src = process.argv[2] || 'assets-src/ingredientes.png';
const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const cw = W / 4, ch = H / 4;

for (const [k, name] of NAMES.entries()) {
  const x0 = Math.round((k % 4) * cw), y0 = Math.round(Math.floor(k / 4) * ch);
  const w = Math.round(cw), h = Math.round(ch);
  const px = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) data.copy(px, y * w * 4, ((y0 + y) * W + x0) * 4, ((y0 + y) * W + x0 + w) * 4);
  // La leche es blanca: se protege con un umbral más alto y menos tolerancia de color
  const milk = name === 'leche-almendras';
  await cutWhite(px, w, h, `public/img/ing/${name}.webp`, milk ? { limit: 250, chroma: 18 } : {});
}
