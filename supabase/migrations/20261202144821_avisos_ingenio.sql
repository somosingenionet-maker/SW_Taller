-- Cola de avisos de cobro a InGenio Admin (el programa de facturación de Daniel, proyecto aparte). El webhook de Stripe
-- guarda aquí cada cobro (invoice.paid > 0 o pago único) y lo envía firmado; si InGenio no responde queda «pendiente» y
-- lo reintenta la función `avisos-ingenio` cada hora. «rechazado» = InGenio respondió 400: hay algo que corregir.
-- Solo la usan las Edge Functions con la clave de servicio: RLS activado y sin políticas (nadie más la ve).
create table public.avisos_ingenio (
  stripe_id      text primary key,                       -- id de la factura (in_…) o del payment_intent (pi_…)
  empresa_id     text references public.empresas(id) on delete set null,
  datos          jsonb not null,                         -- el JSON del aviso, sin firmar (se firma al enviar)
  estado         text not null default 'pendiente' check (estado in ('pendiente', 'hecho', 'rechazado')),
  intentos       integer not null default 0,
  ultimo_error   text,
  respuesta      jsonb,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  hecho_en       timestamptz
);

create index avisos_ingenio_pendientes on public.avisos_ingenio (creado_en) where estado = 'pendiente';

alter table public.avisos_ingenio enable row level security;
revoke all on public.avisos_ingenio from anon, authenticated;
