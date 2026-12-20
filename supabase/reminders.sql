-- Run this once in the SQL Editor AFTER deploying the send-reminders function.
-- It asks Supabase to run the reminder sender every 15 minutes.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule('send-reminders') where exists (select 1 from cron.job where jobname = 'send-reminders');
select cron.schedule(
  'send-reminders',
  '*/15 * * * *',
  $$ select net.http_post(url := 'https://uealifwtqifysfamvogx.supabase.co/functions/v1/send-reminders', body := '{}'::jsonb) $$
);
