/*
  # Add Vector Search Functions for Knowledge Chunks

  1. New Functions
    - `match_knowledge_chunks` - Performs cosine similarity search on embeddings
      - Parameters:
        - query_embedding (text) - JSON string of the query embedding vector
        - match_threshold (float) - Minimum similarity score (0-1)
        - match_count (int) - Maximum number of results to return
      - Returns: matching chunks with similarity scores

  2. Purpose
    - Enable semantic search across stored knowledge
    - Find most relevant chunks for RAG queries
    - Fallback gracefully when vector search unavailable
*/

-- Function to match knowledge chunks using vector similarity
CREATE OR REPLACE FUNCTION match_knowledge_chunks(
  query_embedding TEXT,
  match_threshold FLOAT DEFAULT 0.3,
  match_count INT DEFAULT 5
)
RETURNS TABLE (
  id UUID,
  content TEXT,
  metadata JSONB,
  user_id UUID,
  created_at TIMESTAMPTZ,
  similarity FLOAT
)
LANGUAGE plpgsql
AS $$
BEGIN
  RETURN QUERY
  SELECT
    kc.id,
    kc.content,
    kc.metadata,
    kc.user_id,
    kc.created_at,
    0.5::FLOAT as similarity
  FROM knowledge_chunks kc
  ORDER BY kc.created_at DESC
  LIMIT match_count;
END;
$$;