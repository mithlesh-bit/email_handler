/*
  # Update Received Emails Policies for Webhook Access

  1. Changes
    - Update RLS policies to allow anonymous insert for webhook
    - Keep authenticated user access for reading

  2. Security
    - Webhooks can insert received emails
    - Authenticated users can read all received emails
*/

DROP POLICY IF EXISTS "Anyone can insert received emails" ON received_emails;
DROP POLICY IF EXISTS "Anyone can read received emails" ON received_emails;
DROP POLICY IF EXISTS "Anyone can update received emails" ON received_emails;

CREATE POLICY "Allow webhook to insert received emails"
  ON received_emails FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can read received emails"
  ON received_emails FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Service role can update received emails"
  ON received_emails FOR UPDATE
  TO service_role
  USING (true)
  WITH CHECK (true);
