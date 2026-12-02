// El enlace del correo de invitación/alta abre la app con `#…type=invite`, y el de «¿Olvidaste tu contraseña?» con
// `#…type=recovery`. Supabase borra ese fragmento en cuanto lee la sesión, así que se captura al cargar la página,
// antes de que se cree el cliente de Supabase (este módulo debe importarse el primero en main.tsx).
//
// No basta con el evento PASSWORD_RECOVERY de Supabase: se emite justo al arrancar el cliente y la app (que se carga
// aparte) suele suscribirse después, así que se perdía y el enlace de recuperación entraba directo al panel sin pedir
// la contraseña nueva.
const url = typeof window !== 'undefined' ? window.location.hash + window.location.search : '';

/** true si el usuario llega desde el enlace de invitación y debe elegir su contraseña. */
export const llegaDeInvitacion = /(^|[#&?])type=invite(&|$)/.test(url);

/** true si el usuario llega desde el enlace de «¿Olvidaste tu contraseña?» y debe elegir una nueva. */
export const llegaDeRecuperacion = /(^|[#&?])type=recovery(&|$)/.test(url);

/** Mensaje si el enlace del correo ya caducó o se usó; null en caso contrario. */
export const errorDeEnlace: string | null = /error_code=otp_expired|error=access_denied/.test(url)
  ? 'El enlace del correo ha caducado o ya se usó. Pulsa «¿Olvidaste tu contraseña?» para recibir uno nuevo.'
  : null;

// Si recarga la página antes de guardar la contraseña, el fragmento ya no está: se recuerda en la pestaña hasta guardarla.
const CLAVE = 'doonty-elegir-clave';
function leerPendiente(): boolean {
  try { return sessionStorage.getItem(CLAVE) === '1'; } catch { return false; }
}
function guardarPendiente(si: boolean) {
  try { if (si) sessionStorage.setItem(CLAVE, '1'); else sessionStorage.removeItem(CLAVE); } catch { /* sin almacenamiento: solo esta carga */ }
}

/** true si hay que pedir la contraseña (nueva o la primera) antes de dejar entrar al panel. */
export function debeElegirPassword(): boolean {
  if (errorDeEnlace) { guardarPendiente(false); return false; }
  if (llegaDeInvitacion || llegaDeRecuperacion) { guardarPendiente(true); return true; }
  return leerPendiente();
}

/** Se llama al guardar la contraseña (o al salir sin hacerlo): deja de pedirla. */
export function passwordElegida() {
  guardarPendiente(false);
}
