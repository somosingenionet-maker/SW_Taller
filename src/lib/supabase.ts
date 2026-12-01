import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { EVENTO_SIN_SUSCRIPCION, esRechazoSinSuscripcion } from './errores';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

if (!url || !anonKey) {
  throw new Error(
    'Faltan VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. Copia .env.example a .env.local y rellena las claves.'
  );
}

/**
 * fetch que avisa a la app cuando el servidor rechaza un guardado por falta de suscripción (cuenta
 * recién creada sin pagar, o suscripción terminada). Muchas pantallas capturan el error y enseñan su
 * propio mensaje; así, además, App abre siempre la misma ventana clara con el botón para suscribirse.
 */
const fetchConAvisoSuscripcion: typeof fetch = async (entrada, init) => {
  const resp = await fetch(entrada, init);
  if (resp.status === 400 || resp.status === 403) {
    resp.clone().text()
      .then((cuerpo) => { if (esRechazoSinSuscripcion(cuerpo)) window.dispatchEvent(new Event(EVENTO_SIN_SUSCRIPCION)); })
      .catch(() => { /* cuerpo ilegible: nada que avisar */ });
  }
  return resp;
};

/** Cliente Supabase tipado con el esquema de la base de datos. */
export const supabase = createClient<Database>(url, anonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
  global: { fetch: fetchConAvisoSuscripcion },
});

/**
 * Cliente aparte, sin sesión guardada, solo para comprobar una contraseña (cambio de contraseña desde
 * dentro). Iniciar sesión con el cliente principal sustituiría la sesión en curso por una nueva sin
 * segundo factor y dejaría fuera, a mitad de trabajo, a quien tiene la verificación en dos pasos.
 */
export function crearClienteSinSesion() {
  return createClient<Database>(url as string, anonKey as string, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'doonty-comprobacion' },
  });
}
