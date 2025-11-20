/*
  # Fix Cron Jobs with Correct pg_net Syntax

  1. Setup
    - Creates 2 cron jobs using correct net.http_post syntax
    - One at :00 seconds, one at :30 seconds
    - Together they check every 30 seconds

  2. Function
    - Uses net.http_post (pg_net is installed in net schema by default)
    - Automatically sends scheduled emails
*/

-- Create first cron job (runs at :00 of each minute)
SELECT cron.schedule(
  'auto-send-scheduled-emails-1',
  '* * * * *',
  $$
  SELECT
    net.http_post(
      url := 'https://qbpqgmmyfhnixagpanrv.supabase.co/functions/v1/email-auto-scheduler',
      headers := '{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFicHFnbW15ZmhuaXhhZ3BhbnJ2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM0ODk3ODcsImV4cCI6MjA3OTA2NTc4N30.rxJfkFHfVdq11z4bv8dULcYAyyzMp82JN8q3qXSaz6I"}'::jsonb,
      body := '{}'::jsonb
    );
  $$
);

-- Create second cron job (runs at :30 of each minute)
SELECT cron.schedule(
  'auto-send-scheduled-emails-2',
  '* * * * *',
  $$
  SELECT pg_sleep(30);
  SELECT
    net.http_post(
      url := 'https://qbpqgmmyfhnixagpanrv.supabase.co/functions/v1/email-auto-scheduler',
      headers := '{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFicHFnbW15ZmhuaXhhZ3BhbnJ2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM0ODk3ODcsImV4cCI6MjA3OTA2NTc4N30.rxJfkFHfVdq11z4bv8dULcYAyyzMp82JN8q3qXSaz6I"}'::jsonb,
      body := '{}'::jsonb
    );
  $$
);