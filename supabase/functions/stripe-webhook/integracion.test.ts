// Prueba del webhook ENTERO (index.ts arrancado de verdad en otro proceso): un `invoice.paid` firmado como lo firma
// Stripe, contra un Supabase simulado y con InGenio sin responder. Stripe debe recibir 200 y el aviso quedar pendiente.
// Necesita permisos de red y de ejecutar procesos; sin ellos se salta.
import { assertEquals } from 'jsr:@std/assert@1';
import { firmarAviso } from '../_shared/avisoIngenio.ts';

const puedeEjecutar = (await Deno.permissions.query({ name: 'run' })).state === 'granted'
  && (await Deno.permissions.query({ name: 'net' })).state === 'granted';

const PUERTO_WEBHOOK = 8000; // Deno.serve() sin opciones
const SECRETO_WEBHOOK = 'whsec_prueba';

Deno.test({ name: 'webhook: InGenio sin responder → 200 a Stripe y aviso pendiente en la cola', ignore: !puedeEjecutar, sanitizeResources: false, sanitizeOps: false }, async () => {
  // Supabase simulado: responde lo justo a lo que pide el webhook y apunta lo que se escribe en avisos_ingenio.
  const escrito: { metodo: string; cuerpo: Record<string, unknown> }[] = [];
  const supa = Deno.serve({ port: 0, onListen: () => {} }, async (req) => {
    const url = new URL(req.url);
    const tabla = url.pathname.replace('/rest/v1/', '');
    const objeto = (req.headers.get('accept') ?? '').includes('vnd.pgrst.object');
    const cuerpo = req.method === 'GET' ? null : await req.text();
    if (tabla === 'avisos_ingenio' && cuerpo) escrito.push({ metodo: req.method, cuerpo: JSON.parse(cuerpo) });
    if (req.method !== 'GET') return new Response(null, { status: req.method === 'POST' && !tabla.startsWith('rpc/') ? 201 : 204 });
    const fila = tabla === 'avisos_ingenio'
      ? { stripe_id: 'in_prueba', datos: escrito.find((e) => e.metodo === 'POST')?.cuerpo.datos, estado: 'pendiente', intentos: 0 }
      : { id: 'emp-1', nombre: 'Talleres Ejemplo', razon_social: 'Talleres Ejemplo SL', nif: 'B12345678', direccion_fiscal: 'Calle Mayor 1, 03201', ciudad: 'Elche', correo: 'a@b.es' };
    return Response.json(objeto ? fila : [fila]);
  });

  const ahora = Math.floor(Date.now() / 1000);
  const proceso = new Deno.Command(Deno.execPath(), {
    args: ['run', '--allow-net', '--allow-env', '--allow-read', '--no-check', new URL('./index.ts', import.meta.url).pathname],
    env: {
      DENO_NO_PACKAGE_JSON: '1',
      SUPABASE_URL: `http://127.0.0.1:${supa.addr.port}`,
      SUPABASE_SERVICE_ROLE_KEY: 'clave-servicio-prueba',
      STRIPE_WEBHOOK_SECRET: SECRETO_WEBHOOK,
      INGENIO_URL: 'http://127.0.0.1:9', // nadie escucha: conexión rechazada
      INGENIO_CLAVE_PUBLICA: 'pk_prueba',
      INGENIO_SECRETO: 'secreto-prueba',
    },
    stdout: 'piped', stderr: 'piped',
  }).spawn();

  try {
    // Esperar a que arranque.
    for (let i = 0; i < 100; i++) {
      try { await (await fetch(`http://127.0.0.1:${PUERTO_WEBHOOK}/`)).body?.cancel(); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
    }
    const evento = JSON.stringify({
      id: `evt_prueba_${ahora}`, type: 'invoice.paid',
      data: { object: {
        object: 'invoice', id: 'in_prueba', customer: 'cus_1', billing_reason: 'subscription_cycle', amount_paid: 8458,
        status_transitions: { paid_at: ahora },
        lines: { data: [{ description: 'Doonty Motor', amount: 6990, quantity: 1, period: { start: ahora, end: ahora + 30 * 86400 },
          parent: { type: 'subscription_item_details' }, taxes: [{ amount: 1468, tax_behavior: 'exclusive', taxable_amount: 6990 }] }] },
      } },
    });
    const t = Math.floor(Date.now() / 1000);
    const firma = await firmarAviso(evento, t, SECRETO_WEBHOOK); // mismo esquema que Stripe: HMAC-SHA256 de `t.cuerpo`
    const resp = await fetch(`http://127.0.0.1:${PUERTO_WEBHOOK}/`, {
      method: 'POST', body: evento, headers: { 'Stripe-Signature': `t=${t},v1=${firma}`, 'Content-Type': 'application/json' },
    });
    assertEquals(resp.status, 200);
    assertEquals(await resp.json(), { ok: true });

    // Guardado en la cola y, tras fallar el envío, marcado pendiente con el error.
    const guardado = escrito.find((e) => e.metodo === 'POST')!;
    assertEquals(guardado.cuerpo.stripe_id, 'in_prueba');
    assertEquals((guardado.cuerpo.datos as { total_cobrado: number }).total_cobrado, 84.58);
    const marcado = escrito.find((e) => e.metodo === 'PATCH')!;
    assertEquals(marcado.cuerpo.estado, 'pendiente');
    assertEquals(marcado.cuerpo.intentos, 1);
    assertEquals(String(marcado.cuerpo.ultimo_error).startsWith('Sin conexión con InGenio'), true);
  } finally {
    proceso.kill();
    await proceso.output().catch(() => {});
    await supa.shutdown();
  }
});
