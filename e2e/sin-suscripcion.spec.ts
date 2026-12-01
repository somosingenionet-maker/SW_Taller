import { test, expect } from '@playwright/test';
import { irA, login } from './helpers';

// Cuenta sin suscripción (recién registrada sin pagar): al intentar guardar, el servidor lo rechaza y la app
// abre la ventana «Suscríbete para empezar a usar Doonty Motor» con el botón para pagar. El taller de pruebas
// sí tiene suscripción, así que se simula la respuesta real del servidor: no se guarda nada.
const RECHAZO = {
  code: 'P0001',
  details: null,
  hint: 'suscripcion_vencida',
  message: 'Tu cuenta no tiene una suscripción activa, así que no se pueden guardar cambios. Puedes consultar y exportar tus datos. Suscríbete desde el botón «Suscripción».',
};

test('sin suscripción: guardar abre la ventana para suscribirse', async ({ page }) => {
  await page.route('**/rest/v1/rpc/mi_suscripcion', (r) => r.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({
      estado: 'pendiente', estadoStripe: 'pendiente', accesoHasta: new Date().toISOString(), periodoFin: null,
      plan: null, cancelarAlFinal: false, tieneCliente: false, puedeEscribir: false,
    }),
  }));
  await page.route('**/rest/v1/clientes?select=id', (r) => (r.request().method() === 'POST'
    ? r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify(RECHAZO) })
    : r.fallback()));

  await login(page);
  await expect(page.getByText('Tu cuenta está creada. Para empezar a trabajar con Doonty Motor, suscríbete')).toBeVisible({ timeout: 15_000 });

  await irA(page, 'Clientes');
  await page.getByRole('button', { name: /Nuevo Cliente/ }).first().click();
  const alta = page.locator('form').filter({ has: page.getByRole('button', { name: /Crear Ficha CRM/ }) });
  await alta.getByPlaceholder('p. ej. Pilar').first().fill('Prueba');
  await alta.getByPlaceholder('p. ej. Ramos Ortiz').first().fill('Sin Suscripción');
  await alta.getByPlaceholder('p. ej. 12345678W o NIE').fill('12345678Z');
  await alta.getByPlaceholder('p. ej. +34 600 000 000').fill('600000000');
  await alta.getByRole('button', { name: /Crear Ficha CRM/ }).click();

  const ventana = page.getByTestId('sin-suscripcion');
  await expect(ventana).toBeVisible();
  await expect(ventana.getByRole('heading', { name: 'Suscríbete para empezar a usar Doonty Motor' })).toBeVisible();
  await expect(ventana).toContainText('no puedes guardar nada hasta que pagues la suscripción');
  await page.waitForTimeout(400); // fin de la animación, para la captura
  if (process.env.E2E_CAPTURAS) await page.screenshot({ path: `${process.env.E2E_CAPTURAS}/sin-suscripcion.png` });

  // «Suscribirme» lleva al panel de pago (sin pagar).
  await ventana.getByRole('button', { name: 'Suscribirme' }).click();
  await expect(ventana).toBeHidden();
  await expect(page.getByRole('dialog', { name: 'Suscripción' })).toBeVisible();
  await expect(page.getByText('Pendiente de suscribirte')).toBeVisible();
});
