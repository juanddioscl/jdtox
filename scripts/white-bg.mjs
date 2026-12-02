// Quita el fondo blanco de una imagen (RGBA en crudo) y devuelve el objeto recortado como webp.
// Fondo = blanco/gris neutro conectado con el borde. Borde encogido 1 px, suavizado y sin halo blanco.
import sharp from 'sharp';

export async function cutWhite(px, w, h, out, { limit = 105, chroma = 30 } = {}) {
  const white = (i) => { const r = px[i * 4], g = px[i * 4 + 1], b = px[i * 4 + 2]; return Math.max(r, g, b) - Math.min(r, g, b) < chroma ? Math.min(r, g, b) : 0; };
  const bg = new Uint8Array(w * h);
  const stack = [];
  for (let x = 0; x < w; x++) stack.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) stack.push(y * w, y * w + w - 1);
  while (stack.length) {
    const i = stack.pop();
    if (bg[i] || white(i) < limit) continue;
    bg[i] = 1;
    const x = i % w;
    if (x > 0) stack.push(i - 1);
    if (x < w - 1) stack.push(i + 1);
    if (i >= w) stack.push(i - w);
    if (i < w * (h - 1)) stack.push(i + w);
  }
  const er = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let m = 255;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const xx = x + dx, yy = y + dy;
      m = Math.min(m, xx < 0 || yy < 0 || xx >= w || yy >= h || bg[yy * w + xx] ? 0 : 255);
    }
    er[y * w + x] = m;
  }
  const a = await sharp(er, { raw: { width: w, height: h, channels: 1 } }).blur(0.7).extractChannel(0).raw().toBuffer(); // 1 canal: sharp devuelve más si no se pide
  let minX = w, minY = h, maxX = 0, maxY = 0;
  for (let i = 0; i < w * h; i++) {
    const al = a[i] / 255;
    px[i * 4 + 3] = a[i];
    if (a[i] < 8) continue;
    // Descontaminación del color contra el fondo blanco
    if (al < 1) for (let c = 0; c < 3; c++) px[i * 4 + c] = Math.max(0, Math.min(255, Math.round((px[i * 4 + c] - (1 - al) * 255) / al)));
    const x = i % w, y = (i / w) | 0;
    if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  await sharp(px, { raw: { width: w, height: h, channels: 4 } })
    .extract({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 })
    .webp({ quality: 88, alphaQuality: 92 }).toFile(out);
  console.log(out, maxX - minX + 1, 'x', maxY - minY + 1);
}
