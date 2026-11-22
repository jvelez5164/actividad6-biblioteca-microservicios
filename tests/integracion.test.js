/**
 * Integración REST sin conexión real ni credenciales de Supabase:
 * el doble HTTP imita solamente los endpoints PostgREST usados por el proyecto.
 * Al desplegar hay que repetir pruebas contra el Supabase real.
 */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const net = require('node:net');
const { spawn } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const tables = { a6_usuarios: [], a6_libros: [], a6_prestamos: [] };
const counts = { a6_usuarios: 0, a6_libros: 0, a6_prestamos: 0 };
let failNextLoanInsert = false;
const send = (res, code, json) => {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(json));
};
function mockSupabase(req, res) {
  const u = new URL(req.url, 'http://localhost');
  const table = u.pathname.replace('/rest/v1/', '');
  if (!(table in tables)) return send(res, 404, { code: 'PGRST205' });
  if (req.headers.apikey !== 'test-secret') return send(res, 401, { message: 'bad apikey' });
  const filterEntries = [...u.searchParams.entries()].filter(([k]) => !['select', 'order', 'limit'].includes(k));
  const where = row => filterEntries.every(([key, val]) => {
    if (!val.startsWith('eq.')) return false;
    const expected = val.slice(3);
    return String(row[key]) === expected;
  });
  (async () => {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString()) : {};
    const rows = tables[table];
    if (req.method === 'GET') {
      let result = rows.filter(where);
      if (u.searchParams.get('order') === 'id.desc') result = result.toReversed();
      const limit = Number(u.searchParams.get('limit'));
      if (limit > 0) result = result.slice(0, limit);
      return send(res, 200, result);
    }
    if (req.method === 'POST') {
      if (table === 'a6_prestamos' && failNextLoanInsert) {
        failNextLoanInsert = false;
        return send(res, 500, { code: 'MOCK_FAIL', message: 'fallo simulado de almacenamiento' });
      }
      if (table === 'a6_usuarios' && rows.some(r => r.correo === body.correo)) {
        return send(res, 409, { code: '23505', message: 'duplicate key' });
      }
      const result = { id: ++counts[table], ...body };
      if (table === 'a6_usuarios' || table === 'a6_libros') result.creado_en = new Date().toISOString();
      if (table === 'a6_libros') result.disponible = true;
      if (table === 'a6_prestamos') {
        result.estado = 'ACTIVO';
        result.fecha_prestamo = new Date().toISOString();
      }
      rows.push(result);
      return send(res, 201, [result]);
    }
    if (req.method === 'PATCH') {
      const result = rows.filter(where);
      result.forEach(row => Object.assign(row, body));
      return send(res, 200, result);
    }
    return send(res, 405, { message: 'Método no permitido' });
  })().catch(e => send(res, 500, { message: e.message }));
}
async function availablePort() {
  const server = net.createServer();
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}
async function waitHealth(url) {
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(`${url}/health`)).ok) return; } catch {}
    await new Promise(r => setTimeout(r, 85));
  }
  throw new Error(`Servicio no inició: ${url}`);
}
const post = (url, payload) => fetch(url, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
});
const data = async response => ({ status: response.status, body: await response.json() });

test('Flujo distribuido completo: usuarios, libros y préstamos', { timeout: 60000 }, async (t) => {
  const storage = http.createServer(mockSupabase);
  await new Promise(resolve => storage.listen(0, '127.0.0.1', resolve));
  const dbUrl = `http://127.0.0.1:${storage.address().port}`;
  const [pu, pb, pl, pf] = await Promise.all(Array.from({ length: 4 }, availablePort));
  const urls = { usuarios: `http://127.0.0.1:${pu}`, libros: `http://127.0.0.1:${pb}`, prestamos: `http://127.0.0.1:${pl}`, frontend: `http://127.0.0.1:${pf}` };
  const vars = { ...process.env, SUPABASE_URL: dbUrl, SUPABASE_SECRET_KEY: 'test-secret',
    INTERNAL_API_KEY: 'test-internal-secret', USUARIOS_PORT: String(pu), LIBROS_PORT: String(pb),
    PRESTAMOS_PORT: String(pl), FRONTEND_PORT: String(pf), USUARIOS_URL: urls.usuarios,
    LIBROS_URL: urls.libros, ALLOWED_ORIGINS: urls.frontend,
  };
  const entries = [
    'servicios/usuarios/server.js', 'servicios/libros/server.js',
    'servicios/prestamos/server.js', 'frontend/server.js',
  ];
  const children = entries.map(file => spawn(process.execPath, [file], { cwd: root, env: vars, stdio: ['ignore', 'ignore', 'pipe'] }));
  t.after(async () => {
    children.forEach(child => child.kill());
    await new Promise(resolve => storage.close(resolve));
  });
  await Promise.all(['usuarios', 'libros', 'prestamos'].map(name => waitHealth(urls[name])));
  await t.test('Los tres servicios responden por separado', async () => {
    for (const name of ['usuarios', 'libros', 'prestamos']) {
      const result = await data(await fetch(`${urls[name]}/health`));
      assert.equal(result.status, 200);
      assert.equal(result.body.servicio, name);
    }
  });
  await t.test('Los tres microservicios consultan realmente la base de datos en /health/db', async () => {
    for (const name of ['usuarios', 'libros', 'prestamos']) {
      const result = await data(await fetch(`${urls[name]}/health/db`));
      assert.equal(result.status, 200);
      assert.equal(result.body.servicio, name);
      assert.equal(result.body.supabase, 'conectado');
    }
  });
  await t.test('Frontend estático sirve HTML y JavaScript', async () => {
    const homepage = await fetch(urls.frontend);
    assert.equal(homepage.status, 200);
    assert.match(await homepage.text(), /Biblioteca Distribuida/);
    assert.equal((await fetch(`${urls.frontend}/app.js`)).status, 200);
    assert.equal((await fetch(`${urls.frontend}/config.js`)).status, 200);
  });
  await t.test('Historial empieza vacío', async () => {
    const result = await data(await fetch(`${urls.prestamos}/api/prestamos`));
    assert.equal(result.body.prestamos.length, 0);
  });
  await t.test('Impide usuario con correo inválido', async () => {
    assert.equal((await post(`${urls.usuarios}/api/usuarios`, { nombre: 'Persona', correo: 'inválido' })).status, 400);
  });
  let userId;
  await t.test('Registra un usuario en su propia tabla', async () => {
    const r = await data(await post(`${urls.usuarios}/api/usuarios`, { nombre: 'María Cedeño', correo: 'maria@ejemplo.com' }));
    assert.equal(r.status, 201);
    userId = r.body.usuario.id;
    assert.equal(tables.a6_usuarios.length, 1);
  });
  await t.test('Impide correos duplicados', async () => {
    const r = await data(await post(`${urls.usuarios}/api/usuarios`, { nombre: 'Otra', correo: 'maria@ejemplo.com' }));
    assert.equal(r.status, 409);
  });
  await t.test('Consulta usuario por identificador', async () => {
    const r = await data(await fetch(`${urls.usuarios}/api/usuarios/${userId}`));
    assert.equal(r.body.usuario.nombre, 'María Cedeño');
  });
  await t.test('Rechaza libro con campos vacíos', async () => {
    assert.equal((await post(`${urls.libros}/api/libros`, { titulo: '', autor: 'Autor' })).status, 400);
  });
  let bookId;
  await t.test('Registra un libro disponible', async () => {
    const r = await data(await post(`${urls.libros}/api/libros`, { titulo: 'Redes de computadoras', autor: 'Ejemplo académico' }));
    assert.equal(r.status, 201);
    bookId = r.body.libro.id;
    assert.equal(r.body.libro.disponible, true);
  });
  await t.test('Bloquea reserva sin clave entre servicios', async () => {
    const r = await fetch(`${urls.libros}/interno/libros/${bookId}/reservar`, { method: 'PATCH' });
    assert.equal(r.status, 403);
  });
  await t.test('No presta a usuario inexistente', async () => {
    const r = await data(await post(`${urls.prestamos}/api/prestamos`, { usuario_id: 9999, libro_id: bookId }));
    assert.equal(r.status, 400);
    assert.equal(tables.a6_prestamos.length, 0);
  });
  await t.test('No presta libro inexistente', async () => {
    const r = await data(await post(`${urls.prestamos}/api/prestamos`, { usuario_id: userId, libro_id: 9999 }));
    assert.equal(r.status, 400);
  });
  await t.test('Préstamo válido reserva libro y guarda historial', async () => {
    const r = await data(await post(`${urls.prestamos}/api/prestamos`, { usuario_id: userId, libro_id: bookId }));
    assert.equal(r.status, 201);
    assert.equal(tables.a6_libros[0].disponible, false);
    assert.equal(tables.a6_prestamos[0].usuario_nombre, 'María Cedeño');
    assert.equal((await data(await fetch(`${urls.prestamos}/api/prestamos`))).body.prestamos.length, 1);
  });
  await t.test('Evita prestar un libro ocupado nuevamente', async () => {
    const r = await post(`${urls.prestamos}/api/prestamos`, { usuario_id: userId, libro_id: bookId });
    assert.equal(r.status, 409);
  });
  await t.test('Lista de libros disponibles excluye prestados', async () => {
    const r = await data(await fetch(`${urls.libros}/api/libros/disponibles`));
    assert.equal(r.body.libros.length, 0);
  });
  await t.test('Dos solicitudes concurrentes no prestan el mismo libro dos veces', async () => {
    const added = await data(await post(`${urls.libros}/api/libros`, { titulo: 'Sistemas Operativos', autor: 'Autor académico' }));
    const id = added.body.libro.id;
    const attempts = await Promise.all(Array.from({ length: 2 }, () =>
      post(`${urls.prestamos}/api/prestamos`, { usuario_id: userId, libro_id: id })));
    assert.deepEqual(attempts.map(r => r.status).sort(), [201, 409]);
    assert.equal(tables.a6_prestamos.filter(r => r.libro_id === id).length, 1);
  });
  await t.test('Si falla el guardado de préstamo, se libera la reserva del libro', async () => {
    const added = await data(await post(`${urls.libros}/api/libros`, { titulo: 'Resiliencia en sistemas', autor: 'Ejemplo' }));
    const id = added.body.libro.id;
    failNextLoanInsert = true;
    const failed = await post(`${urls.prestamos}/api/prestamos`, { usuario_id: userId, libro_id: id });
    assert.equal(failed.status, 502);
    assert.equal(tables.a6_libros.find(x => x.id === id).disponible, true);
    assert.equal(tables.a6_prestamos.filter(x => x.libro_id === id).length, 0);
  });
  await t.test('CORS solo habilita el origen configurado', async () => {
    const r = await fetch(`${urls.usuarios}/health`, { headers: { Origin: urls.frontend } });
    assert.equal(r.headers.get('access-control-allow-origin'), urls.frontend);
    const other = await fetch(`${urls.usuarios}/health`, { headers: { Origin: 'https://no-autorizado.example' } });
    assert.equal(other.headers.get('access-control-allow-origin'), null);
  });
});
