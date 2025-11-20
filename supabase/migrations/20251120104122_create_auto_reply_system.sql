/*
  # Auto-Reply System

  1. New Tables
    - `auto_reply_settings`
      - `id` (uuid, primary key)
      - `user_id` (uuid, nullable - for future multi-user support)
      - `enabled` (boolean) - Auto-reply on/off toggle
      - `reply_template` (text, nullable) - Custom template for AI to use
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

    - `auto_reply_history`
      - `id` (uuid, primary key)
      - `original_email_id` (uuid, references received_emails)
      - `sender_email` (text) - Who we replied to
      - `subject` (text) - Reply subject
      - `reply_content` (text) - The auto-generated reply
      - `sent_at` (timestamptz)
      - `success` (boolean) - Whether send was successful
      - `error_message` (text, nullable)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on both tables
    - Allow anonymous read/write for auto_reply_settings (single row system)
    - Allow anonymous read for auto_reply_history
    - Policies ensure data access control

  3. Important Notes
    - System supports single auto-reply per incoming email
    - History tracks all auto-reply attempts
    - Settings table maintains global auto-reply state
*/

-- Create auto_reply_settings table
CREATE TABLE IF NOT EXISTS auto_reply_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid DEFAULT NULL,
  enabled boolean DEFAULT false,
  reply_template text DEFAULT NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Create auto_reply_history table
CREATE TABLE IF NOT EXISTS auto_reply_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  original_email_id uuid REFERENCES received_emails(id) ON DELETE CASCADE,
  sender_email text NOT NULL,
  subject text NOT NULL,
  reply_content text NOT NULL,
  sent_at timestamptz DEFAULT now(),
  success boolean DEFAULT true,
  error_message text DEFAULT NULL,
  created_at timestamptz DEFAULT now()
);

-- Enable RLS
ALTER TABLE auto_reply_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE auto_reply_history ENABLE ROW LEVEL SECURITY;

-- Policies for auto_reply_settings
CREATE POLICY "Allow anonymous to read auto-reply settings"
  ON auto_reply_settings
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow anonymous to insert auto-reply settings"
  ON auto_reply_settings
  FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Allow anonymous to update auto-reply settings"
  ON auto_reply_settings
  FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

-- Policies for auto_reply_history
CREATE POLICY "Allow anonymous to read auto-reply history"
  ON auto_reply_history
  FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Allow anonymous to insert auto-reply history"
  ON auto_reply_history
  FOR INSERT
  TO anon
  WITH CHECK (true);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_auto_reply_history_email_id ON auto_reply_history(original_email_id);
CREATE INDEX IF NOT EXISTS idx_auto_reply_history_sender ON auto_reply_history(sender_email);
CREATE INDEX IF NOT EXISTS idx_auto_reply_history_sent_at ON auto_reply_history(sent_at DESC);

-- Insert default settings row
INSERT INTO auto_reply_settings (enabled, reply_template)
VALUES (false, NULL)
ON CONFLICT DO NOTHING;
