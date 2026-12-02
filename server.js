// Servidor local sin dependencias: sirve public/ y las funciones de api/ igual que Vercel.
// En producción no se usa; Vercel ejecuta api/*.js directamente.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

try { process.loadEnvFile('.env'); } catch { console.log('Sin .env: pagos y avisos en modo de prueba (solo consola).'); }
process.env.SITE_URL ||= 'http://localhost:3000';

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC = join(import.meta.dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.txt': 'text/plain', '.xml': 'application/xml', '.ico': 'image/x-icon' };
const { headers: [{ headers: securityHeaders }] } = JSON.parse(await readFile('vercel.json', 'utf8'));
// En local no hay HTTPS: quitamos upgrade-insecure-requests y HSTS.
const localHeaders = Object.fromEntries(securityHeaders
  .filter((h) => h.key !== 'Strict-Transport-Security')
  .map((h) => [h.key, h.value.replace('; upgrade-insecure-requests', '')]));

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  try {
    if (url.pathname.startsWith('/api/')) {
      const name = url.pathname.slice(5).replace(/[^a-z]/g, '');
      const mod = await import(`./api/${name}.js`).catch(() => null);
      const handler = mod?.[req.method];
      if (!handler) { res.writeHead(404).end('not found'); return; }
      const chunks = [];
      for await (const c of req) chunks.push(c);
      const request = new Request(url, {
        method: req.method,
        headers: { ...req.headers, 'x-forwarded-for': req.socket.remoteAddress },
        body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks),
      });
      const response = await handler(request);
      res.writeHead(response.status, { ...localHeaders, ...Object.fromEntries(response.headers) });
      res.end(Buffer.from(await response.arrayBuffer()));
      return;
    }
    let path = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '');
    if (path === '' || path.endsWith('/') || path.endsWith('\\')) path += 'index.html';
    const file = join(PUBLIC, path);
    if (!file.startsWith(PUBLIC)) { res.writeHead(403).end(); return; }
    const data = await readFile(file).catch(() => null);
    if (!data) {
      res.writeHead(404, { ...localHeaders, 'Content-Type': TYPES['.html'] }).end(await readFile(join(PUBLIC, '404.html')));
      return;
    }
    res.writeHead(200, { ...localHeaders, 'Content-Type': TYPES[extname(file)] || 'application/octet-stream' }).end(data);
  } catch (err) {
    console.error(err);
    res.writeHead(500).end('error');
  }
}).listen(PORT, () => console.log(`JDTox en http://localhost:${PORT}`));
