// Aviso «tu prueba gratuita termina pronto» — lo dispara un cron diario (pg_cron → pg_net), sin
// usuario: se autoriza con el secreto compartido (x-cron-secret), igual que limpiar-empresas.
// Manda un único correo a los administradores de cada taller en prueba al que le quedan ≤ 60 h.
// `{"simular": true}` solo devuelve a quién se avisaría, sin enviar ni escribir nada.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { initSentry, conSentry, Sentry } from '../_shared/sentry.ts';
import { CORREO_VALIDO } from '../_shared/correo.ts';
import { construirCorreo, HORAS_ANTES, tocaAvisar, type CuentaPrueba } from './logic.ts';

initSentry('aviso-fin-prueba');

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')!;
const CRON_SHARED_SECRET = Deno.env.get('CRON_SHARED_SECRET')!;
const RESEND_FROM_EMAIL = Deno.env.get('RESEND_FROM_EMAIL') ?? 'onboarding@resend.dev';
const APP_URL = Deno.env.get('APP_URL') ?? 'https://motor.doonty.com';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function enviarCorreo(destinatario: string, asunto: string, html: string): Promise<void> {
  const resp = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: `Doonty Motor <${RESEND_FROM_EMAIL}>`, to: [destinatario], subject: asunto, html, reply_to: 'send@doonty.com' }),
  });
  if (!resp.ok) throw new Error(`Resend ${resp.status}: ${await resp.text()}`);
}

Deno.serve(conSentry(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Método no soportado' }, 405);
  if (req.headers.get('x-cron-secret') !== CRON_SHARED_SECRET) return json({ error: 'No autorizado' }, 401);

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* cuerpo vacío: válido para el cron */ }
  const simular = body.simular === true;

  const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);
  const ahora = new Date();
  const limite = new Date(ahora.getTime() + HORAS_ANTES * 3_600_000).toISOString();

  const { data, error } = await admin.from('empresas')
    .select('id, nombre, estado_suscripcion, stripe_subscription_id, acceso_hasta, aviso_fin_prueba_en, activo')
    .eq('estado_suscripcion', 'prueba').is('aviso_fin_prueba_en', null)
    .gt('acceso_hasta', ahora.toISOString()).lte('acceso_hasta', limite)
    .limit(200);
  if (error) throw new Error(`empresas: ${error.message}`);

  const resultados: { empresa: string; nombre: string; ok: boolean; detalle: string }[] = [];
  for (const cuenta of (data ?? []) as CuentaPrueba[]) {
    if (!tocaAvisar(cuenta, ahora)) continue;
    const registrar = (ok: boolean, detalle: string) => resultados.push({ empresa: cuenta.id, nombre: cuenta.nombre, ok, detalle });
    try {
      const { data: perfiles, error: pErr } = await admin.from('perfiles').select('email').eq('empresa_id', cuenta.id).eq('rol', 'admin').eq('activo', true);
      if (pErr) throw new Error(pErr.message);
      const correos = [...new Set((perfiles ?? []).map((p) => String(p.email ?? '').trim()).filter((c) => CORREO_VALIDO.test(c)))];
      if (correos.length === 0) { registrar(false, 'ningún administrador con correo válido'); continue; }
      if (simular) { registrar(true, `simulado; se avisaría a ${correos.length} administrador(es)`); continue; }

      const { asunto, html } = construirCorreo(cuenta, APP_URL);
      let enviados = 0;
      let ultimoError = '';
      for (const c of correos) {
        try { await enviarCorreo(c, asunto, html); enviados++; } catch (e) { ultimoError = e instanceof Error ? e.message : String(e); }
      }
      if (enviados === 0) throw new Error(`no se pudo enviar a ningún administrador: ${ultimoError}`);
      // Se anota solo tras un envío aceptado; `is null` evita repetirlo si dos ejecuciones coinciden.
      const { error: uErr } = await admin.from('empresas').update({ aviso_fin_prueba_en: ahora.toISOString() }).eq('id', cuenta.id).is('aviso_fin_prueba_en', null);
      if (uErr) throw new Error(`aviso enviado pero no anotado: ${uErr.message}`);
      registrar(true, `enviado a ${enviados} administrador(es)`);
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : String(e);
      Sentry.captureException(e instanceof Error ? e : new Error(mensaje));
      registrar(false, mensaje);
    }
  }

  return json({ simular, avisos: resultados.filter((r) => r.ok).length, resultados });
}, {}));
