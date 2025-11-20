/*
  # Fix Cron Jobs to Use pg_net Extension

  1. Setup
    - Creates 2 cron jobs that run every minute
    - One at :00 seconds, one at :30 seconds
    - Together they check every 30 seconds

  2. Function
    - Uses extensions.http_post (pg_net) instead of net.http_post
    - Automatically sends scheduled emails
    - No manual intervention needed
*/

-- Create first cron job (runs at :00 of each minute)
SELECT cron.schedule(
  'auto-send-scheduled-emails-1',
  '* * * * *',
  $$
  SELECT
    extensions.http_post(
      url:='https://qbpqgmmyfhnixagpanrv.supabase.co/functions/v1/email-auto-scheduler',
      headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFicHFnbW15ZmhuaXhhZ3BhbnJ2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM0ODk3ODcsImV4cCI6MjA3OTA2NTc4N30.rxJfkFHfVdq11z4bv8dULcYAyyzMp82JN8q3qXSaz6I"}'::jsonb,
      body:='{}'::jsonb
    ) as request_id;
  $$
);

-- Create second cron job (runs at :30 of each minute)
SELECT cron.schedule(
  'auto-send-scheduled-emails-2',
  '* * * * *',
  $$
  SELECT pg_sleep(30);
  SELECT
    extensions.http_post(
      url:='https://qbpqgmmyfhnixagpanrv.supabase.co/functions/v1/email-auto-scheduler',
      headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFicHFnbW15ZmhuaXhhZ3BhbnJ2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM0ODk3ODcsImV4cCI6MjA3OTA2NTc4N30.rxJfkFHfVdq11z4bv8dULcYAyyzMp82JN8q3qXSaz6I"}'::jsonb,
      body:='{}'::jsonb
    ) as request_id;
  $$
);