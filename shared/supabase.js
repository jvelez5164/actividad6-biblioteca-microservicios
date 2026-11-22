/**
 * Acceso EXCLUSIVAMENTE desde backend a la API REST de Supabase (PostgREST).
 * La clave secreta JAMÁS se entrega al navegador ni se sube al repositorio.
 * Cada servicio solo utiliza la tabla que le corresponde.
 */
const { required } = require('./config');
class StorageError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}
async function request(table, options = {}) {
  const base = required('SUPABASE_URL').replace(/\/$/, '');
  const key = required('SUPABASE_SECRET_KEY');
  const { method = 'GET', filters = '', body, select = '*', order, limit, prefer } = options;
  const url = new URL(`${base}/rest/v1/${table}`);
  if (select) url.searchParams.set('select', select);
  if (order) url.searchParams.set('order', order);
  if (limit) url.searchParams.set('limit', String(limit));
  if (filters) {
    const params = new URLSearchParams(filters);
    for (const [k, v] of params) url.searchParams.append(k, v);
  }
  let response;
  try {
    response = await fetch(url, {
      method,
      headers: {
        apikey: key,
        'Content-Type': 'application/json',
        Prefer: prefer || (method === 'GET' ? 'count=none' : 'return=representation'),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(12000),
    });
  } catch (err) {
    throw new StorageError(503, 'No hay comunicación con Supabase. Revise la URL y la conexión.', 'NETWORK');
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 409 || payload?.code === '23505') {
      throw new StorageError(409, 'El registro ya existe o entra en conflicto con otro.', payload?.code);
    }
    console.error('[Supabase]', table, response.status, payload?.code || 'ERROR');
    throw new StorageError(response.status === 401 || response.status === 403 ? 503 : 502,
      'No se pudo completar la operación en la base de datos.', payload?.code);
  }
  return payload || [];
}
module.exports = { request, StorageError };
