-- Vacía el taller de demostración (emp-demo) sin tocar la empresa, su logo ni los usuarios.
-- Quita la protección de facturas SOLO dentro de esta operación: son facturas de prueba, no reales.
do $$ declare e text := 'emp-demo';
begin
  alter table public.facturas disable trigger trg_facturas_no_borrar;
  alter table public.lineas_factura disable trigger trg_lineas_factura_inmutable;
  alter table public.factura_ot disable trigger trg_factura_ot_inmutable;
  delete from public.registros_facturacion where empresa_id = e;
  delete from public.facturas where empresa_id = e;
  delete from public.notificaciones_cliente where empresa_id = e;
  delete from public.avisos_cliente where empresa_id = e;
  delete from public.citas where empresa_id = e;
  delete from public.inspeccion_puntos where empresa_id = e;
  delete from public.inspecciones where empresa_id = e;
  delete from public.ordenes_trabajo where empresa_id = e;
  delete from public.alertas where empresa_id = e;
  delete from public.compra_adjuntos where empresa_id = e;
  delete from public.compras where empresa_id = e;
  delete from public.proveedores where empresa_id = e;
  delete from public.productos where empresa_id = e;
  delete from public.vehiculos where empresa_id = e;
  delete from public.clientes where empresa_id = e;
  delete from public.tecnicos where empresa_id = e;
  delete from public.plantilla_inspeccion_puntos where empresa_id = e;
  delete from public.plantillas_inspeccion where empresa_id = e;
  alter table public.facturas enable trigger trg_facturas_no_borrar;
  alter table public.lineas_factura enable trigger trg_lineas_factura_inmutable;
  alter table public.factura_ot enable trigger trg_factura_ot_inmutable;
  update public.empresas set siguiente_numero_factura = 1, ultimo_hash_factura = null where id = e;
end $$;
