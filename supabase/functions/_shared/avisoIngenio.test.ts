import { assert, assertEquals } from 'jsr:@std/assert@1';
import {
  avisoDesdeCheckout, avisoDesdeFactura, baseSinIva, configIngenio, enviarAvisoIngenio, firmarAviso, provinciaDesdeCp, separarDireccion,
  type DatosCobro,
} from './avisoIngenio.ts';

// 3 dic 2026 10:00 UTC (11:00 en Madrid) y un mes / un año después, como los periodos de Stripe (final exclusivo).
const t = (iso: string) => Date.parse(iso) / 1000;
const INICIO = t('2026-12-03T10:00:00Z');
const MES = t('2027-01-03T10:00:00Z');
const ANIO = t('2027-12-03T10:00:00Z');

const EMPRESA = {
  nombre: 'Talleres Ejemplo', razon_social: 'Talleres Ejemplo SL', nif: 'B12345678',
  direccion_fiscal: 'Calle Mayor 1, 03201', ciudad: 'Elche', correo: 'admin@talleresejemplo.es',
};
const TALLER = {
  nombre: 'Talleres Ejemplo SL', nif: 'B12345678', direccion: 'Calle Mayor 1', cp: '03201',
  ciudad: 'Elche', provincia: 'Alicante', correo: 'admin@talleresejemplo.es',
};

/** Línea de factura como la da la API actual de Stripe (sin `amount_excluding_tax`; IVA 21 % exclusivo en `taxes`). */
const linea = (o: { descripcion: string; centimos: number; inicio: number; fin: number; suelta?: boolean }) => ({
  object: 'line_item', description: o.descripcion, amount: o.centimos, quantity: 1, currency: 'eur',
  period: { start: o.inicio, end: o.fin },
  parent: o.suelta
    ? { type: 'invoice_item_details', invoice_item_details: { invoice_item: 'ii_1' } }
    : { type: 'subscription_item_details', subscription_item_details: { subscription: 'sub_1', proration: false } },
  taxes: [{ amount: Math.round(o.centimos * 0.21), tax_behavior: 'exclusive', taxable_amount: o.centimos, type: 'tax_rate_details' }],
});
const factura = (o: { id: string; razon: string; pagado: number; lineas: unknown[] }) => ({
  object: 'invoice', id: o.id, customer: 'cus_1', billing_reason: o.razon, amount_paid: o.pagado,
  status_transitions: { paid_at: INICIO }, created: INICIO, lines: { data: o.lineas },
});

Deno.test('alta + primera cuota mensual: el JSON del encargo', () => {
  const f = factura({ id: 'in_alta', razon: 'subscription_create', pagado: 32537, lineas: [
    linea({ descripcion: 'Cuota de alta Doonty Motor', centimos: 19900, inicio: INICIO, fin: INICIO, suelta: true }),
    linea({ descripcion: '1 × Doonty Motor (at €69.90 / month)', centimos: 6990, inicio: INICIO, fin: MES }),
  ] });
  const esperado: DatosCobro = {
    stripe_id: 'in_alta',
    fecha: '2026-12-03',
    concepto: 'Alta y primera cuota mensual',
    periodo: '2026-12-03 a 2027-01-02',
    taller: TALLER,
    lineas: [
      { descripcion: 'Alta en Doonty Motor', cantidad: 1, precio: 199 },
      { descripcion: 'Doonty Motor · plan mensual (03/12/2026 a 02/01/2027)', cantidad: 1, precio: 69.9 },
    ],
    total_cobrado: 325.37,
    tipo_iva: 21,
  };
  assertEquals(avisoDesdeFactura(f, EMPRESA), esperado);
});

Deno.test('renovación mensual', () => {
  const f = factura({ id: 'in_mes', razon: 'subscription_cycle', pagado: 8458, lineas: [
    linea({ descripcion: '1 × Doonty Motor (at €69.90 / month)', centimos: 6990, inicio: INICIO, fin: MES }),
  ] });
  const a = avisoDesdeFactura(f, EMPRESA)!;
  assertEquals(a.concepto, 'Renovación mensual');
  assertEquals(a.periodo, '2026-12-03 a 2027-01-02');
  assertEquals(a.lineas, [{ descripcion: 'Doonty Motor · plan mensual (03/12/2026 a 02/01/2027)', cantidad: 1, precio: 69.9 }]);
  assertEquals(a.total_cobrado, 84.58);
});

Deno.test('renovación anual', () => {
  const f = factura({ id: 'in_anio', razon: 'subscription_cycle', pagado: 91345, lineas: [
    linea({ descripcion: '1 × Doonty Motor (at €754.92 / year)', centimos: 75492, inicio: INICIO, fin: ANIO }),
  ] });
  const a = avisoDesdeFactura(f, EMPRESA)!;
  assertEquals(a.concepto, 'Renovación anual');
  assertEquals(a.periodo, '2026-12-03 a 2027-12-02');
  assertEquals(a.lineas, [{ descripcion: 'Doonty Motor · plan anual (03/12/2026 a 02/12/2027)', cantidad: 1, precio: 754.92 }]);
  assertEquals(a.total_cobrado, 913.45);
});

Deno.test('factura con importe pagado 0 (cupón del 100 %): no se avisa', () => {
  const f = factura({ id: 'in_cero', razon: 'subscription_create', pagado: 0, lineas: [
    linea({ descripcion: '1 × Doonty Motor (at €69.90 / month)', centimos: 6990, inicio: INICIO, fin: MES }),
  ] });
  assertEquals(avisoDesdeFactura(f, EMPRESA), null);
});

Deno.test('sin datos en Doonty se usan los del cliente de Stripe (NIF incluido)', () => {
  const f = {
    ...factura({ id: 'in_2', razon: 'subscription_cycle', pagado: 8458, lineas: [
      linea({ descripcion: 'Doonty Motor', centimos: 6990, inicio: INICIO, fin: MES }),
    ] }),
    customer_name: 'Autos Pérez SL', customer_email: 'pagos@autosperez.es',
    customer_address: { line1: 'Av. Diagonal 10', line2: '2º', postal_code: '08019', city: 'Barcelona', state: 'B', country: 'ES' },
    customer_tax_ids: [{ type: 'es_cif', value: 'b-87654321' }],
  };
  assertEquals(avisoDesdeFactura(f, null)!.taller, {
    nombre: 'Autos Pérez SL', nif: 'B87654321', direccion: 'Av. Diagonal 10, 2º', cp: '08019',
    ciudad: 'Barcelona', provincia: 'Barcelona', correo: 'pagos@autosperez.es',
  });
});

Deno.test('precio sin IVA: base del impuesto (ya con descuento); campo antiguo si existe; si no, amount', () => {
  assertEquals(baseSinIva({ amount: 6990, taxes: [{ amount: 1174, tax_behavior: 'exclusive', taxable_amount: 5592 }] }), 5592);
  assertEquals(baseSinIva({ amount: 6990, amount_excluding_tax: 6990 }), 6990);
  assertEquals(baseSinIva({ amount: 8458, taxes: [{ amount: 1468, tax_behavior: 'inclusive' }] }), 6990);
  assertEquals(baseSinIva({ amount: 6990 }), 6990);
});

Deno.test('pago único de Checkout sin factura: avisa con el id del payment_intent', () => {
  const sesion = {
    mode: 'payment', payment_status: 'paid', payment_intent: 'pi_123', invoice: null, created: INICIO,
    amount_total: 12100, total_details: { amount_tax: 2100 }, metadata: { concepto: 'Migración de datos' },
    customer_details: { name: 'X', email: 'x@x.es', address: { postal_code: '07002', city: 'Palma' }, tax_ids: [] },
  };
  const a = avisoDesdeCheckout(sesion, EMPRESA)!;
  assertEquals(a.stripe_id, 'pi_123');
  assertEquals(a.lineas, [{ descripcion: 'Migración de datos', cantidad: 1, precio: 100 }]);
  assertEquals(a.total_cobrado, 121);
  // Si la sesión generó factura, avisa su invoice.paid; y una suscripción tampoco se avisa aquí.
  assertEquals(avisoDesdeCheckout({ ...sesion, invoice: 'in_9' }, EMPRESA), null);
  assertEquals(avisoDesdeCheckout({ ...sesion, mode: 'subscription' }, EMPRESA), null);
  assertEquals(avisoDesdeCheckout({ ...sesion, payment_status: 'unpaid' }, EMPRESA), null);
});

Deno.test('dirección y provincia a partir de lo que guarda la app', () => {
  assertEquals(separarDireccion('Calle Mayor 1, 03201', 'Elche'), { direccion: 'Calle Mayor 1', cp: '03201' });
  assertEquals(separarDireccion('Calle Mayor 1', 'Palma 07002'), { direccion: 'Calle Mayor 1', cp: '07002' });
  assertEquals(provinciaDesdeCp('07002'), 'Illes Balears');
  assertEquals(provinciaDesdeCp('28001'), 'Madrid');
  assertEquals(provinciaDesdeCp('52001'), 'Melilla');
  assertEquals(provinciaDesdeCp('99999'), '');
});

Deno.test('firma: el valor que comprueba InGenio (openssl dgst -sha256 -hmac)', async () => {
  assertEquals(await firmarAviso('{"a":1}', 1700000000, 'clave-de-prueba'), '7e2f189446a75396e59f338d24824ae1b04b2d39d7be58f5c01a0c6464cf8fbb');
});

Deno.test('configuración: si falta cualquiera de los tres secretos, desactivado', () => {
  const env = (o: Record<string, string>) => (k: string) => o[k];
  assertEquals(configIngenio(env({ INGENIO_URL: 'https://x.supabase.co', INGENIO_CLAVE_PUBLICA: 'pk' })), null);
  assertEquals(configIngenio(env({ INGENIO_URL: 'https://x.supabase.co/', INGENIO_CLAVE_PUBLICA: 'pk', INGENIO_SECRETO: 's' })),
    { url: 'https://x.supabase.co', clavePublica: 'pk', secreto: 's' });
});

const CFG = { url: 'https://ingenio.test', clavePublica: 'clave-publica', secreto: 'SECRETO-QUE-NO-DEBE-SALIR' };
const DATOS = avisoDesdeFactura(factura({ id: 'in_x', razon: 'subscription_cycle', pagado: 8458, lineas: [
  linea({ descripcion: 'Doonty Motor', centimos: 6990, inicio: INICIO, fin: MES }),
] }), EMPRESA)!;
const responde = (status: number, cuerpo: unknown) => (() => Promise.resolve(new Response(JSON.stringify(cuerpo), { status }))) as typeof fetch;

Deno.test('envío: petición firmada con p_cuerpo como TEXTO, a la RPC, con la clave pública', async () => {
  let url = '', init: RequestInit | undefined;
  const fetchFalso = ((u: string, i?: RequestInit) => { url = u; init = i; return Promise.resolve(new Response('{"estado":"creado","factura_id":7}', { status: 200 })); }) as typeof fetch;
  const r = await enviarAvisoIngenio(DATOS, CFG, fetchFalso, () => 1700000000);
  assertEquals(r.resultado, 'hecho');
  assertEquals(url, 'https://ingenio.test/rest/v1/rpc/registrar_cobro_doonty');
  assertEquals((init!.headers as Record<string, string>).apikey, 'clave-publica');
  const cuerpo = JSON.parse(String(init!.body));
  assertEquals(typeof cuerpo.p_cuerpo, 'string');
  assertEquals(JSON.parse(cuerpo.p_cuerpo), DATOS);
  assertEquals(cuerpo.p_fecha, 1700000000);
  assertEquals(cuerpo.p_firma, await firmarAviso(cuerpo.p_cuerpo, 1700000000, CFG.secreto));
  assert(!String(init!.body).includes(CFG.secreto));
});

Deno.test('envío: «ya_existia» cuenta como hecho; 400 rechazado; 5xx y sin red, reintentar; nunca sale el secreto', async () => {
  assertEquals((await enviarAvisoIngenio(DATOS, CFG, responde(200, { estado: 'ya_existia', factura_id: 7 }))).resultado, 'hecho');
  const r400 = await enviarAvisoIngenio(DATOS, CFG, responde(400, { message: 'Firma no válida' }));
  assertEquals(r400, { resultado: 'rechazado', detalle: 'InGenio 400: Firma no válida' });
  assertEquals((await enviarAvisoIngenio(DATOS, CFG, responde(503, { message: 'caído' }))).resultado, 'reintentar');
  const sinRed = await enviarAvisoIngenio(DATOS, CFG, (() => Promise.reject(new TypeError('connection refused'))) as typeof fetch);
  assertEquals(sinRed.resultado, 'reintentar');
  for (const r of [r400, sinRed]) assert(r.resultado !== 'hecho' && !r.detalle.includes(CFG.secreto));
});
