// La API de Supabase devuelve como mucho 1000 filas por petición (`max_rows`) y corta el resto SIN avisar, también
// con la clave de servicio. Copia de src/lib/data/paginar.ts para las funciones (Deno no importa de src/).

/** Filas por petición: igual que `max_rows` del proyecto (si se baja allí, hay que bajarlo aquí). */
export const TAM_PAGINA = 1000;
/** Freno de seguridad: 200 páginas = 200.000 filas. Si se llega, algo va mal y es mejor avisar que colgarse. */
const MAX_PAGINAS = 200;

type Pagina<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null }>;

/**
 * Lee TODAS las filas de una consulta, página a página. `pedir(desde, hasta)` debe devolver la consulta con
 * `.range(desde, hasta)` y un orden estable (que termine en una columna única, p. ej. `.order('id')`): sin él,
 * Postgres puede devolver las filas en otro orden en cada página y saltarse o repetir alguna.
 *
 * Si entre página y página alguien da de alta una fila, la de la frontera puede llegar dos veces: se quitan
 * las repetidas por `id`.
 */
export async function leerTodo<T>(pedir: (desde: number, hasta: number) => Pagina<T>, tam = TAM_PAGINA): Promise<T[]> {
  const todo: T[] = [];
  const vistos = new Set<unknown>();
  for (let n = 0; n < MAX_PAGINAS; n++) {
    const desde = n * tam;
    const { data, error } = await pedir(desde, desde + tam - 1);
    if (error) throw new Error(error.message);
    const pagina = data ?? [];
    for (const fila of pagina) {
      const id = (fila as { id?: unknown } | null)?.id;
      if (id !== undefined && id !== null) {
        if (vistos.has(id)) continue;
        vistos.add(id);
      }
      todo.push(fila);
    }
    if (pagina.length < tam) return todo;
  }
  throw new Error('Hay demasiados registros para cargarlos de una vez.');
}
