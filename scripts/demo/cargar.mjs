// Carga los datos de demostración en el taller del usuario de pruebas, como lo haría la app (RLS y disparadores incluidos).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const RAIZ = new URL('../../', import.meta.url);
const require = createRequire(new URL('package.json', RAIZ));
const { createClient } = require('@supabase/supabase-js');

const env = Object.fromEntries(readFileSync(new URL('.env.e2e.local', RAIZ), 'utf8')
  .split('\n').filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).trim()]; }));
// Sin tiempo real: Node 20 no trae WebSocket y aquí no hace falta.
class SinSocket { constructor() {} close() {} send() {} }
const sb = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, { auth: { persistSession: false }, realtime: { transport: SinSocket } });
const { error: eLogin } = await sb.auth.signInWithPassword({ email: env.E2E_ADMIN_EMAIL, password: env.E2E_ADMIN_PASSWORD });
if (eLogin) { console.error('LOGIN', eLogin.message); process.exit(1); }

const ops = JSON.parse(readFileSync(new URL('./ops.json', import.meta.url), 'utf8'));
const claves = (r) => Object.keys(r).sort().join(',');
let i = 0, hechos = 0;
while (i < ops.length) {
  const op = ops[i];
  if (op.op === 'insert') {
    const lote = [op.row]; let j = i + 1;
    while (j < ops.length && ops[j].op === 'insert' && ops[j].table === op.table && claves(ops[j].row) === claves(op.row)) { lote.push(ops[j].row); j++; }
    const { error } = await sb.from(op.table).insert(lote);
    if (error) { console.error(`FALLO insert ${op.table} (op ${i}):`, error.message, error.details ?? '', JSON.stringify(lote[0]).slice(0, 300)); process.exit(1); }
    hechos += lote.length; i = j;
  } else if (op.op === 'update') {
    const { error } = await sb.from(op.table).update(op.values).eq('id', op.id);
    if (error) { console.error(`FALLO update ${op.table} ${op.id} (op ${i}):`, error.message); process.exit(1); }
    hechos++; i++;
  } else if (op.op === 'rpc') {
    const { error } = await sb.rpc(op.fn, op.args);
    if (error) { console.error(`FALLO rpc ${op.fn} (op ${i}):`, error.message); process.exit(1); }
    hechos++; i++;
  }
}
console.log('OK', hechos, 'operaciones');
