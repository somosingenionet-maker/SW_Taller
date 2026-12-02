// Reintenta los avisos de cobro a InGenio Admin que quedaron pendientes (InGenio no respondía cuando llegó el cobro).
// Lo dispara un cron cada hora (pg_cron → pg_net), sin usuario: se autoriza con el secreto compartido (x-cron-secret),
// como presupuesto-recordatorios. Los «rechazados» (InGenio respondió 400) no se tocan: hay algo que corregir primero.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { configIngenio } from '../_shared/avisoIngenio.ts';
import { depsSupabase, intentarEnvio, type FilaAviso } from '../_shared/avisoIngenioCola.ts';
import { initSentry, conSentry } from '../_shared/sentry.ts';

initSentry('avisos-ingenio');

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const CRON_SHARED_SECRET = Deno.env.get('CRON_SHARED_SECRET')!;
const MAX_POR_EJECUCION = 50;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(conSentry(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Método no soportado' }, 405);
  if (req.headers.get('x-cron-secret') !== CRON_SHARED_SECRET) return json({ error: 'No autorizado' }, 401);

  const cfg = configIngenio();
  if (!cfg) {
    console.log('aviso a InGenio desactivado (faltan INGENIO_URL, INGENIO_CLAVE_PUBLICA o INGENIO_SECRETO): no se reintenta nada');
    return json({ desactivado: true });
  }

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const { data, error } = await admin.from('avisos_ingenio')
    .select('stripe_id, datos, estado, intentos')
    .eq('estado', 'pendiente')
    .order('creado_en', { ascending: true })
    .limit(MAX_POR_EJECUCION);
  if (error) throw new Error(`avisos_ingenio: ${error.message}`);

  const deps = depsSupabase(admin, cfg);
  const resultados: { stripe_id: string; estado: string }[] = [];
  for (const fila of (data ?? []) as FilaAviso[]) {
    resultados.push({ stripe_id: fila.stripe_id, estado: await intentarEnvio(fila, deps) });
  }
  return json({ pendientes: resultados.length, resultados });
}, {})); // sin CORS: solo lo llama el cron
