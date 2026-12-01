import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const production = process.argv.includes('--production');
const mock = process.argv.includes('--mock');
const live = process.argv.includes('--live');
if ([production, mock, live].filter(Boolean).length !== 1) throw new Error('Choose exactly one mode: --mock, --live or --production');
const portArg = process.argv.find(arg => arg.startsWith('--port='));
const port = Number(portArg?.slice(7) || (production ? 4174 : live ? 4175 : 4173));
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Invalid port');
const publicRoot = path.join(root, production ? 'dist' : 'public');
await stat(path.join(publicRoot, 'index.html')).catch(() => { throw new Error('No site found. Run npm run build before npm run preview.'); });
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8' };

const server = http.createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow, noarchive');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  if (!['GET', 'HEAD'].includes(req.method)) { res.writeHead(405).end(); return; }
  // Reject DNS rebinding hosts; every preview mode is exclusively loopback.
  if (!['127.0.0.1', 'localhost', '[::1]'].includes((req.headers.host || '').replace(/:\d+$/, ''))) { res.writeHead(403).end(); return; }
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    if (pathname.includes('\\') || pathname.includes('\0') || pathname.split('/').includes('..')) { res.writeHead(404).end(); return; }
    let filename;
    if (pathname.startsWith('/__dev/')) {
      const mockFiles = new Set(['/__dev/mock-api.js', '/__dev/mock-fixtures.js']);
      if (!mock || !mockFiles.has(pathname)) { res.writeHead(404).end(); return; }
      filename = path.join(root, 'dev', path.basename(pathname));
    } else {
      filename = path.resolve(publicRoot, `.${pathname === '/' ? '/index.html' : pathname}`);
      const relative = path.relative(publicRoot, filename);
      if (relative.startsWith('..') || path.isAbsolute(relative)) { res.writeHead(404).end(); return; }
    }
    let content = await readFile(filename);
    if (!production && filename === path.join(publicRoot, 'index.html')) {
      content = Buffer.from(content.toString().replace('<head>', `<head>\n  <meta name="rsvp-development" content="${mock ? 'mock' : 'live'}">`));
    }
    res.setHeader('Content-Type', types[path.extname(filename)] || 'application/octet-stream');
    res.writeHead(200).end(req.method === 'HEAD' ? undefined : content);
  } catch { res.writeHead(404).end('Not found'); }
});
server.listen(port, '127.0.0.1', () => console.log(`${mock ? 'Fictional mock preview' : live ? 'Live API preview' : 'Production preview'}: http://127.0.0.1:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
