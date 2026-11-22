/** Servicio Préstamos. Consulta los otros servicios por REST, nunca sus tablas. */
const { request } = require('../../shared/supabase');
const { required } = require('../../shared/config');
const { serve, HttpError, json, readJson, positiveId, remoteJson } = require('../../shared/http');
const TABLE = 'a6_prestamos';
const select = 'id,usuario_id,libro_id,usuario_nombre,libro_titulo,fecha_prestamo,estado';
const usuariosUrl = (process.env.USUARIOS_URL || 'http://localhost:3001').replace(/\/$/, '');
const librosUrl = (process.env.LIBROS_URL || 'http://localhost:3002').replace(/\/$/, '');
const auth = () => ({ 'X-Internal-Key': required('INTERNAL_API_KEY') });

serve('prestamos', Number(process.env.PORT || process.env.PRESTAMOS_PORT || 3003), async (req, res, path) => {
  // Comprobación REAL de conexión al esquema Supabase (sin revelar datos privados).
  if (req.method === 'GET' && path === '/health/db') {
    await request(TABLE, { select: 'id', limit: 1 });
    return json(res, 200, { estado: 'ok', servicio: 'prestamos', supabase: 'conectado' });
  }
  if (path === '/api/prestamos' && req.method === 'GET') {
    const prestamos = await request(TABLE, { select, order: 'id.desc' });
    return json(res, 200, { prestamos });
  }
  if (path === '/api/prestamos' && req.method === 'POST') {
    const body = await readJson(req);
    const usuarioId = positiveId(body.usuario_id, 'usuario_id');
    const libroId = positiveId(body.libro_id, 'libro_id');

    // Primera comprobación distribuida: el usuario debe existir.
    const user = await remoteJson(`${usuariosUrl}/api/usuarios/${usuarioId}`);
    if (user.status === 404) throw new HttpError(400, 'No se puede prestar: el usuario no existe.');
    if (!user.ok) throw new HttpError(503, 'No se pudo validar al usuario.');

    // Segunda comprobación distribuida: libro existente y disponible.
    const book = await remoteJson(`${librosUrl}/api/libros/${libroId}`);
    if (book.status === 404) throw new HttpError(400, 'No se puede prestar: el libro no existe.');
    if (!book.ok) throw new HttpError(503, 'No se pudo consultar la disponibilidad del libro.');
    if (!book.data.libro?.disponible) throw new HttpError(409, 'No se puede prestar: el libro ya está prestado.');

    // La operación atómica es necesaria por posibles préstamos concurrentes.
    const reserva = await remoteJson(`${librosUrl}/interno/libros/${libroId}/reservar`, {
      method: 'PATCH', headers: auth(), body: '{}',
    });
    if (reserva.status === 409) throw new HttpError(409, 'El libro dejó de estar disponible antes de confirmar el préstamo.');
    if (!reserva.ok) throw new HttpError(503, 'No se pudo reservar el libro.');

    try {
      const prestamos = await request(TABLE, { method: 'POST', select, body: {
        usuario_id: usuarioId, libro_id: libroId,
        usuario_nombre: user.data.usuario.nombre,
        libro_titulo: book.data.libro.titulo,
      } });
      return json(res, 201, { mensaje: 'Préstamo registrado correctamente.', prestamo: prestamos[0] });
    } catch (error) {
      // Compensación básica ante fallos: devolver disponibilidad al servicio Libros.
      // Para un sistema real a gran escala se requerirían saga, reintentos e idempotencia.
      try {
        const release = await remoteJson(`${librosUrl}/interno/libros/${libroId}/liberar`, {
          method: 'PATCH', headers: auth(), body: '{}',
        });
        if (!release.ok) console.error('[COMPENSACIÓN PENDIENTE]', libroId, release.status);
      } catch (e) { console.error('[COMPENSACIÓN PENDIENTE]', libroId, e); }
      throw error;
    }
  }
  throw new HttpError(404, 'Ruta no encontrada en el servicio Préstamos.');
});
