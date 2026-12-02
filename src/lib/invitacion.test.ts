import { afterEach, describe, expect, it, vi } from 'vitest';

function almacen(inicial: Record<string, string> = {}) {
  const datos = { ...inicial };
  return {
    datos,
    getItem: (k: string) => datos[k] ?? null,
    setItem: (k: string, v: string) => { datos[k] = v; },
    removeItem: (k: string) => { delete datos[k]; },
  };
}

async function cargar(hash: string, search = '', guardado: Record<string, string> = {}) {
  vi.resetModules();
  vi.stubGlobal('window', { location: { hash, search } });
  const ss = almacen(guardado);
  vi.stubGlobal('sessionStorage', ss);
  return { ...(await import('./invitacion')), ss };
}
afterEach(() => vi.unstubAllGlobals());

describe('invitacion', () => {
  it('detecta el enlace de invitación en el fragmento', async () => {
    expect((await cargar('#access_token=abc&type=invite&expires_in=3600')).llegaDeInvitacion).toBe(true);
    expect((await cargar('#type=invite')).llegaDeInvitacion).toBe(true);
  });
  it('no confunde recuperación ni acceso normal con una invitación', async () => {
    expect((await cargar('#access_token=abc&type=recovery')).llegaDeInvitacion).toBe(false);
    expect((await cargar('')).llegaDeInvitacion).toBe(false);
    expect((await cargar('#subtype=invite_x')).llegaDeInvitacion).toBe(false);
  });
  it('avisa si el enlace caducó', async () => {
    expect((await cargar('#error=access_denied&error_code=otp_expired')).errorDeEnlace).toContain('caducado');
    expect((await cargar('#access_token=abc&type=invite')).errorDeEnlace).toBeNull();
  });
});

describe('pedir contraseña al llegar desde el correo', () => {
  it('el enlace de «¿Olvidaste tu contraseña?» pide la contraseña nueva', async () => {
    const m = await cargar('#access_token=abc&expires_in=3600&refresh_token=r&token_type=bearer&type=recovery');
    expect(m.llegaDeRecuperacion).toBe(true);
    expect(m.debeElegirPassword()).toBe(true);
  });
  it('el enlace de invitación también la pide', async () => {
    expect((await cargar('#access_token=abc&type=invite')).debeElegirPassword()).toBe(true);
  });
  it('un acceso normal no la pide', async () => {
    const m = await cargar('');
    expect(m.llegaDeRecuperacion).toBe(false);
    expect(m.debeElegirPassword()).toBe(false);
  });
  it('si recarga la página antes de guardarla, la sigue pidiendo; al guardarla deja de pedirla', async () => {
    const primera = await cargar('#access_token=abc&type=recovery');
    expect(primera.debeElegirPassword()).toBe(true);
    const recarga = await cargar('', '', primera.ss.datos);
    expect(recarga.debeElegirPassword()).toBe(true);
    recarga.passwordElegida();
    const otra = await cargar('', '', recarga.ss.datos);
    expect(otra.debeElegirPassword()).toBe(false);
  });
  it('un enlace caducado no la pide (no hay sesión con la que guardarla)', async () => {
    const m = await cargar('#error=access_denied&error_code=otp_expired&type=recovery', '', { 'doonty-elegir-clave': '1' });
    expect(m.debeElegirPassword()).toBe(false);
    expect(m.ss.datos['doonty-elegir-clave']).toBeUndefined();
  });
  it('sin almacenamiento en el navegador no rompe', async () => {
    vi.resetModules();
    vi.stubGlobal('window', { location: { hash: '#access_token=abc&type=recovery', search: '' } });
    vi.stubGlobal('sessionStorage', { getItem: () => { throw new Error('bloqueado'); }, setItem: () => { throw new Error('bloqueado'); }, removeItem: () => { throw new Error('bloqueado'); } });
    const m = await import('./invitacion');
    expect(m.debeElegirPassword()).toBe(true);
    expect(() => m.passwordElegida()).not.toThrow();
  });
});
