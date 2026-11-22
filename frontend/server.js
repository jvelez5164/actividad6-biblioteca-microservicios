/** Servidor estático local sin dependencias. GitHub Pages sirve estos mismos archivos. */
const { createServer } = require('node:http');
const { readFile } = require('node:fs/promises');
const path = require('node:path');
const root = __dirname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' };
const port = Number(process.env.PORT || process.env.FRONTEND_PORT || 5173);
const allowed = new Set(['/index.html', '/app.js', '/config.js', '/styles.css', '/favicon.svg']);
createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const route = url.pathname === '/' ? '/index.html' : url.pathname;
  if (!allowed.has(route)) { res.writeHead(404).end('No encontrado'); return; }
  try {
    const file = await readFile(path.join(root, route.slice(1)));
    res.writeHead(200, { 'Content-Type': `${types[path.extname(route)]}; charset=utf-8`, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }).end(file);
  } catch { res.writeHead(404).end('No encontrado'); }
}).listen(port, '0.0.0.0', () => console.log(`[frontend] http://localhost:${port}`));
