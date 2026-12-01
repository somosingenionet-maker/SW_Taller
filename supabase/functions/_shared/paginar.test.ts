import { assertEquals, assertRejects } from 'jsr:@std/assert@1';
import { leerTodo } from './paginar.ts';

const filas = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1 }));
function api(todas: { id: number }[]) {
  const pedidas: [number, number][] = [];
  const pedir = (desde: number, hasta: number) => {
    pedidas.push([desde, hasta]);
    return Promise.resolve({ data: todas.slice(desde, Math.min(hasta + 1, desde + 1000)), error: null });
  };
  return { pedir, pedidas };
}

Deno.test('leerTodo: trae las 2500 filas en 3 páginas', async () => {
  const { pedir, pedidas } = api(filas(2500));
  assertEquals((await leerTodo(pedir)).length, 2500);
  assertEquals(pedidas, [[0, 999], [1000, 1999], [2000, 2999]]);
});

Deno.test('leerTodo: lanza el error de la API', async () => {
  await assertRejects(() => leerTodo(() => Promise.resolve({ data: null, error: { message: 'fallo' } })), Error, 'fallo');
});

Deno.test('copia idéntica a la de la app (salvo el comentario de cabecera)', async () => {
  const cuerpo = (t: string) => t.split('\n').filter((l) => !l.startsWith('//')).join('\n');
  const app = await Deno.readTextFile(new URL('../../../src/lib/data/paginar.ts', import.meta.url));
  const aqui = await Deno.readTextFile(new URL('./paginar.ts', import.meta.url));
  assertEquals(cuerpo(aqui), cuerpo(app));
});
