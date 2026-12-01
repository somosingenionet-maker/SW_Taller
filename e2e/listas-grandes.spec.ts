import { test, expect } from '@playwright/test';
import { irA, login } from './helpers';

// La API de Supabase devuelve como mucho 1000 filas por petición y corta el resto sin avisar: un taller con
// 2.345 clientes veía solo 1.000. Se simula esa API (con su límite) para no crear miles de clientes de verdad.
const TOTAL = 2345;
const MAX_FILAS_API = 1000;

const cliente = (i: number) => ({
  id: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`,
  nombre: `Masivo${i}`, apellidos: 'Prueba Lista', nif_nie_pasaporte: `X${String(i).padStart(7, '0')}`,
  correo: null, telefono: null, direccion: null, ciudad: null, pais: null,
  fecha_registro: '2026-01-01', portal_token: null, no_avisar: false,
  interacciones_cliente: [], cliente_vehiculo: [],
});

test('la lista de clientes trae más de 1000 (por páginas)', async ({ page }) => {
  const pedidas: string[] = [];
  await page.route('**/rest/v1/clientes?*', (r) => {
    const url = new URL(r.request().url());
    // Solo el listado completo (no la ficha de un cliente ni otras consultas).
    if (r.request().method() !== 'GET' || url.searchParams.has('id') || !url.searchParams.get('select')?.includes('interacciones_cliente')) {
      return r.fallback();
    }
    const offset = Number(url.searchParams.get('offset') ?? 0);
    const limit = Math.min(Number(url.searchParams.get('limit') ?? MAX_FILAS_API), MAX_FILAS_API);
    pedidas.push(`${offset}+${limit}`);
    const filas = Array.from({ length: Math.max(0, Math.min(limit, TOTAL - offset)) }, (_, k) => cliente(offset + k + 1));
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(filas) });
  });

  await login(page);
  await irA(page, 'Clientes');
  await expect(page.getByText(`${TOTAL} clientes registrados`)).toBeVisible({ timeout: 20_000 });
  expect(pedidas.length).toBeGreaterThanOrEqual(3); // 0-999, 1000-1999, 2000-2344

  // El último (el que antes quedaba fuera) se encuentra con el buscador.
  await page.getByPlaceholder(/Buscar/).first().fill(`Masivo${TOTAL}`);
  await expect(page.getByText(`Masivo${TOTAL}`).first()).toBeVisible();
});
