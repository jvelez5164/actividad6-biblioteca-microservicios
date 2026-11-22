/** Arranca los cuatro procesos locales. Ctrl+C detiene los cuatro. */
const { spawn } = require('node:child_process');
const path = require('node:path');
const { existsSync } = require('node:fs');
const root = path.resolve(__dirname, '..');
if (!existsSync(path.join(root, '.env'))) {
  console.error('Falta .env. Ejecute primero npm run init:env y configure Supabase.');
  process.exit(1);
}
require('../shared/config');
const vars = {
  ...process.env,
  USUARIOS_URL: process.env.USUARIOS_URL || `http://localhost:${process.env.USUARIOS_PORT || 3001}`,
  LIBROS_URL: process.env.LIBROS_URL || `http://localhost:${process.env.LIBROS_PORT || 3002}`,
};
const entries = [
  ['Usuarios', 'servicios/usuarios/server.js'],
  ['Libros', 'servicios/libros/server.js'],
  ['Préstamos', 'servicios/prestamos/server.js'],
  ['Frontend', 'frontend/server.js'],
];
const children = entries.map(([name, file]) => {
  const child = spawn(process.execPath, [file], { cwd: root, env: vars, stdio: 'inherit' });
  child.on('exit', code => { if (code !== 0 && code !== null) console.error(`${name} terminó con código ${code}.`); });
  return child;
});
console.log(`\nAbra http://localhost:${vars.FRONTEND_PORT || 5173}\n`);
let stopping = false;
function stop() {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (child.exitCode === null) child.kill('SIGTERM');
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
