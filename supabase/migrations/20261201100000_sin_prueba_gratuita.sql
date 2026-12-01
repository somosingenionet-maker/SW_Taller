-- Doonty Motor deja de ofrecer prueba gratuita (decisión de Daniel, 2026-12-01). Un taller que se
-- registra crea su cuenta, pero no puede guardar nada hasta que se suscribe: queda en el estado
-- «pendiente» (sin suscribir todavía) con el acceso ya vencido, y el disparador de solo lectura de
-- siempre le impide escribir. El webhook de Stripe lo pasa a «activa» al cobrar.

-- 0. Se quita la regla de estados antigua (no admite «pendiente»); se vuelve a poner en el paso 2.
alter table public.empresas drop constraint empresas_estado_suscripcion_check;

-- 1. Las cuentas que seguían en prueba sin haberse suscrito pasan a pendientes, sin acceso de escritura.
update public.empresas
   set estado_suscripcion = 'pendiente',
       acceso_hasta = least(acceso_hasta, now())
 where estado_suscripcion = 'prueba'
   and stripe_subscription_id is null;

-- Una que ya tuviera suscripción y siguiera marcada «prueba» (no debería existir) pasa a cancelada:
-- su acceso real lo sigue marcando acceso_hasta.
update public.empresas
   set estado_suscripcion = 'cancelada'
 where estado_suscripcion = 'prueba';

-- 2. Estados posibles: ya no hay «prueba».
alter table public.empresas add constraint empresas_estado_suscripcion_check
  check (estado_suscripcion in ('pendiente', 'activa', 'impago', 'cancelada'));

-- 3. La columna de fin de prueba ya no tiene uso.
alter table public.empresas drop column prueba_hasta;

-- 4. Estado que ve la aplicación. «pendiente» va antes de «vencida»: su acceso nace vencido.
create or replace function public.mi_suscripcion()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'estado', case
      when e.acceso_hasta is null then 'sin_limite'
      when e.estado_suscripcion = 'pendiente' and (e.acceso_hasta <= now()) then 'pendiente'
      when e.acceso_hasta <= now() then 'vencida'
      else e.estado_suscripcion
    end,
    'estadoStripe', e.estado_suscripcion,
    'accesoHasta', e.acceso_hasta,
    'periodoFin', e.periodo_fin,
    'plan', e.plan_facturacion,
    'cancelarAlFinal', e.cancelar_al_final,
    'tieneCliente', e.stripe_customer_id is not null,
    'puedeEscribir', (e.acceso_hasta is null or e.acceso_hasta > now())
  )
  from public.empresas e
  where e.id = public.mi_empresa_id()
$$;

-- 5. Mensaje del bloqueo de escritura: ya no habla de «periodo de prueba».
create or replace function public.exigir_suscripcion_activa()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.es_super_admin() or public.suscripcion_activa() then
    return null;
  end if;
  raise exception 'Tu cuenta no tiene una suscripción activa, así que no se pueden guardar cambios. Puedes consultar y exportar tus datos. Suscríbete desde el botón «Suscripción».'
    using errcode = 'P0001', hint = 'suscripcion_vencida';
end;
$$;
revoke all on function public.exigir_suscripcion_activa() from public, anon, authenticated;
