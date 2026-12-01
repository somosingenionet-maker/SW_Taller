import { describe, expect, it } from 'vitest';
import { leerTodo } from './paginar';

/** Simula la API: devuelve como mucho `max` filas de `filas` por petición, como hace Supabase. */
function api(filas: { id: number }[], max = 1000) {
  const pedidas: [number, number][] = [];
  const pedir = (desde: number, hasta: number) => {
    pedidas.push([desde, hasta]);
    const fin = Math.min(hasta + 1, desde + max);
    return Promise.resolve({ data: filas.slice(desde, fin), error: null });
  };
  return { pedir, pedidas };
}
const filas = (n: number) => Array.from({ length: n }, (_, i) => ({ id: i + 1 }));

describe('leerTodo', () => {
  it('trae más de 1000 filas pidiendo por páginas', async () => {
    const { pedir, pedidas } = api(filas(2500));
    const todo = await leerTodo(pedir);
    expect(todo).toHaveLength(2500);
    expect(todo.at(-1)).toEqual({ id: 2500 });
    expect(pedidas).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });

  it('con menos de una página hace una sola petición', async () => {
    const { pedir, pedidas } = api(filas(7));
    expect(await leerTodo(pedir)).toHaveLength(7);
    expect(pedidas).toHaveLength(1);
  });

  it('con exactamente 1000 pide una página más (vacía) para saber que no hay más', async () => {
    const { pedir, pedidas } = api(filas(1000));
    expect(await leerTodo(pedir)).toHaveLength(1000);
    expect(pedidas).toHaveLength(2);
  });

  it('sin filas devuelve una lista vacía', async () => {
    expect(await leerTodo(() => Promise.resolve({ data: null, error: null }))).toEqual([]);
  });

  it('quita la fila repetida si una alta entre páginas la desplaza', async () => {
    let llamada = 0;
    const pedir = () => {
      llamada++;
      // La segunda página empieza con la última fila de la primera (se dio de alta otra mientras tanto).
      const data = llamada === 1 ? filas(1000) : [{ id: 1000 }, { id: 1001 }];
      return Promise.resolve({ data, error: null });
    };
    const todo = await leerTodo(pedir);
    expect(todo).toHaveLength(1001);
    expect(new Set(todo.map((f) => f.id)).size).toBe(1001);
  });

  it('lanza el error de la API', async () => {
    await expect(leerTodo(() => Promise.resolve({ data: null, error: { message: 'sin permiso' } }))).rejects.toThrow('sin permiso');
  });
});
