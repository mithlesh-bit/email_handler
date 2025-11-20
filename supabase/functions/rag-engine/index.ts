import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface RAGRequest {
  action: 'upload' | 'query' | 'list' | 'delete' | 'clear';
  data?: any;
  query?: string;
  id?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Supabase configuration missing'
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!GEMINI_API_KEY) {
      return new Response(
        JSON.stringify({
          success: false,
          error: 'Gemini API key not configured. Please set GEMINI_API_KEY in Supabase secrets.'
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const { action, data, query, id }: RAGRequest = await req.json();

    switch (action) {
      case 'upload': {
        const { text, type, metadata } = data;

        if (!text) {
          return new Response(
            JSON.stringify({ success: false, error: 'Text is required' }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const chunks = chunkText(text, 500);
        const insertPromises = [];

        for (let i = 0; i < chunks.length; i++) {
          const chunk = chunks[i];
          const embedding = await generateEmbedding(GEMINI_API_KEY, chunk);

          const chunkMetadata = {
            type: type || 'general',
            source: metadata?.source || 'manual',
            company: metadata?.company || null,
            product: metadata?.product || null,
            filename: metadata?.filename || null,
            chunk_index: i
          };

          insertPromises.push(
            supabase.from('knowledge_chunks').insert({
              content: chunk,
              embedding: JSON.stringify(embedding),
              metadata: chunkMetadata,
              user_id: null
            })
          );
        }

        await Promise.all(insertPromises);

        return new Response(
          JSON.stringify({
            success: true,
            chunksCreated: chunks.length,
            message: `Successfully created ${chunks.length} chunks and stored in Supabase`
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case 'query': {
        if (!query) {
          return new Response(
            JSON.stringify({ success: false, error: 'Query is required' }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const queryEmbedding = await generateEmbedding(GEMINI_API_KEY, query);

        const { data: chunks, error: searchError } = await supabase.rpc('match_knowledge_chunks', {
          query_embedding: JSON.stringify(queryEmbedding),
          match_threshold: 0.3,
          match_count: 5
        });

        let retrievedChunks = chunks || [];

        if (searchError || retrievedChunks.length === 0) {
          console.log('Vector search not available, using latest documents');
          const { data: latestChunks } = await supabase
            .from('knowledge_chunks')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(5);

          retrievedChunks = latestChunks || [];
        }

        if (retrievedChunks.length === 0) {
          return new Response(
            JSON.stringify({
              success: true,
              answer: 'No relevant information found in stored knowledge.',
              chunks: [],
              context: ''
            }),
            { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const context = retrievedChunks.map(c => c.content).join('\n\n');

        let answer = '';
        try {
          answer = await generateAnswer(ANTHROPIC_API_KEY, GEMINI_API_KEY, query, context);
        } catch (error) {
          answer = `I found relevant information:\n\n${context}\n\n(Note: AI generation unavailable, showing raw context)`;
        }

        return new Response(
          JSON.stringify({
            success: true,
            answer,
            chunks: retrievedChunks.map(c => ({
              text: c.content,
              score: c.similarity || 0.5,
              metadata: c.metadata
            })),
            context
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case 'list': {
        const { data: documents } = await supabase
          .from('knowledge_chunks')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100);

        return new Response(
          JSON.stringify({
            success: true,
            documents: (documents || []).map(d => ({
              id: d.id,
              text: d.content.substring(0, 200) + (d.content.length > 200 ? '...' : ''),
              metadata: d.metadata
            })),
            total: documents?.length || 0
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case 'delete': {
        if (!id) {
          return new Response(
            JSON.stringify({ success: false, error: 'ID is required' }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        await supabase.from('knowledge_chunks').delete().eq('id', id);

        return new Response(
          JSON.stringify({ success: true }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case 'clear': {
        const { data: allChunks } = await supabase.from('knowledge_chunks').select('id');
        const { error: deleteError } = await supabase.from('knowledge_chunks').delete().neq('id', '00000000-0000-0000-0000-000000000000');

        return new Response(
          JSON.stringify({ success: true, deleted: allChunks?.length || 0 }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      default:
        return new Response(
          JSON.stringify({ success: false, error: 'Invalid action' }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
    }
  } catch (error) {
    console.error('RAG engine error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || 'Internal server error',
        details: error.stack
      }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

function chunkText(text: string, maxTokens: number = 500): string[] {
  const sentences = text.split(/[.!?]+\s+/);
  const chunks: string[] = [];
  let currentChunk = '';

  for (const sentence of sentences) {
    const testChunk = currentChunk + (currentChunk ? ' ' : '') + sentence;
    const wordCount = testChunk.split(/\s+/).length;

    if (wordCount > maxTokens && currentChunk) {
      chunks.push(currentChunk.trim() + '.');
      currentChunk = sentence;
    } else {
      currentChunk = testChunk;
    }
  }

  if (currentChunk) {
    chunks.push(currentChunk.trim());
  }

  return chunks.filter(c => c.length > 20);
}

async function generateEmbedding(apiKey: string, text: string): Promise<number[]> {
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/text-embedding-004:embedContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'models/text-embedding-004',
          content: {
            parts: [{ text }]
          }
        })
      }
    );

    if (!response.ok) {
      const error = await response.text();
      console.error('Gemini embedding error:', error);
      throw new Error(`Gemini API failed: ${response.status}`);
    }

    const data = await response.json();
    return data.embedding.values;
  } catch (error) {
    console.error('Embedding generation failed:', error);
    throw new Error(`Failed to generate embeddings: ${error.message}`);
  }
}

async function generateAnswer(claudeKey: string | undefined, geminiKey: string, query: string, context: string): Promise<string> {
  const systemPrompt = `You are a helpful AI assistant. Answer the user's question based ONLY on the provided context. If the context doesn't contain enough information, say "I don't have enough information to answer that question based on the stored knowledge."

NEVER make up information or hallucinate. Only use what's in the context.

CONTEXT:
${context}

QUESTION: ${query}

Answer concisely and accurately based only on the context above.`;

  if (claudeKey) {
    try {
      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': claudeKey,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'claude-3-5-sonnet-20240620',
          max_tokens: 1024,
          messages: [{ role: 'user', content: systemPrompt }]
        }),
      });

      if (response.ok) {
        const data = await response.json();
        return data.content[0].text;
      }
    } catch (error) {
      console.log('Claude failed, trying Gemini:', error);
    }
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${geminiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [{ text: systemPrompt }]
          }]
        })
      }
    );

    if (!response.ok) {
      throw new Error('Gemini API failed');
    }

    const data = await response.json();
    return data.candidates[0].content.parts[0].text;
  } catch (error) {
    throw new Error(`Answer generation failed: ${error.message}`);
  }
}
