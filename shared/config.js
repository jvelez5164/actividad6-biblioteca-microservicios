/** Carga .env solo en desarrollo. En Render se usan variables del Dashboard. */
const path = require('node:path');
const fs = require('node:fs');
const local = path.resolve(__dirname, '..', '.env');
if (fs.existsSync(local) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(local);
}
function required(name) {
  const value = (process.env[name] || '').trim();
  if (!value || value.startsWith('REEMPLAZAR') || value === 'SE_GENERA_AUTOMATICAMENTE_AL_INICIALIZAR') {
    throw new Error(`Falta configurar ${name}. Consulte README.md y el archivo .env.`);
  }
  return value;
}
module.exports = { required };
