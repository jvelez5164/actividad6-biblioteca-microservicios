/** Crea un .env privado con secreto interno aleatorio (nunca se sube a GitHub). */
const { randomBytes } = require('node:crypto');
const { existsSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const target = path.resolve(__dirname, '..', '.env');
if (existsSync(target)) {
  console.log('Ya existe .env; no se sobrescribió ni se modificaron credenciales.');
  process.exit(0);
}
const key = randomBytes(32).toString('hex');
const content = `# PRIVADO: no publicar ni compartir este archivo.\nSUPABASE_URL=https://REEMPLAZAR.supabase.co\nSUPABASE_SECRET_KEY=REEMPLAZAR_CON_sb_secret_DE_SUPABASE\nINTERNAL_API_KEY=${key}\nUSUARIOS_PORT=3001\nLIBROS_PORT=3002\nPRESTAMOS_PORT=3003\nFRONTEND_PORT=5173\nUSUARIOS_URL=http://localhost:3001\nLIBROS_URL=http://localhost:3002\nALLOWED_ORIGINS=http://localhost:5173\n`;
writeFileSync(target, content, { flag: 'wx', mode: 0o600 });
console.log('Archivo .env creado. Complete SUPABASE_URL y SUPABASE_SECRET_KEY antes de iniciar.');
