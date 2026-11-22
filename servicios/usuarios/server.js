/** Servicio Usuarios. Única tabla autorizada en este módulo: public.a6_usuarios. */
const { request } = require('../../shared/supabase');
const { serve, HttpError, json, readJson, positiveId, textField } = require('../../shared/http');
const TABLE = 'a6_usuarios';
const select = 'id,nombre,correo,creado_en';
serve('usuarios', Number(process.env.PORT || process.env.USUARIOS_PORT || 3001), async (req, res, path) => {
  // Comprobación REAL de conexión al esquema Supabase (sin revelar datos privados).
  if (req.method === 'GET' && path === '/health/db') {
    await request(TABLE, { select: 'id', limit: 1 });
    return json(res, 200, { estado: 'ok', servicio: 'usuarios', supabase: 'conectado' });
  }
  if (path === '/api/usuarios' && req.method === 'GET') {
    const usuarios = await request(TABLE, { select, order: 'id.desc' });
    return json(res, 200, { usuarios });
  }
  if (path === '/api/usuarios' && req.method === 'POST') {
    const body = await readJson(req);
    const nombre = textField(body.nombre, 'nombre', 120);
    const correo = textField(body.correo, 'correo', 180).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) throw new HttpError(400, 'Ingrese un correo electrónico válido.');
    const usuarios = await request(TABLE, { method: 'POST', select, body: { nombre, correo } });
    return json(res, 201, { mensaje: 'Usuario registrado correctamente.', usuario: usuarios[0] });
  }
  const found = /^\/api\/usuarios\/(\d+)$/.exec(path);
  if (found && req.method === 'GET') {
    const users = await request(TABLE, { select, filters: `id=eq.${positiveId(found[1])}`, limit: 1 });
    if (!users.length) throw new HttpError(404, 'El usuario solicitado no existe.');
    return json(res, 200, { usuario: users[0] });
  }
  throw new HttpError(404, 'Ruta no encontrada en el servicio Usuarios.');
});
