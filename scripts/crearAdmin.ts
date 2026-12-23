/* npm run admin [-- --local]: crea la cuenta del panel /admin en D1 o, si el usuario ya existe, le cambia la contraseña.
   La contraseña se pide aquí y solo viaja su huella. */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import readline from 'node:readline';
import { Writable } from 'node:stream';
import { ROOT } from './content/lib';
import { hashPassword } from '../worker/clave';

let hidden = false;
const output = new Writable({ write(chunk, _enc, done) { if (!hidden) process.stdout.write(chunk); done(); } });
const rl = readline.createInterface({ input: process.stdin, output, terminal: !!process.stdin.isTTY });
rl.on('SIGINT', () => process.exit(130));
const lines = rl[Symbol.asyncIterator]();
async function ask(text: string, secret = false) {
  process.stdout.write(text);
  hidden = secret;
  const { value } = await lines.next();
  hidden = false;
  if (secret) process.stdout.write('\n');
  return String(value ?? '');
}
const stop = (msg: string): never => { console.error(msg); process.exit(1); };

const user = (await ask('Usuario: ')).trim().toLowerCase();
if (!/^[a-z0-9._-]{3,30}$/.test(user)) stop('El usuario debe tener de 3 a 30 letras sin tilde, números, punto o guion.');
const password = await ask('Contraseña (mínimo 12 caracteres, no se ve al escribir): ', true);
if (password.length < 12 || password.length > 128) stop('La contraseña debe tener entre 12 y 128 caracteres.');
if (await ask('Repite la contraseña: ', true) !== password) stop('Las contraseñas no coinciden.');
rl.close();

/* usuario y huella solo contienen caracteres seguros (comprobado arriba): no hay nada que escapar */
const sql = `INSERT INTO administradores (usuario, clave) VALUES ('${user}', '${await hashPassword(password)}')
  ON CONFLICT (usuario) DO UPDATE SET clave = excluded.clave, actualizado_en = strftime('%Y-%m-%dT%H:%M:%SZ', 'now');
  DELETE FROM sesiones WHERE admin_id = (SELECT id FROM administradores WHERE usuario = '${user}');`;
const where = process.argv.includes('--local') ? '--local' : '--remote';
const r = spawnSync(process.execPath, [path.join(ROOT, 'node_modules/wrangler/bin/wrangler.js'), 'd1', 'execute', 'belve-pedidos', where, '--yes', '--command', sql],
  { cwd: ROOT, encoding: 'utf8', env: { ...process.env, WRANGLER_HIDE_BANNER: 'true' } });
if (r.status !== 0) stop(`No se pudo guardar la cuenta.\n${r.stdout}\n${r.stderr}`);
console.log(`Cuenta «${user}» guardada en D1 (${where === '--local' ? 'local' : 'producción'}). Entra en /admin.`);
