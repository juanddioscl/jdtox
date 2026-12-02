// Ilustraciones de los programas (generadas con IA en Figma sobre fondo blanco) → webp sin fondo.
// Uso: node scripts/programs.mjs
import sharp from 'sharp';
import { cutWhite } from './white-bg.mjs';

for (const name of ['mentoria', 'exito']) {
  const { data, info } = await sharp(`assets-src/prog-${name}.png`).resize(720).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // Los billetes tienen zonas casi blancas: en la corona el umbral es más estricto
  await cutWhite(data, info.width, info.height, `public/img/prog-${name}.webp`, name === 'exito' ? { limit: 235, chroma: 12 } : {});
}
