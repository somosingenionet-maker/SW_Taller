import { assert, assertEquals } from 'jsr:@std/assert@1';
import { construirCorreo, tocaAvisar, type CuentaPrueba } from './logic.ts';

const ahora = new Date('2026-12-08T08:00:00Z');
const base: CuentaPrueba = {
  id: 'emp-1', nombre: 'Taller <Pepe>', estado_suscripcion: 'prueba', stripe_subscription_id: null,
  acceso_hasta: '2026-12-10T15:00:00Z', aviso_fin_prueba_en: null, activo: true,
};

Deno.test('tocaAvisar: a 55 h del final, en prueba y sin avisar, sí', () => {
  assertEquals(tocaAvisar(base, ahora), true);
});

Deno.test('tocaAvisar: demasiado pronto, ya terminada, ya avisada, suscrita o fuera de prueba, no', () => {
  assertEquals(tocaAvisar({ ...base, acceso_hasta: '2026-12-11T08:00:00Z' }, ahora), false); // 72 h
  assertEquals(tocaAvisar({ ...base, acceso_hasta: '2026-12-08T07:00:00Z' }, ahora), false);
  assertEquals(tocaAvisar({ ...base, aviso_fin_prueba_en: '2026-12-07T08:00:00Z' }, ahora), false);
  assertEquals(tocaAvisar({ ...base, stripe_subscription_id: 'sub_1' }, ahora), false);
  assertEquals(tocaAvisar({ ...base, estado_suscripcion: 'activa' }, ahora), false);
  assertEquals(tocaAvisar({ ...base, activo: false }, ahora), false);
  assertEquals(tocaAvisar({ ...base, acceso_hasta: null }, ahora), false);
});

Deno.test('construirCorreo: fecha en Madrid, nombre escapado y botón a la app', () => {
  const { asunto, html } = construirCorreo(base);
  assertEquals(asunto, 'Tu prueba de Doonty Motor termina el 10 de diciembre de 2026');
  assert(html.includes('Taller &lt;Pepe&gt;'));
  assert(html.includes('href="https://motor.doonty.com"'));
  assert(!html.includes('<Pepe>'));
});
