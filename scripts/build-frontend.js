/** Genera dist/ con direcciones HTTPS públicas inyectadas por Render. Sin secretos. */
const { readFileSync, writeFileSync, mkdirSync, copyFileSync } = require('node:fs');
const path = require('node:path');
const projectRoot = path.resolve(__dirname, '..');
const source = path.join(projectRoot, 'frontend');
const dest = path.join(projectRoot, 'dist');
const keys = ['USUARIOS_URL', 'LIBROS_URL', 'PRESTAMOS_URL'];
const urls = {};
for (const key of keys) {
  const raw = (process.env[key] || '').trim();
  if (!raw) throw new Error(`Falta ${key}. Configure la referencia al servicio en render.yaml.`);
  let url;
  try { url = new URL(raw); } catch { throw new Error(`${key} no es una URL válida.`); }
  if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error(`${key} debe ser una URL pública HTTPS sin ruta, credenciales ni parámetros.`);
  }
  urls[key.replace('_URL', '').toLowerCase()] = url.origin;
}
mkdirSync(dest, { recursive: true });
for (const file of ['index.html', 'app.js', 'styles.css', 'favicon.svg']) {
  copyFileSync(path.join(source, file), path.join(dest, file));
}
writeFileSync(path.join(dest, 'config.js'),
  '/* URLs públicas generadas en Render; nunca incluir claves privadas aquí. */\n' +
  'window.APP_CONFIG = Object.freeze(' + JSON.stringify(urls, null, 2) + ');\n',
  'utf8');
console.log('Frontend preparado para Render Static Site. URLs HTTPS públicas configuradas.');
