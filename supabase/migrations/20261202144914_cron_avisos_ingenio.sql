-- Reintento de avisos a InGenio pendientes, cada hora (minuto 20). Va aparte para aplicarla DESPUÉS de desplegar la Edge
-- Function `avisos-ingenio`: el cron nunca llama a una función que aún no existe.
select cron.schedule(
  'avisos-ingenio',
  '20 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'edge_functions_base_url') || '/avisos-ingenio',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'service_role_key'),
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_shared_secret')
    ),
    body := '{}'::jsonb
  );
  $$
);
