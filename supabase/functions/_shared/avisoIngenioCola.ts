// Cola de avisos a InGenio Admin (tabla `avisos_ingenio`). Cada cobro se guarda ANTES de intentar el envío: si InGenio
// no responde, queda «pendiente» y lo reintenta la función `avisos-ingenio` (cron cada hora). Repetir un aviso es
// seguro: InGenio no duplica (la llave es `stripe_id`).
//
// Nada de aquí lanza: un fallo avisando a InGenio nunca puede hacer fallar el webhook de Stripe.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { configIngenio, enviarAvisoIngenio, type ConfigIngenio, type DatosCobro, type ResultadoEnvio } from './avisoIngenio.ts';
import { enviarAvisoPlataforma } from './avisoPlataforma.ts';

/** A partir de estos intentos fallidos seguidos se avisa a Daniel (una vez) de que algo va mal. */
export const INTENTOS_PARA_AVISAR = 6;

export type EstadoAviso = 'pendiente' | 'hecho' | 'rechazado';
export interface FilaAviso { stripe_id: string; datos: DatosCobro; estado: EstadoAviso; intentos: number }

/** Lo que la cola necesita de fuera (base de datos, red, correo). Se inyecta para poder probarla sin nada de eso. */
export interface DepsCola {
  /** Guarda el aviso si no existía (si existía, no lo toca) y devuelve la fila tal como queda. */
  guardar(datos: DatosCobro, empresaId: string | null): Promise<FilaAviso>;
  actualizar(stripeId: string, cambios: Record<string, unknown>): Promise<void>;
  enviar(datos: DatosCobro): Promise<ResultadoEnvio>;
  avisarDaniel(datos: DatosCobro, detalle: string): Promise<void>;
}

/** Intenta enviar una fila de la cola y deja apuntado el resultado. Devuelve el estado final. Nunca lanza. */
export async function intentarEnvio(fila: FilaAviso, deps: DepsCola): Promise<EstadoAviso> {
  try {
    if (fila.estado !== 'pendiente') return fila.estado;
    const r = await deps.enviar(fila.datos);
    const intentos = fila.intentos + 1;
    const ahora = new Date().toISOString();
    if (r.resultado === 'hecho') {
      await deps.actualizar(fila.stripe_id, { estado: 'hecho', intentos, ultimo_error: null, respuesta: r.respuesta, hecho_en: ahora, actualizado_en: ahora });
      console.log(JSON.stringify({ avisoIngenio: fila.stripe_id, estado: 'hecho', respuesta: r.respuesta?.estado ?? null }));
      return 'hecho';
    }
    const estado: EstadoAviso = r.resultado === 'rechazado' ? 'rechazado' : 'pendiente';
    await deps.actualizar(fila.stripe_id, { estado, intentos, ultimo_error: r.detalle, actualizado_en: ahora });
    console.error(JSON.stringify({ avisoIngenio: fila.stripe_id, estado, intentos, error: r.detalle }));
    if (estado === 'rechazado' || intentos === INTENTOS_PARA_AVISAR) await deps.avisarDaniel(fila.datos, r.detalle);
    return estado;
  } catch (e) {
    console.error('Aviso a InGenio: fallo inesperado', fila.stripe_id, e instanceof Error ? e.message : e);
    return 'pendiente';
  }
}

/**
 * Lo que hace el webhook tras procesar un cobro: guardar el aviso en la cola y enviarlo ya. Si faltan los secretos,
 * se guarda igualmente (para enviarlo cuando estén puestos) y se apunta «aviso a InGenio desactivado». Nunca lanza.
 */
export async function avisarCobro(datos: DatosCobro, empresaId: string | null, deps: DepsCola, cfg: ConfigIngenio | null): Promise<EstadoAviso | 'desactivado'> {
  let fila: FilaAviso;
  try {
    fila = await deps.guardar(datos, empresaId);
  } catch (e) {
    // Sin cola no hay reintento: al menos se intenta enviar una vez.
    console.error('Aviso a InGenio: no se pudo guardar en la cola', datos.stripe_id, e instanceof Error ? e.message : e);
    fila = { stripe_id: datos.stripe_id, datos, estado: 'pendiente', intentos: 0 };
  }
  if (!cfg) {
    console.log(JSON.stringify({ avisoIngenio: datos.stripe_id, estado: 'aviso a InGenio desactivado (faltan INGENIO_URL, INGENIO_CLAVE_PUBLICA o INGENIO_SECRETO); queda pendiente' }));
    return 'desactivado';
  }
  return intentarEnvio(fila, deps);
}

// ── Implementación real (Supabase + fetch + correo interno) ─────────────────────────────────────────────────────────

export function depsSupabase(admin: SupabaseClient, cfg: ConfigIngenio | null = configIngenio()): DepsCola {
  return {
    async guardar(datos, empresaId) {
      const { error } = await admin.from('avisos_ingenio')
        .upsert({ stripe_id: datos.stripe_id, empresa_id: empresaId, datos }, { onConflict: 'stripe_id', ignoreDuplicates: true });
      if (error) throw new Error(error.message);
      const { data, error: selErr } = await admin.from('avisos_ingenio').select('stripe_id, datos, estado, intentos').eq('stripe_id', datos.stripe_id).single();
      if (selErr || !data) throw new Error(selErr?.message ?? 'aviso no encontrado tras guardarlo');
      return data as FilaAviso;
    },
    async actualizar(stripeId, cambios) {
      const { error } = await admin.from('avisos_ingenio').update(cambios).eq('stripe_id', stripeId);
      if (error) throw new Error(error.message);
    },
    enviar: (datos) => (cfg ? enviarAvisoIngenio(datos, cfg) : Promise.resolve({ resultado: 'reintentar', detalle: 'aviso a InGenio desactivado' })),
    async avisarDaniel(datos, detalle) {
      await enviarAvisoPlataforma({
        asunto: `No se pudo avisar a InGenio de un cobro (${datos.taller.nombre || datos.stripe_id})`,
        titulo: 'InGenio Admin no ha recibido el aviso de este cobro',
        datos: [
          ['Taller', datos.taller.nombre],
          ['NIF', datos.taller.nif],
          ['Cobro', `${datos.total_cobrado.toFixed(2).replace('.', ',')} € el ${datos.fecha}`],
          ['Concepto', datos.concepto],
          ['Id de Stripe', datos.stripe_id],
          ['Error', detalle],
        ],
      });
    },
  };
}
