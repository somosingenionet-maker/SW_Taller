import { assertEquals } from 'jsr:@std/assert@1';
import { avisarCobro, intentarEnvio, INTENTOS_PARA_AVISAR, type DepsCola, type FilaAviso } from './avisoIngenioCola.ts';
import type { DatosCobro, ResultadoEnvio } from './avisoIngenio.ts';

const DATOS = {
  stripe_id: 'in_1', fecha: '2026-12-03', concepto: 'Renovación mensual', periodo: '2026-12-03 a 2027-01-02',
  taller: { nombre: 'T', nif: 'B1', direccion: '', cp: '', ciudad: '', provincia: '', correo: '' },
  lineas: [{ descripcion: 'x', cantidad: 1, precio: 69.9 }], total_cobrado: 84.58, tipo_iva: 21,
} satisfies DatosCobro;
const CFG = { url: 'https://ingenio.test', clavePublica: 'pk', secreto: 's' };

/** Cola en memoria que apunta lo que se hace. */
function cola(envio: ResultadoEnvio | Error, existente?: Partial<FilaAviso>, guardarFalla = false) {
  const reg = { guardados: 0, enviados: 0, avisosDaniel: 0, cambios: [] as Record<string, unknown>[] };
  const deps: DepsCola = {
    guardar: (d) => {
      reg.guardados++;
      if (guardarFalla) return Promise.reject(new Error('BD caída'));
      return Promise.resolve({ stripe_id: d.stripe_id, datos: d, estado: 'pendiente', intentos: 0, ...existente });
    },
    actualizar: (_id, c) => { reg.cambios.push(c); return Promise.resolve(); },
    enviar: () => { reg.enviados++; return envio instanceof Error ? Promise.reject(envio) : Promise.resolve(envio); },
    avisarDaniel: () => { reg.avisosDaniel++; return Promise.resolve(); },
  };
  return { deps, reg };
}

Deno.test('InGenio no responde: no lanza, queda pendiente con el error y sin avisar a Daniel todavía', async () => {
  const { deps, reg } = cola({ resultado: 'reintentar', detalle: 'Sin conexión con InGenio: connection refused' });
  assertEquals(await avisarCobro(DATOS, 'emp-1', deps, CFG), 'pendiente');
  assertEquals(reg.guardados, 1);
  assertEquals(reg.cambios[0].estado, 'pendiente');
  assertEquals(reg.cambios[0].intentos, 1);
  assertEquals(reg.cambios[0].ultimo_error, 'Sin conexión con InGenio: connection refused');
  assertEquals(reg.avisosDaniel, 0);
});

Deno.test('aunque el envío reviente de forma inesperada, no lanza: queda pendiente', async () => {
  const { deps } = cola(new Error('inesperado'));
  assertEquals(await avisarCobro(DATOS, 'emp-1', deps, CFG), 'pendiente');
});

Deno.test('hecho: se marca con la respuesta de InGenio', async () => {
  const { deps, reg } = cola({ resultado: 'hecho', respuesta: { estado: 'creado', factura_id: 7 } });
  assertEquals(await avisarCobro(DATOS, 'emp-1', deps, CFG), 'hecho');
  assertEquals(reg.cambios[0].estado, 'hecho');
  assertEquals(reg.cambios[0].respuesta, { estado: 'creado', factura_id: 7 });
});

Deno.test('400 de InGenio: rechazado (no se reintenta) y se avisa a Daniel', async () => {
  const { deps, reg } = cola({ resultado: 'rechazado', detalle: 'InGenio 400: Falta el NIF' });
  assertEquals(await avisarCobro(DATOS, 'emp-1', deps, CFG), 'rechazado');
  assertEquals(reg.cambios[0].estado, 'rechazado');
  assertEquals(reg.avisosDaniel, 1);
});

Deno.test('sin los secretos: se guarda pendiente pero no se envía («aviso a InGenio desactivado»)', async () => {
  const { deps, reg } = cola({ resultado: 'hecho', respuesta: {} });
  assertEquals(await avisarCobro(DATOS, 'emp-1', deps, null), 'desactivado');
  assertEquals(reg.guardados, 1);
  assertEquals(reg.enviados, 0);
});

Deno.test('un aviso ya hecho (reenvío del mismo cobro) no se vuelve a enviar', async () => {
  const { deps, reg } = cola({ resultado: 'hecho', respuesta: {} }, { estado: 'hecho', intentos: 1 });
  assertEquals(await avisarCobro(DATOS, 'emp-1', deps, CFG), 'hecho');
  assertEquals(reg.enviados, 0);
});

Deno.test('si la cola no se puede guardar, al menos se intenta enviar una vez', async () => {
  const { deps, reg } = cola({ resultado: 'hecho', respuesta: {} }, undefined, true);
  assertEquals(await avisarCobro(DATOS, 'emp-1', deps, CFG), 'hecho');
  assertEquals(reg.enviados, 1);
});

Deno.test(`al fallar ${INTENTOS_PARA_AVISAR} veces seguidas se avisa a Daniel una sola vez`, async () => {
  const fallo: ResultadoEnvio = { resultado: 'reintentar', detalle: 'InGenio 503: caído' };
  const { deps, reg } = cola(fallo);
  const fila = (intentos: number): FilaAviso => ({ stripe_id: 'in_1', datos: DATOS, estado: 'pendiente', intentos });
  await intentarEnvio(fila(INTENTOS_PARA_AVISAR - 2), deps);
  assertEquals(reg.avisosDaniel, 0);
  await intentarEnvio(fila(INTENTOS_PARA_AVISAR - 1), deps);
  assertEquals(reg.avisosDaniel, 1);
  await intentarEnvio(fila(INTENTOS_PARA_AVISAR), deps);
  assertEquals(reg.avisosDaniel, 1);
});
