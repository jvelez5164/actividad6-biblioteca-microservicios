/**
 * URLs PÚBLICAS de los tres backends (no son secretos).
 * En Render o GitHub Pages, cambiar localhost por la URL pública de cada servicio.
 * NUNCA colocar aquí SUPABASE_SECRET_KEY ni INTERNAL_API_KEY.
 */
window.APP_CONFIG = Object.freeze({
  usuarios: 'http://localhost:3001',
  libros: 'http://localhost:3002',
  prestamos: 'http://localhost:3003',
});
