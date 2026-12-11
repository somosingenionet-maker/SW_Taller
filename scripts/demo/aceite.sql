-- Tras cargar: las órdenes entran ya entregadas, así que se anota a mano el último cambio de aceite de cada coche.
with ult as (
  select distinct on (o.vehiculo_id) o.vehiculo_id, o.fecha_entrega, o.kilometraje_entrada
  from public.ordenes_trabajo o where o.empresa_id = 'emp-demo' and o.estado = 'entregado' and o.es_cambio_aceite
  order by o.vehiculo_id, o.fecha_entrega desc)
update public.vehiculos v set aceite_ultima_fecha = u.fecha_entrega, aceite_ultimo_km = u.kilometraje_entrada,
  aceite_proxima_fecha = (u.fecha_entrega + interval '1 year')::date, aceite_proximo_km = u.kilometraje_entrada + 15000
from ult u where v.id = u.vehiculo_id and v.empresa_id = 'emp-demo';
