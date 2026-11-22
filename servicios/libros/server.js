/** Servicio Libros. Reserva condicional atómica mediante PATCH filtrado en PostgreSQL. */
const { request } = require('../../shared/supabase');
const { serve, HttpError, json, readJson, positiveId, textField, requireInternal } = require('../../shared/http');
const TABLE = 'a6_libros';
const select = 'id,titulo,autor,disponible,creado_en';
serve('libros', Number(process.env.PORT || process.env.LIBROS_PORT || 3002), async (req, res, path) => {
  // Comprobación REAL de conexión al esquema Supabase (sin revelar datos privados).
  if (req.method === 'GET' && path === '/health/db') {
    await request(TABLE, { select: 'id', limit: 1 });
    return json(res, 200, { estado: 'ok', servicio: 'libros', supabase: 'conectado' });
  }
  if (req.method === 'GET' && (path === '/api/libros' || path === '/api/libros/disponibles')) {
    const libros = await request(TABLE, { select, order: 'id.desc', filters: path.endsWith('/disponibles') ? 'disponible=eq.true' : '' });
    return json(res, 200, { libros });
  }
  if (path === '/api/libros' && req.method === 'POST') {
    const body = await readJson(req);
    const titulo = textField(body.titulo, 'título', 180);
    const autor = textField(body.autor, 'autor', 140);
    const libros = await request(TABLE, { method: 'POST', select, body: { titulo, autor } });
    return json(res, 201, { mensaje: 'Libro registrado correctamente.', libro: libros[0] });
  }
  const found = /^\/api\/libros\/(\d+)$/.exec(path);
  if (found && req.method === 'GET') {
    const libros = await request(TABLE, { select, filters: `id=eq.${positiveId(found[1])}`, limit: 1 });
    if (!libros.length) throw new HttpError(404, 'El libro solicitado no existe.');
    return json(res, 200, { libro: libros[0] });
  }
  const action = /^\/interno\/libros\/(\d+)\/(reservar|liberar)$/.exec(path);
  if (action && req.method === 'PATCH') {
    requireInternal(req);
    const id = positiveId(action[1]);
    const reservando = action[2] === 'reservar';
    // Filtro disponible=eq.true impide prestar simultáneamente el mismo ejemplar.
    const libros = await request(TABLE, {
      method: 'PATCH', select,
      filters: `id=eq.${id}&disponible=eq.${reservando ? 'true' : 'false'}`,
      body: { disponible: !reservando },
    });
    if (!libros.length) throw new HttpError(409, reservando
      ? 'El libro no existe o ya se encuentra prestado.'
      : 'El libro no existe o ya estaba disponible.');
    return json(res, 200, { mensaje: reservando ? 'Libro reservado.' : 'Reserva liberada.', libro: libros[0] });
  }
  throw new HttpError(404, 'Ruta no encontrada en el servicio Libros.');
});
