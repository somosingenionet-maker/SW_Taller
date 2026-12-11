import { defineConfig, devices } from '@playwright/test';
try { process.loadEnvFile('.env.e2e.local'); } catch { /* sin fichero: fallará el login con un mensaje claro */ }
// Capturas de pantalla para el vídeo de presentación (no forman parte de las pruebas).
export default defineConfig({
  testDir: '.',
  testMatch: 'capturas.spec.ts',
  workers: 1,
  timeout: 180_000,
  reporter: 'list',
  use: { baseURL: process.env.CAPTURAS_URL ?? 'https://motor.doonty.com', ...devices['Desktop Chrome'], locale: 'es-ES', timezoneId: 'Europe/Madrid' },
});
