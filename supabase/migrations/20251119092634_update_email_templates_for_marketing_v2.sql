/*
  # Update Email Templates for Marketing v2

  1. Changes
    - Make sendgrid_template_id nullable
    - Add type column for template categories
    - Add data column for full template configuration
    - Add active column to enable/disable templates

  2. Data Migration
    - Clear existing templates
    - Insert new marketing templates
*/

-- Make sendgrid_template_id nullable
ALTER TABLE email_templates ALTER COLUMN sendgrid_template_id DROP NOT NULL;

-- Add new columns if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'email_templates' AND column_name = 'type'
  ) THEN
    ALTER TABLE email_templates ADD COLUMN type text DEFAULT 'modern';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'email_templates' AND column_name = 'data'
  ) THEN
    ALTER TABLE email_templates ADD COLUMN data jsonb DEFAULT '{}';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'email_templates' AND column_name = 'active'
  ) THEN
    ALTER TABLE email_templates ADD COLUMN active boolean DEFAULT true;
  END IF;
END $$;

-- Add check constraint for type
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'email_templates_type_check'
  ) THEN
    ALTER TABLE email_templates ADD CONSTRAINT email_templates_type_check
    CHECK (type IN ('modern', 'minimal', 'ecommerce'));
  END IF;
END $$;

-- Clear existing data and insert marketing templates
TRUNCATE email_templates;

INSERT INTO email_templates (name, sendgrid_template_id, type, description, data) VALUES
(
  'Modern Marketing',
  NULL,
  'modern',
  'Modern gradient design with hero section',
  '{
    "companyName": "Your Company",
    "companyLogo": "https://images.pexels.com/photos/6476587/pexels-photo-6476587.jpeg?auto=compress&cs=tinysrgb&w=200",
    "headline": "Welcome to Our Community",
    "subheadline": "Join thousands of satisfied customers worldwide",
    "mainContent": "<p>Thank you for your interest! We are thrilled to have you join our community.</p>",
    "featureImage": "https://images.pexels.com/photos/3184291/pexels-photo-3184291.jpeg?auto=compress&cs=tinysrgb&w=600",
    "ctaText": "Get Started Now",
    "ctaUrl": "https://example.com",
    "features": [
      {"title": "Fast & Reliable", "description": "Lightning-fast performance"},
      {"title": "Secure Platform", "description": "Enterprise-grade security"},
      {"title": "24/7 Support", "description": "Always here to help"}
    ]
  }'::jsonb
),
(
  'Minimal Professional',
  NULL,
  'minimal',
  'Clean, elegant design focused on content',
  '{
    "companyName": "Professional Brand",
    "headline": "Simple. Elegant. Effective.",
    "mainContent": "<p>Clean design meets powerful messaging.</p>",
    "ctaText": "Learn More",
    "ctaUrl": "https://example.com"
  }'::jsonb
),
(
  'E-commerce Promotion',
  NULL,
  'ecommerce',
  'Product-focused template with grid layout',
  '{
    "companyName": "SHOP",
    "headline": "NEW ARRIVALS",
    "subheadline": "Exclusive deals just for you",
    "mainContent": "<p>Check out our latest collection!</p>",
    "ctaText": "Shop Now",
    "ctaUrl": "https://example.com"
  }'::jsonb
);
