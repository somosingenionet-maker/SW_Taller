import { test, expect, type Page } from '@playwright/test';
import { login, irA } from '../../e2e/helpers';

// Capturas del taller de demostración para el vídeo. No guarda nada: la aceptación del presupuesto se simula
// interceptando la llamada al portal. Uso:
//   CAPTURAS_DIR=… PORTAL_LAURA=<token> PORTAL_JAVIER=<token> npx playwright test -c scripts/demo/playwright.capturas.config.ts
const DIR = process.env.CAPTURAS_DIR ?? 'capturas';
const foto = (page: Page, nombre: string) => page.screenshot({ path: `${DIR}/${nombre}.png` });
const quieto = (page: Page, ms = 1200) => page.waitForTimeout(ms);

async function abrirOrden(page: Page, numero: string) {
  // Se recarga: la ficha anterior deja una capa encima del menú.
  await page.goto('/');
  await expect(page.getByTestId('marco-nuevo')).toBeVisible({ timeout: 20_000 });
  await irA(page, 'En el taller');
  const busqueda = page.waitForResponse((r) => r.url().includes('/rpc/buscar_ordenes') && (r.request().postData() ?? '').includes(numero), { timeout: 15_000 });
  await page.getByPlaceholder('Buscar por número, matrícula o cliente...').fill(numero);
  await busqueda;
  await page.locator('table tbody tr').filter({ hasText: numero }).first().click();
}

test.describe('escritorio', () => {
  test.use({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });

  test('pantallas del taller', async ({ page }) => {
    await login(page);
    await expect(page.getByText('Para mover hoy')).toBeVisible({ timeout: 20_000 });
    await quieto(page, 2500);
    await foto(page, 'hoy');

    await irA(page, 'En el taller');
    await page.getByTitle('Vista de tablero').click();
    await expect(page.getByTestId('tablero-taller')).toBeVisible({ timeout: 15_000 });
    await quieto(page);
    await foto(page, 'tablero');
    await page.getByTitle('Vista de lista').click();

    await abrirOrden(page, 'OT-2026-025');
    const insp = page.getByTestId('inspeccion-orden');
    await expect(insp).toBeVisible({ timeout: 15_000 });
    await insp.scrollIntoViewIfNeeded();
    await quieto(page);
    await foto(page, 'inspeccion');
    await page.keyboard.press('Escape');

    await abrirOrden(page, 'OT-2026-018');
    const bloque = page.getByTestId('bloque-factura');
    await expect(bloque).toContainText('aún no tiene factura', { timeout: 15_000 });
    await bloque.scrollIntoViewIfNeeded();
    await quieto(page);
    await foto(page, 'orden-facturar');
    await bloque.getByTestId('facturar-orden').click();
    await expect(page.getByRole('button', { name: 'Guardar factura' })).toBeVisible({ timeout: 15_000 });
    await quieto(page);
    await foto(page, 'factura-nueva');
    await page.getByRole('button', { name: 'Cancelar' }).last().click();

    await page.goto('/');
    await expect(page.getByTestId('marco-nuevo')).toBeVisible({ timeout: 20_000 });
    await irA(page, 'Facturas');
    await quieto(page, 2000);
    await foto(page, 'facturas');

    await irA(page, 'Avisos');
    await quieto(page, 1500);
    await foto(page, 'avisos');
    await page.getByRole('tab', { name: /Programados/ }).click();
    await quieto(page);
    await foto(page, 'avisos-programados');

    await irA(page, 'Rentabilidad');
    await quieto(page, 2500);
    await foto(page, 'rentabilidad');

    await irA(page, 'Citas');
    await quieto(page, 1500);
    await foto(page, 'citas');
  });

  test('y además: más pantallas', async ({ page }) => {
    await login(page);
    await expect(page.getByText('Para mover hoy')).toBeVisible({ timeout: 20_000 });

    await irA(page, 'Inventario');
    await quieto(page, 2000);
    await foto(page, 'inventario');

    await irA(page, 'Compras');
    await quieto(page, 2000);
    await foto(page, 'compras');
    await page.getByRole('tab', { name: 'Proveedores' }).click();
    await quieto(page, 1500);
    await foto(page, 'proveedores');

    await irA(page, 'Facturas');
    await page.getByTestId('exportar-gestoria-abrir').click();
    // Abre en el trimestre anterior; las facturas de la demo están en el 4.º.
    await page.getByLabel('Trimestre').selectOption('4');
    await quieto(page, 2500);
    await foto(page, 'gestoria');
    await page.keyboard.press('Escape');

    await abrirOrden(page, 'OT-2026-026');
    await expect(page.getByTestId('chip-pre-itv')).toBeVisible({ timeout: 15_000 });
    await quieto(page);
    await foto(page, 'pre-itv');

    await page.goto('/reservar/taller-ejemplo');
    await quieto(page, 3500);
    await foto(page, 'reserva');
  });
});

test.describe('móvil', () => {
  test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });

  test('portal del cliente: acepta el presupuesto (simulado)', async ({ page }) => {
    // La respuesta se simula: el presupuesto real no cambia.
    await page.route('**/functions/v1/portal-cliente', async (route) => {
      if ((route.request().postData() ?? '').includes('responder_presupuesto')) return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
      return route.continue();
    });
    await page.goto(`/portal/${process.env.PORTAL_LAURA}`);
    await expect(page.getByText('Aceptar presupuesto')).toBeVisible({ timeout: 20_000 });
    await quieto(page, 1500);
    await foto(page, 'portal-cliente');
    await page.getByRole('checkbox').last().check();
    await quieto(page, 500);
    await foto(page, 'portal-cliente-marcado');
    await page.getByRole('button', { name: 'Aceptar presupuesto' }).click();
    await expect(page.getByText(/Presupuesto aceptado/)).toBeVisible({ timeout: 15_000 });
    await quieto(page, 800);
    await foto(page, 'portal-cliente-aceptado');
  });

  test('portal del mecánico', async ({ page }) => {
    await page.goto(`/mecanico/${process.env.PORTAL_JAVIER}`);
    await expect(page.getByText('Hola, Javier Molina')).toBeVisible({ timeout: 20_000 });
    await quieto(page, 1500);
    await foto(page, 'mecanico');
    // Javier tiene dos coches: se abre la tarjeta del Peugeot (el que está en reparación, con inspección).
    if (!(await page.getByTestId('inspeccion-mecanico').count())) await page.getByText('Peugeot 308').first().click();
    const insp = page.getByTestId('inspeccion-mecanico');
    await insp.scrollIntoViewIfNeeded();
    await insp.getByRole('button').first().click();
    await quieto(page, 800);
    await insp.getByText('Frenos').first().click().catch(() => undefined);
    await quieto(page, 400);
    await insp.getByText('Pastillas delanteras').first().scrollIntoViewIfNeeded().catch(() => undefined);
    await quieto(page, 800);
    await foto(page, 'mecanico-inspeccion');
  });
});
