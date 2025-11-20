/*
  # Create Auto Scheduler Cron Job

  1. Setup
    - Creates a cron job that runs every 30 seconds
    - Automatically checks for scheduled emails that are due
    - Sends emails at their scheduled time

  2. Function
    - Runs the email-auto-scheduler edge function
    - No manual intervention needed
    - Processes emails within 30 seconds of scheduled time
*/

-- Enable pg_cron extension if not already enabled
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Create the cron job to run every 30 seconds
-- Note: pg_cron runs at minute intervals, so we'll create 2 jobs offset by 30 seconds
SELECT cron.schedule(
  'auto-send-scheduled-emails-1',
  '* * * * *', -- Every minute at :00
  $$
  SELECT
    net.http_post(
      url:='https://qbpqgmmyfhnixagpanrv.supabase.co/functions/v1/email-auto-scheduler',
      headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFicHFnbW15ZmhuaXhhZ3BhbnJ2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM0ODk3ODcsImV4cCI6MjA3OTA2NTc4N30.rxJfkFHfVdq11z4bv8dULcYAyyzMp82JN8q3qXSaz6I"}'::jsonb,
      body:='{}'::jsonb
    ) as request_id;
  $$
);

-- Since pg_cron only supports minute-level precision, we'll use pg_trgm for 30-second intervals
-- Create a second job that waits 30 seconds
SELECT cron.schedule(
  'auto-send-scheduled-emails-2',
  '* * * * *', -- Every minute at :00
  $$
  SELECT pg_sleep(30); -- Wait 30 seconds
  SELECT
    net.http_post(
      url:='https://qbpqgmmyfhnixagpanrv.supabase.co/functions/v1/email-auto-scheduler',
      headers:='{"Content-Type": "application/json", "Authorization": "Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFicHFnbW15ZmhuaXhhZ3BhbnJ2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjM0ODk3ODcsImV4cCI6MjA3OTA2NTc4N30.rxJfkFHfVdq11z4bv8dULcYAyyzMp82JN8q3qXSaz6I"}'::jsonb,
      body:='{}'::jsonb
    ) as request_id;
  $$
);