/*
  # Update Email History Table for UI Access

  1. Changes
    - Add `session_id` column to link to chat sessions
    - Add `cc` column for CC recipients
    - Add `message` column for plain text content
    - Add `html_content` column for rendered HTML
    - Add `template_type` column to store which template was used
    - Add `template_data` column to store template configuration
    
  2. Indexes
    - Add index on session_id for fast lookup
    - Add index on created_at for chronological sorting
    
  3. Notes
    - Uses IF NOT EXISTS to safely add columns
    - Preserves existing data
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'email_history' AND column_name = 'session_id'
  ) THEN
    ALTER TABLE email_history ADD COLUMN session_id text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'email_history' AND column_name = 'cc'
  ) THEN
    ALTER TABLE email_history ADD COLUMN cc jsonb DEFAULT '[]'::jsonb;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'email_history' AND column_name = 'message'
  ) THEN
    ALTER TABLE email_history ADD COLUMN message text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'email_history' AND column_name = 'html_content'
  ) THEN
    ALTER TABLE email_history ADD COLUMN html_content text;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'email_history' AND column_name = 'template_type'
  ) THEN
    ALTER TABLE email_history ADD COLUMN template_type text DEFAULT 'modern';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'email_history' AND column_name = 'template_data'
  ) THEN
    ALTER TABLE email_history ADD COLUMN template_data jsonb DEFAULT '{}'::jsonb;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_email_history_session_id ON email_history(session_id);
CREATE INDEX IF NOT EXISTS idx_email_history_created_at ON email_history(created_at DESC);
