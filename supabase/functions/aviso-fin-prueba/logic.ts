// Aviso «tu prueba gratuita termina pronto»: lógica pura (sin red ni base de datos) para poder probarla.
import { escaparHtml, fechaLarga } from '../_shared/correo.ts';

/** Se avisa cuando quedan como mucho 60 h: con el cron diario, llega unos 2 días antes del final. */
export const HORAS_ANTES = 60;

export interface CuentaPrueba {
  id: string;
  nombre: string;
  estado_suscripcion: string;
  stripe_subscription_id: string | null;
  acceso_hasta: string | null;
  aviso_fin_prueba_en: string | null;
  activo: boolean;
}

/** ¿Toca mandarle el aviso ahora? Solo una vez, en prueba, sin suscripción y con la prueba aún viva. */
export function tocaAvisar(c: CuentaPrueba, ahora: Date): boolean {
  if (!c.activo || c.estado_suscripcion !== 'prueba' || c.stripe_subscription_id || c.aviso_fin_prueba_en || !c.acceso_hasta) return false;
  const queda = Date.parse(c.acceso_hasta) - ahora.getTime();
  return Number.isFinite(queda) && queda > 0 && queda <= HORAS_ANTES * 3_600_000;
}

const NARANJA = '#E8590C';

export function construirCorreo(c: Pick<CuentaPrueba, 'nombre' | 'acceso_hasta'>, urlApp = 'https://motor.doonty.com'): { asunto: string; html: string } {
  const fecha = fechaLarga(c.acceso_hasta!);
  const taller = escaparHtml(c.nombre);
  const asunto = `Tu prueba de Doonty Motor termina el ${fecha}`;
  const p = (t: string) => `<p style="margin:0 0 14px;color:#334155;font-size:15px;line-height:1.65;">${t}</p>`;
  const html = `<!DOCTYPE html><html lang="es"><body style="margin:0;padding:0;background-color:#f1f5f9;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1f5f9;"><tr><td align="center" style="padding:32px 16px;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
<tr><td style="background-color:#0f172a;padding:22px 32px;color:#ffffff;font-size:18px;font-weight:800;">Doonty Motor</td></tr>
<tr><td style="padding:30px 32px 6px;">
${p(`La prueba gratuita de «${taller}» en Doonty Motor termina el <strong>${fecha}</strong>.`)}
${p('Para seguir trabajando sin cortes, suscríbete desde el botón «Suscripción» de la aplicación. Si te suscribes antes de que acabe la prueba, la primera cuota se cobra el día que termina: no pierdes los días que te quedan.')}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 20px;"><tr><td style="background-color:${NARANJA};border-radius:10px;"><a href="${escaparHtml(urlApp)}" style="display:inline-block;padding:13px 24px;color:#ffffff;font-size:15px;font-weight:700;text-decoration:none;">Suscribirme</a></td></tr></table>
${p('Si no te suscribes, tu cuenta pasará a <strong>modo solo lectura</strong>: podrás ver y exportar tus datos, pero no crear ni modificar nada. Nada se borra de momento.')}
${p('¿Dudas? Responde a este correo o escríbenos por WhatsApp al +34 696 722 198.')}
</td></tr>
<tr><td style="padding:10px 32px 28px;"><div style="border-top:1px solid #f1f5f9;padding-top:16px;color:#94a3b8;font-size:12px;line-height:1.6;">Este es un aviso automático de Doonty Motor sobre tu cuenta.</div></td></tr>
</table></td></tr></table></body></html>`;
  return { asunto, html };
}
