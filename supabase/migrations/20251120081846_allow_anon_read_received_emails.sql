/*
  # Allow Anonymous Access to Received Emails

  1. Changes
    - Add policy to allow anonymous (anon) users to read received emails
    - Add policy to allow anonymous users to update received emails
    - Add policy to allow anonymous users to delete received emails

  2. Security
    - This allows the UI to work without authentication
    - Suitable for internal tools where authentication is not required
*/

DROP POLICY IF EXISTS "Authenticated users can read received emails" ON received_emails;
DROP POLICY IF EXISTS "Authenticated users can delete received emails" ON received_emails;

CREATE POLICY "Anyone can read received emails"
  ON received_emails FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Anyone can update received emails"
  ON received_emails FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can delete received emails"
  ON received_emails FOR DELETE
  TO anon, authenticated
  USING (true);
