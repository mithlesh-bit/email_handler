/*
  # Enable pg_net Extension for HTTP Requests

  1. Setup
    - Enables the pg_net extension
    - Required for cron jobs to make HTTP requests to edge functions

  2. Purpose
    - Allows database to make outbound HTTP calls
    - Used by cron jobs to trigger the auto-scheduler function
*/

-- Enable pg_net extension for HTTP requests
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Grant usage to required roles
GRANT USAGE ON SCHEMA extensions TO postgres, anon, authenticated, service_role;