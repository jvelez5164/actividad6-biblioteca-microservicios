/** Utilidades HTTP comunes. Cada microservicio inicia su propio servidor. */
const http = require('node:http');
const { timingSafeEqual } = require('node:crypto');
const { required } = require('./config');

class HttpError extends Error {
  constructor(status, message) { super(message); this.name = 'HttpError'; this.status = status; }
}
function json(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(JSON.stringify(payload));
}
function cors(req, res) {
  const allowed = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173').split(',').map(x => x.trim());
  const origin = req.headers.origin;
  if (allowed.includes('*')) res.setHeader('Access-Control-Allow-Origin', '*');
  else if (origin && allowed.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Internal-Key');
}
async function readJson(req) {
  if (!String(req.headers['content-type'] || '').toLowerCase().includes('application/json')) {
    throw new HttpError(415, 'Debe enviar Content-Type: application/json.');
  }
  let body = '';
  for await (const chunk of req) {
    body += chunk;
    if (Buffer.byteLength(body) > 32768) throw new HttpError(413, 'La solicitud supera el tamaño permitido.');
  }
  try {
    const value = JSON.parse(body);
    if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error('Se requiere un objeto JSON');
    return value;
  } catch { throw new HttpError(400, 'El cuerpo debe contener un objeto JSON válido.'); }
}
function positiveId(raw, nombre = 'identificador') {
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n <= 0 || String(raw).trim() !== String(n)) {
    throw new HttpError(400, `El ${nombre} debe ser un número entero positivo.`);
  }
  return n;
}
function textField(raw, name, max = 120) {
  if (typeof raw !== 'string' || !raw.trim()) throw new HttpError(400, `El campo ${name} es obligatorio.`);
  const value = raw.trim().replace(/\s+/g, ' ');
  if (value.length > max) throw new HttpError(400, `El campo ${name} admite máximo ${max} caracteres.`);
  return value;
}
/** Restringe operaciones internas: solo el servicio Préstamos posee la clave. */
function requireInternal(req) {
  const expected = Buffer.from(required('INTERNAL_API_KEY'));
  const received = Buffer.from(req.headers['x-internal-key'] || '');
  if (!expected.length || expected.length !== received.length || !timingSafeEqual(expected, received)) {
    throw new HttpError(403, 'Operación reservada a la comunicación entre microservicios.');
  }
}
function serve(name, port, handler) {
  const server = http.createServer(async (req, res) => {
    cors(req, res);
    if (req.method === 'OPTIONS') return res.writeHead(204).end();
    try {
      const pathname = new URL(req.url, 'http://localhost').pathname;
      if (pathname === '/health' && req.method === 'GET') return json(res, 200, { estado: 'ok', servicio: name });
      await handler(req, res, pathname);
    } catch (error) {
      const status = Number(error.status) || 500;
      if (status >= 500) console.error(`[${name}]`, error);
      json(res, status, { error: status >= 500 && !(error instanceof HttpError) && !error.code
        ? 'Error interno del servicio.' : error.message });
    }
  });
  server.listen(port, '0.0.0.0', () => console.log(`[${name}] escuchando en puerto ${port}`));
  return server;
}
async function remoteJson(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...options.headers },
      signal: AbortSignal.timeout(90000),
    });
  } catch { throw new HttpError(503, 'No fue posible comunicarse con otro microservicio. Compruebe que esté activo.'); }
  const data = await response.json().catch(() => ({}));
  return { status: response.status, ok: response.ok, data };
}
module.exports = { HttpError, json, readJson, positiveId, textField, requireInternal, serve, remoteJson };
