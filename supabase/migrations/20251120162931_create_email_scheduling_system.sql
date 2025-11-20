/*
  # Email Scheduling System

  1. New Tables
    - `scheduled_emails`
      - `id` (uuid, primary key)
      - `session_id` (uuid, nullable) - Link to chat session if scheduled via chat
      - `user_id` (uuid, nullable) - For future multi-user support
      - `recipients` (jsonb) - Array of recipient objects [{email, name, context}]
      - `cc` (jsonb, nullable) - Array of CC recipients
      - `subject` (text) - Email subject
      - `message` (text) - Email body/message
      - `html_content` (text, nullable) - HTML version if provided
      - `template` (text, nullable) - Template type (modern, minimal, etc)
      - `template_data` (jsonb, nullable) - Template variables
      - `scheduled_for` (timestamptz) - When to send the email
      - `status` (text) - scheduled, sending, sent, failed, cancelled
      - `created_at` (timestamptz) - When scheduled
      - `sent_at` (timestamptz, nullable) - When actually sent
      - `error_message` (text, nullable) - Error if failed
      - `metadata` (jsonb, nullable) - Additional data (from_email, from_name, etc)

  2. Security
    - Enable RLS on `scheduled_emails` table
    - Allow anonymous read/write for now (can be restricted later)
    - Policies ensure data access control

  3. Indexes
    - Index on `scheduled_for` and `status` for efficient worker queries
    - Index on `session_id` for chat integration
    - Index on `created_at` for sorting

  4. Notes
    - Does NOT affect existing email sending
    - Scheduling is completely optional
    - Works for single and bulk emails
    - Status flow: scheduled → sending → sent/failed
    - Can be cancelled before scheduled_for time
*/

-- Create scheduled_emails table
CREATE TABLE IF NOT EXISTS scheduled_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid DEFAULT NULL,
  user_id uuid DEFAULT NULL,
  recipients jsonb NOT NULL,
  cc jsonb DEFAULT NULL,
  subject text NOT NULL,
  message text NOT NULL,
  html_content text DEFAULT NULL,
  template text DEFAULT NULL,
  template_data jsonb DEFAULT NULL,
  scheduled_for timestamptz NOT NULL,
  status text DEFAULT 'scheduled',
  created_at timestamptz DEFAULT now(),
  sent_at timestamptz DEFAULT NULL,
  error_message text DEFAULT NULL,
  metadata jsonb DEFAULT NULL,
  CONSTRAINT valid_status CHECK (status IN ('scheduled', 'sending', 'sent', 'failed', 'cancelled'))
);

-- Enable RLS
ALTER TABLE scheduled_emails ENABLE ROW LEVEL SECURITY;

-- Policies for scheduled_emails
CREATE POLICY "Allow anonymous to read scheduled emails"
  ON scheduled_emails
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow anonymous to insert scheduled emails"
  ON scheduled_emails
  FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Allow anonymous to update scheduled emails"
  ON scheduled_emails
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow anonymous to delete scheduled emails"
  ON scheduled_emails
  FOR DELETE
  TO anon
  USING (true);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_scheduled_emails_scheduled_for ON scheduled_emails(scheduled_for) WHERE status = 'scheduled';
CREATE INDEX IF NOT EXISTS idx_scheduled_emails_status ON scheduled_emails(status);
CREATE INDEX IF NOT EXISTS idx_scheduled_emails_session_id ON scheduled_emails(session_id);
CREATE INDEX IF NOT EXISTS idx_scheduled_emails_created_at ON scheduled_emails(created_at DESC);