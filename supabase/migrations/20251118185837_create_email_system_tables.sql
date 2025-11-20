/*
  # Email Service System Database Schema

  1. New Tables
    - `email_templates`
      - `id` (uuid, primary key) - Unique template identifier
      - `name` (text) - Template name for reference
      - `sendgrid_template_id` (text) - SendGrid dynamic template ID
      - `description` (text) - Template description
      - `variables` (jsonb) - Required template variables
      - `created_at` (timestamptz) - Creation timestamp
      - `updated_at` (timestamptz) - Last update timestamp
    
    - `email_history`
      - `id` (uuid, primary key) - Unique email record identifier
      - `user_id` (uuid) - User who sent the email (nullable for now)
      - `recipients` (jsonb) - Array of recipient objects with email, name, context
      - `template_id` (text) - SendGrid template ID used (nullable)
      - `subject` (text) - Email subject
      - `status` (text) - Email status: draft, pending, sent, failed
      - `error_message` (text) - Error details if failed
      - `sent_at` (timestamptz) - When email was sent
      - `created_at` (timestamptz) - Record creation timestamp
      - `metadata` (jsonb) - Additional metadata (source, file name, etc)
    
    - `chat_sessions`
      - `id` (uuid, primary key) - Unique session identifier
      - `user_id` (uuid) - User identifier (nullable for now)
      - `messages` (jsonb) - Array of chat messages with role and content
      - `context` (jsonb) - Session context (draft emails, pending actions)
      - `created_at` (timestamptz) - Session creation timestamp
      - `updated_at` (timestamptz) - Last update timestamp

  2. Security
    - Enable RLS on all tables
    - Currently open policies for development (will be restricted with auth)

  3. Indexes
    - Index on email_history.status for filtering
    - Index on email_history.created_at for sorting
    - Index on chat_sessions.created_at for sorting

  4. Important Notes
    - Tables designed to store all email-related data
    - Support for dynamic template data per recipient
    - Chat history persistence for context
    - Ready for authentication integration
*/

CREATE TABLE IF NOT EXISTS email_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  sendgrid_template_id text NOT NULL,
  description text DEFAULT '',
  variables jsonb DEFAULT '[]'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS email_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  recipients jsonb NOT NULL DEFAULT '[]'::jsonb,
  template_id text,
  subject text NOT NULL,
  status text NOT NULL DEFAULT 'draft',
  error_message text,
  sent_at timestamptz,
  created_at timestamptz DEFAULT now(),
  metadata jsonb DEFAULT '{}'::jsonb,
  CONSTRAINT valid_status CHECK (status IN ('draft', 'pending', 'sent', 'failed'))
);

CREATE TABLE IF NOT EXISTS chat_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  messages jsonb NOT NULL DEFAULT '[]'::jsonb,
  context jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_history_status ON email_history(status);
CREATE INDEX IF NOT EXISTS idx_email_history_created_at ON email_history(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_created_at ON chat_sessions(created_at DESC);

ALTER TABLE email_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_sessions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all access to email_templates"
  ON email_templates
  FOR ALL
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow all access to email_history"
  ON email_history
  FOR ALL
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow all access to chat_sessions"
  ON chat_sessions
  FOR ALL
  USING (true)
  WITH CHECK (true);