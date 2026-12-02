// Aviso a InGenio Admin (el programa de facturación de Daniel, proyecto aparte) de cada cobro de Stripe a un taller.
// InGenio crea con cada aviso un borrador de factura sin número que Daniel revisa y emite. Doonty NO emite esas facturas.
//
// Aquí solo hay lógica pura (construir el JSON, firmarlo, interpretar la respuesta): sin base de datos, para poder probarlo.
// La cola de pendientes vive en avisoIngenioCola.ts.
//
// Secretos (los pone Daniel): INGENIO_URL, INGENIO_CLAVE_PUBLICA, INGENIO_SECRETO. El secreto NUNCA se escribe en
// registros ni en mensajes de error.

// deno-lint-ignore no-explicit-any
type Obj = Record<string, any>;

export const TIPO_IVA = 21;

export interface TallerAviso {
  nombre: string; nif: string; direccion: string; cp: string; ciudad: string; provincia: string; correo: string;
}
export interface LineaAviso { descripcion: string; cantidad: number; precio: number }
export interface DatosCobro {
  stripe_id: string;
  fecha: string;
  concepto: string;
  periodo: string;
  taller: TallerAviso;
  lineas: LineaAviso[];
  total_cobrado: number;
  tipo_iva: number;
}

/** Datos fiscales del taller en Doonty (pueden faltar: se completan con los del cliente de Stripe). */
export interface EmpresaFiscal {
  nombre?: string | null; razon_social?: string | null; nif?: string | null;
  direccion_fiscal?: string | null; ciudad?: string | null; correo?: string | null;
}

const texto = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');
const idDe = (v: unknown): string => (typeof v === 'string' ? v : typeof (v as Obj)?.id === 'string' ? (v as Obj).id : '');
const redondear2 = (n: number) => Math.round(n * 100) / 100;

/** Día (AAAA-MM-DD) en hora de España de una marca de tiempo de Stripe (segundos). */
export function fechaMadrid(unix: number): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(unix * 1000));
}
const fechaEs = (iso: string) => iso.split('-').reverse().join('/');

// Provincia a partir de las dos primeras cifras del código postal (01-52).
const PROVINCIAS = [
  'Álava', 'Albacete', 'Alicante', 'Almería', 'Ávila', 'Badajoz', 'Illes Balears', 'Barcelona', 'Burgos', 'Cáceres',
  'Cádiz', 'Castellón', 'Ciudad Real', 'Córdoba', 'A Coruña', 'Cuenca', 'Girona', 'Granada', 'Guadalajara', 'Gipuzkoa',
  'Huelva', 'Huesca', 'Jaén', 'León', 'Lleida', 'La Rioja', 'Lugo', 'Madrid', 'Málaga', 'Murcia',
  'Navarra', 'Ourense', 'Asturias', 'Palencia', 'Las Palmas', 'Pontevedra', 'Salamanca', 'Santa Cruz de Tenerife', 'Cantabria', 'Segovia',
  'Sevilla', 'Soria', 'Tarragona', 'Teruel', 'Toledo', 'Valencia', 'Valladolid', 'Bizkaia', 'Zamora', 'Zaragoza',
  'Ceuta', 'Melilla',
];
export function provinciaDesdeCp(cp: string): string {
  if (!/^\d{5}$/.test(cp)) return '';
  return PROVINCIAS[Number(cp.slice(0, 2)) - 1] ?? '';
}

/**
 * La app guarda el código postal al final de la dirección fiscal («Calle Mayor 1, 03201»). Se separa: dirección sin
 * el CP y el CP aparte. Si no está ahí, se busca en la ciudad.
 */
export function separarDireccion(direccionFiscal: string, ciudad: string): { direccion: string; cp: string } {
  const d = direccionFiscal.trim();
  const alFinal = d.match(/^(.*?)[,\s]+(\d{5})$/);
  if (alFinal) return { direccion: alFinal[1].trim(), cp: alFinal[2] };
  const enAlgunSitio = `${d} ${ciudad}`.match(/\b(\d{5})\b/);
  return { direccion: d, cp: enAlgunSitio?.[1] ?? '' };
}

/** Datos del taller: primero los de Doonty; lo que falte, del cliente de Stripe (factura o sesión de pago). */
export function datosTaller(empresa: EmpresaFiscal | null, cliente: { nombre?: unknown; correo?: unknown; direccion?: Obj | null; taxIds?: unknown }): TallerAviso {
  const e = empresa ?? {};
  const dirStripe: Obj = cliente.direccion ?? {};
  const nifStripe = Array.isArray(cliente.taxIds) ? texto((cliente.taxIds as Obj[]).find((t) => texto(t?.value))?.value) : '';
  const { direccion, cp } = separarDireccion(texto(e.direccion_fiscal), texto(e.ciudad));
  const cpFinal = cp || texto(dirStripe.postal_code);
  return {
    nombre: texto(e.razon_social) || texto(e.nombre) || texto(cliente.nombre),
    nif: (texto(e.nif) || nifStripe).toUpperCase().replace(/[\s-]/g, ''),
    direccion: direccion || [texto(dirStripe.line1), texto(dirStripe.line2)].filter(Boolean).join(', '),
    cp: cpFinal,
    ciudad: texto(e.ciudad) || texto(dirStripe.city),
    provincia: provinciaDesdeCp(cpFinal) || texto(dirStripe.state),
    correo: texto(e.correo) || texto(cliente.correo),
  };
}

type TipoLinea = 'mensual' | 'anual' | 'unico';

/**
 * Mensual o anual por la duración del periodo (la línea ya no trae el intervalo del precio). Un concepto suelto (el alta,
 * que entra como «invoice item» en la primera factura) o una línea sin periodo es pago único.
 */
function tipoLinea(l: Obj): TipoLinea {
  if (l?.parent?.type === 'invoice_item_details' || l?.type === 'invoiceitem' || /\balta\b/i.test(texto(l?.description))) return 'unico';
  const ini = l?.period?.start, fin = l?.period?.end;
  if (typeof ini !== 'number' || typeof fin !== 'number') return 'unico';
  const dias = (fin - ini) / 86400;
  return dias >= 300 ? 'anual' : dias >= 25 ? 'mensual' : 'unico';
}

const esProrrateo = (l: Obj) => l?.proration === true || l?.parent?.subscription_item_details?.proration === true;

/**
 * Importe de la línea SIN IVA y ya con descuentos, en céntimos. Desde la API 2025-03-31 Stripe ya no da
 * `amount_excluding_tax`: se usa la base de cálculo del impuesto (`taxes[].taxable_amount`). Si no hay impuestos, `amount`
 * menos los impuestos incluidos (los nuestros son «exclusivos»: no se restan).
 */
export function baseSinIva(l: Obj): number {
  if (typeof l?.amount_excluding_tax === 'number') return l.amount_excluding_tax;
  const impuestos: Obj[] = Array.isArray(l?.taxes) ? l.taxes : [];
  const base = impuestos.find((t) => typeof t?.taxable_amount === 'number')?.taxable_amount;
  if (typeof base === 'number') return base;
  const incluidos = impuestos.filter((t) => t?.tax_behavior === 'inclusive').reduce((s, t) => s + (Number(t.amount) || 0), 0);
  return (Number(l?.amount) || 0) - incluidos;
}

function cantidadDe(l: Obj): number {
  const q = typeof l?.quantity === 'number' ? l.quantity : Number(l?.quantity_decimal);
  return Number.isFinite(q) && q > 0 ? q : 1;
}

function descripcionLinea(l: Obj, tipo: TipoLinea): string {
  if (!esProrrateo(l)) {
    if (tipo !== 'unico') {
      const desde = fechaEs(fechaMadrid(l.period.start));
      const hasta = fechaEs(fechaMadrid(l.period.end - 86400)); // Stripe da el final exclusivo (3 dic → 3 ene)
      return `Doonty Motor · plan ${tipo} (${desde} a ${hasta})`;
    }
    if (/\balta\b/i.test(texto(l?.description))) return 'Alta en Doonty Motor';
  }
  return texto(l?.description) || 'Doonty Motor';
}

/**
 * JSON del aviso a partir de una factura de Stripe pagada (`invoice.paid`). Devuelve null si no hay que avisar
 * (importe pagado 0, p. ej. con un cupón del 100 %).
 */
export function avisoDesdeFactura(factura: Obj, empresa: EmpresaFiscal | null): DatosCobro | null {
  const pagado = Number(factura?.amount_paid) || 0;
  const id = texto(factura?.id);
  if (pagado <= 0 || !id) return null;

  const lineas: Obj[] = factura?.lines?.data ?? [];
  const tipos = lineas.map(tipoLinea);
  const recurrente = lineas.find((_, i) => tipos[i] !== 'unico' && !esProrrateo(lineas[i]));
  const tipoPlan = recurrente ? tipoLinea(recurrente) : null;
  const conAlta = lineas.some((l, i) => tipos[i] === 'unico' && /\balta\b/i.test(texto(l?.description)));

  const pagadoEn = factura?.status_transitions?.paid_at ?? factura?.created ?? Math.floor(Date.now() / 1000);
  const fecha = fechaMadrid(pagadoEn);

  let concepto = 'Cobro de Doonty Motor';
  if (factura?.billing_reason === 'subscription_create' && tipoPlan) concepto = conAlta ? `Alta y primera cuota ${tipoPlan}` : `Primera cuota ${tipoPlan}`;
  else if (factura?.billing_reason === 'subscription_cycle' && tipoPlan) concepto = `Renovación ${tipoPlan}`;
  else if (factura?.billing_reason === 'subscription_update') concepto = 'Cambio de plan';

  const periodo = recurrente
    ? `${fechaMadrid(recurrente.period.start)} a ${fechaMadrid(recurrente.period.end - 86400)}`
    : fecha;

  return {
    stripe_id: id,
    fecha,
    concepto,
    periodo,
    taller: datosTaller(empresa, {
      nombre: factura?.customer_name, correo: factura?.customer_email, direccion: factura?.customer_address, taxIds: factura?.customer_tax_ids,
    }),
    lineas: lineas.map((l, i) => {
      const cantidad = cantidadDe(l);
      return { descripcion: descripcionLinea(l, tipos[i]), cantidad, precio: redondear2(baseSinIva(l) / cantidad / 100) };
    }),
    total_cobrado: redondear2(pagado / 100),
    tipo_iva: TIPO_IVA,
  };
}

/**
 * Cobro que no pasa por una factura de Stripe: una sesión de Checkout de pago único (`mode: 'payment'`). Si la sesión
 * generó factura, ya avisará su `invoice.paid`: aquí no. La llave es el id del `payment_intent`.
 */
export function avisoDesdeCheckout(sesion: Obj, empresa: EmpresaFiscal | null): DatosCobro | null {
  if (sesion?.mode !== 'payment' || sesion?.payment_status !== 'paid' || idDe(sesion?.invoice)) return null;
  const total = Number(sesion?.amount_total) || 0;
  const pi = idDe(sesion?.payment_intent);
  if (total <= 0 || !pi) return null;
  const iva = Number(sesion?.total_details?.amount_tax) || 0;
  const fecha = fechaMadrid(typeof sesion?.created === 'number' ? sesion.created : Math.floor(Date.now() / 1000));
  const cd: Obj = sesion?.customer_details ?? {};
  return {
    stripe_id: pi,
    fecha,
    concepto: 'Pago único',
    periodo: fecha,
    taller: datosTaller(empresa, { nombre: cd.name, correo: cd.email, direccion: cd.address, taxIds: cd.tax_ids }),
    lineas: [{ descripcion: texto(sesion?.metadata?.concepto) || 'Doonty Motor · pago único', cantidad: 1, precio: redondear2((total - iva) / 100) }],
    total_cobrado: redondear2(total / 100),
    tipo_iva: TIPO_IVA,
  };
}

/** Firma HMAC-SHA256 de `${fecha}.${cuerpo}`, en hexadecimal en minúsculas (lo que comprueba InGenio). */
export async function firmarAviso(cuerpo: string, fecha: number, secreto: string): Promise<string> {
  const clave = await crypto.subtle.importKey('raw', new TextEncoder().encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const firma = new Uint8Array(await crypto.subtle.sign('HMAC', clave, new TextEncoder().encode(`${fecha}.${cuerpo}`)));
  return [...firma].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export interface ConfigIngenio { url: string; clavePublica: string; secreto: string }

/** Configuración de los secretos, o null si falta alguno (aviso desactivado). */
export function configIngenio(env: (k: string) => string | undefined = (k) => Deno.env.get(k)): ConfigIngenio | null {
  const url = (env('INGENIO_URL') ?? '').trim().replace(/\/+$/, '');
  const clavePublica = (env('INGENIO_CLAVE_PUBLICA') ?? '').trim();
  const secreto = env('INGENIO_SECRETO') ?? '';
  return url && clavePublica && secreto ? { url, clavePublica, secreto } : null;
}

/**
 * - `hecho`: InGenio lo creó o ya lo tenía.
 * - `rechazado`: InGenio respondió 400 (firma, caducado, faltan datos…). No se reintenta igual: hay algo que corregir.
 * - `reintentar`: red caída, 5xx u otra respuesta: se vuelve a intentar más tarde.
 */
export type ResultadoEnvio =
  | { resultado: 'hecho'; respuesta: Obj }
  | { resultado: 'rechazado' | 'reintentar'; detalle: string };

/** Firma y envía el aviso. Nunca lanza. El detalle de error nunca incluye el secreto. */
export async function enviarAvisoIngenio(
  datos: DatosCobro, cfg: ConfigIngenio, fetchFn: typeof fetch = fetch, ahora = () => Math.floor(Date.now() / 1000),
): Promise<ResultadoEnvio> {
  try {
    const cuerpo = JSON.stringify(datos);
    const fecha = ahora();
    const firma = await firmarAviso(cuerpo, fecha, cfg.secreto);
    const resp = await fetchFn(`${cfg.url}/rest/v1/rpc/registrar_cobro_doonty`, {
      method: 'POST',
      headers: { apikey: cfg.clavePublica, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_cuerpo: cuerpo, p_fecha: fecha, p_firma: firma }),
      signal: AbortSignal.timeout(8000),
    });
    const txt = (await resp.text().catch(() => '')).slice(0, 1000);
    let r: Obj = {};
    try { r = JSON.parse(txt); } catch { /* respuesta no JSON */ }
    if (resp.status === 200 && (r?.estado === 'creado' || r?.estado === 'ya_existia')) return { resultado: 'hecho', respuesta: r };
    const detalle = `InGenio ${resp.status}: ${texto(r?.message) || texto(r?.error) || txt || 'sin respuesta'}`;
    return { resultado: resp.status === 400 ? 'rechazado' : 'reintentar', detalle };
  } catch (e) {
    return { resultado: 'reintentar', detalle: `Sin conexión con InGenio: ${e instanceof Error ? e.message : String(e)}` };
  }
}
