import { test, expect } from '@playwright/test';
import { credencialesE2E, menuPrincipal } from './helpers';

// El enlace del correo «¿Olvidaste tu contraseña?» abre la app con la sesión en el fragmento y `type=recovery`.
// Antes la app se perdía el aviso de Supabase (llega antes de que la app escuche) y entraba directa al panel
// sin dejar cambiar la contraseña. Se simula ese enlace con una sesión real del usuario de pruebas.
// No se cambia la contraseña ni se cierra la sesión (cerrarla las cerraría todas y molestaría a otras pruebas).
const URL_SB = process.env.VITE_SUPABASE_URL!;
const ANON = process.env.VITE_SUPABASE_ANON_KEY!;

async function enlaceDeRecuperacion() {
  const { email, password } = credencialesE2E();
  const r = await fetch(`${URL_SB}/auth/v1/token?grant_type=password`, {
    method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
  });
  if (!r.ok) throw new Error(`No se pudo iniciar sesión para la prueba: ${r.status}`);
  const s = await r.json() as { access_token: string; refresh_token: string; expires_in: number; expires_at: number };
  return `/#access_token=${s.access_token}&expires_at=${s.expires_at}&expires_in=${s.expires_in}&refresh_token=${s.refresh_token}&token_type=bearer&type=recovery`;
}

test('el enlace de recuperación pide la contraseña nueva en vez de entrar al panel', async ({ page }) => {
  await page.goto(await enlaceDeRecuperacion());
  await expect(page.getByRole('heading', { name: 'Nueva contraseña' })).toBeVisible({ timeout: 15_000 });
  await expect(menuPrincipal(page)).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Salir sin cambiarla' })).toBeVisible();
  // El fragmento con la sesión ya no está en la barra de direcciones…
  await expect.poll(() => new URL(page.url()).hash).not.toContain('access_token');
  // …y aun así, si recarga antes de guardarla, la sigue pidiendo.
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Nueva contraseña' })).toBeVisible({ timeout: 15_000 });
  await expect(menuPrincipal(page)).toHaveCount(0);
});

test('la contraseña nueva se valida antes de enviarla (no coinciden)', async ({ page }) => {
  await page.goto(await enlaceDeRecuperacion());
  await expect(page.getByRole('heading', { name: 'Nueva contraseña' })).toBeVisible({ timeout: 15_000 });
  await page.getByLabel('Nueva contraseña').fill('Una-Clave-Larga-2026!');
  await page.getByLabel('Confirmar contraseña').fill('Otra-Clave-Larga-2026!');
  await page.getByRole('button', { name: 'Guardar y entrar' }).click();
  await expect(page.getByRole('alert')).toHaveText('Las contraseñas no coinciden.');
});
