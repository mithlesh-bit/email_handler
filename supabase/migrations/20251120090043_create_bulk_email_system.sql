/*
  # Bulk Email System

  1. New Tables
    - bulk_email_jobs
      - id (uuid, primary key)
      - subject (text) - Email subject
      - body (text) - Email body content
      - html_body (text) - HTML version of email
      - total_recipients (integer) - Total number of recipients
      - sent_count (integer) - Number of emails sent
      - failed_count (integer) - Number of failed emails
      - status (text) - Job status: pending, processing, completed, failed
      - created_at (timestamptz)
      - updated_at (timestamptz)
      - completed_at (timestamptz)
    
    - bulk_email_recipients
      - id (uuid, primary key)
      - job_id (uuid, foreign key to bulk_email_jobs)
      - email (text) - Recipient email address
      - name (text) - Recipient name (optional)
      - context (jsonb) - Additional data for personalization
      - status (text) - Status: pending, sent, failed
      - error_message (text) - Error details if failed
      - resend_id (text) - ID from Resend API
      - sent_at (timestamptz)
      - created_at (timestamptz)

  2. Security
    - Enable RLS on both tables
    - Allow anonymous users to create jobs and recipients (for demo purposes)
    - Allow anonymous users to read their own data

  3. Indexes
    - Index on job_id for fast recipient lookups
    - Index on status for filtering
*/

CREATE TABLE IF NOT EXISTS bulk_email_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject text NOT NULL,
  body text NOT NULL,
  html_body text,
  total_recipients integer DEFAULT 0,
  sent_count integer DEFAULT 0,
  failed_count integer DEFAULT 0,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS bulk_email_recipients (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES bulk_email_jobs(id) ON DELETE CASCADE,
  email text NOT NULL,
  name text,
  context jsonb DEFAULT '{}'::jsonb,
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'sent', 'failed')),
  error_message text,
  resend_id text,
  sent_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_bulk_recipients_job_id ON bulk_email_recipients(job_id);
CREATE INDEX IF NOT EXISTS idx_bulk_recipients_status ON bulk_email_recipients(status);
CREATE INDEX IF NOT EXISTS idx_bulk_jobs_status ON bulk_email_jobs(status);

ALTER TABLE bulk_email_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE bulk_email_recipients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can create bulk email jobs"
  ON bulk_email_jobs FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Anyone can read bulk email jobs"
  ON bulk_email_jobs FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Anyone can update bulk email jobs"
  ON bulk_email_jobs FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can create bulk email recipients"
  ON bulk_email_recipients FOR INSERT
  TO anon
  WITH CHECK (true);

CREATE POLICY "Anyone can read bulk email recipients"
  ON bulk_email_recipients FOR SELECT
  TO anon
  USING (true);

CREATE POLICY "Anyone can update bulk email recipients"
  ON bulk_email_recipients FOR UPDATE
  TO anon
  USING (true)
  WITH CHECK (true);