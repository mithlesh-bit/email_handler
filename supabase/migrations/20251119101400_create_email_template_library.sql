/*
  # Create Email Template Library

  1. New Tables
    - `email_template_library`
      - `id` (uuid, primary key)
      - `name` (text) - Template name for reference
      - `category` (text) - Type of template (greeting, follow_up, product_suggestion, casual, announcement, etc.)
      - `intent_keywords` (text[]) - Keywords to match user intent
      - `subject_template` (text) - Subject line template with placeholders
      - `html_template` (text) - HTML template type (ecommerce, minimal, modern)
      - `template_structure` (jsonb) - Template data structure with placeholders
      - `description` (text) - What this template is for
      - `is_active` (boolean) - Whether template is available for use
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)

  2. Security
    - Enable RLS on `email_template_library` table
    - Add policy for public read access (templates are shared)
    - Add policy for authenticated insert/update (for template management)

  3. Indexes
    - Index on category for fast filtering
    - Index on intent_keywords for matching
*/

CREATE TABLE IF NOT EXISTS email_template_library (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  category text NOT NULL,
  intent_keywords text[] NOT NULL DEFAULT '{}',
  subject_template text NOT NULL,
  html_template text NOT NULL DEFAULT 'modern',
  template_structure jsonb NOT NULL DEFAULT '{}',
  description text,
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE email_template_library ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read active templates"
  ON email_template_library
  FOR SELECT
  USING (is_active = true);

CREATE POLICY "Authenticated users can insert templates"
  ON email_template_library
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update templates"
  ON email_template_library
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE INDEX IF NOT EXISTS idx_template_category ON email_template_library(category);
CREATE INDEX IF NOT EXISTS idx_template_keywords ON email_template_library USING gin(intent_keywords);
CREATE INDEX IF NOT EXISTS idx_template_active ON email_template_library(is_active) WHERE is_active = true;
