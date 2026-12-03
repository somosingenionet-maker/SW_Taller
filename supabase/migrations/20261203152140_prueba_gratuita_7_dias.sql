-- Vuelve la prueba gratuita, ahora de 7 días y sin tarjeta (decisión de Daniel, 2026-12-03).
-- Un taller que se registra queda en «prueba» con acceso de escritura hasta acceso_hasta (alta + 7
-- días). Al acabar, mi_suscripcion() lo ve como «vencida» (estadoStripe «prueba») y el disparador
-- de siempre le deja en solo lectura hasta que se suscribe. El webhook de Stripe lo pasa a «activa».
-- «pendiente» se mantiene por compatibilidad (cuentas creadas sin prueba entre el 1 y el 3 de diciembre).

-- 1. Estados posibles: vuelve «prueba».
alter table public.empresas drop constraint empresas_estado_suscripcion_check;
alter table public.empresas add constraint empresas_estado_suscripcion_check
  check (estado_suscripcion in ('prueba', 'pendiente', 'activa', 'impago', 'cancelada'));

-- 2. Correo «tu prueba termina pronto»: se anota cuándo se envió para no repetirlo.
alter table public.empresas add column if not exists aviso_fin_prueba_en timestamptz;

-- 3. Cron diario (08:00 UTC = 9:00 en invierno en Madrid): envía el aviso de fin de prueba.
select cron.schedule(
  'aviso-fin-prueba',
  '0 8 * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'edge_functions_base_url') || '/aviso-fin-prueba',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key'),
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_shared_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);
