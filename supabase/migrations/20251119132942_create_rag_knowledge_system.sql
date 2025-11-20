/*
  # RAG Knowledge Management System for Email Responses

  1. New Tables
    - `companies`
      - `id` (uuid, primary key)
      - `name` (text, required)
      - `description` (text, required)
      - `industry` (text, optional)
      - `website` (text, optional)
      - `metadata` (jsonb, for additional data)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `products`
      - `id` (uuid, primary key)
      - `company_id` (uuid, foreign key to companies)
      - `name` (text, required)
      - `description` (text, required)
      - `price` (numeric, optional)
      - `metadata` (jsonb, for additional data)
      - `created_at` (timestamptz)
      - `updated_at` (timestamptz)
    
    - `knowledge_embeddings`
      - `id` (uuid, primary key)
      - `content` (text, the chunked text)
      - `embedding` (vector(1536), OpenAI ada-002 embeddings)
      - `metadata` (jsonb, reference to company/product/source)
      - `entity_type` (text, 'company' or 'product')
      - `entity_id` (uuid, reference to company or product)
      - `created_at` (timestamptz)
    
    - `received_emails`
      - `id` (uuid, primary key)
      - `from_email` (text, required)
      - `from_name` (text, optional)
      - `subject` (text, required)
      - `body` (text, required)
      - `received_at` (timestamptz)
      - `status` (text, 'pending', 'responded', 'ignored')
      - `metadata` (jsonb)
    
    - `email_responses`
      - `id` (uuid, primary key)
      - `received_email_id` (uuid, foreign key to received_emails)
      - `response_subject` (text)
      - `response_body` (text)
      - `context_used` (jsonb, RAG context that was used)
      - `sent_at` (timestamptz)
      - `created_at` (timestamptz)

  2. Security
    - Enable RLS on all tables
    - Add policies for authenticated users

  3. Extensions
    - Enable vector extension for embeddings
*/

-- Enable vector extension for embeddings
CREATE EXTENSION IF NOT EXISTS vector;

-- Companies table
CREATE TABLE IF NOT EXISTS companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text NOT NULL,
  industry text,
  website text,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE companies ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read companies"
  ON companies FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Anyone can insert companies"
  ON companies FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can update companies"
  ON companies FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can delete companies"
  ON companies FOR DELETE
  TO authenticated
  USING (true);

-- Products table
CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid REFERENCES companies(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL,
  price numeric,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

ALTER TABLE products ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read products"
  ON products FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Anyone can insert products"
  ON products FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can update products"
  ON products FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Anyone can delete products"
  ON products FOR DELETE
  TO authenticated
  USING (true);

-- Knowledge embeddings table
CREATE TABLE IF NOT EXISTS knowledge_embeddings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content text NOT NULL,
  embedding vector(1536),
  metadata jsonb DEFAULT '{}'::jsonb,
  entity_type text NOT NULL CHECK (entity_type IN ('company', 'product', 'general')),
  entity_id uuid,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE knowledge_embeddings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read embeddings"
  ON knowledge_embeddings FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Anyone can insert embeddings"
  ON knowledge_embeddings FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can delete embeddings"
  ON knowledge_embeddings FOR DELETE
  TO authenticated
  USING (true);

-- Create index for vector similarity search
CREATE INDEX IF NOT EXISTS knowledge_embeddings_embedding_idx 
  ON knowledge_embeddings USING ivfflat (embedding vector_cosine_ops)
  WITH (lists = 100);

-- Received emails table
CREATE TABLE IF NOT EXISTS received_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_email text NOT NULL,
  from_name text,
  subject text NOT NULL,
  body text NOT NULL,
  received_at timestamptz DEFAULT now(),
  status text DEFAULT 'pending' CHECK (status IN ('pending', 'responded', 'ignored')),
  metadata jsonb DEFAULT '{}'::jsonb
);

ALTER TABLE received_emails ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read received emails"
  ON received_emails FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Anyone can insert received emails"
  ON received_emails FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Anyone can update received emails"
  ON received_emails FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Email responses table
CREATE TABLE IF NOT EXISTS email_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  received_email_id uuid REFERENCES received_emails(id) ON DELETE CASCADE,
  response_subject text NOT NULL,
  response_body text NOT NULL,
  context_used jsonb DEFAULT '{}'::jsonb,
  sent_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

ALTER TABLE email_responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read email responses"
  ON email_responses FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Anyone can insert email responses"
  ON email_responses FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create triggers for updated_at
DROP TRIGGER IF EXISTS update_companies_updated_at ON companies;
CREATE TRIGGER update_companies_updated_at
  BEFORE UPDATE ON companies
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_products_updated_at ON products;
CREATE TRIGGER update_products_updated_at
  BEFORE UPDATE ON products
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();
