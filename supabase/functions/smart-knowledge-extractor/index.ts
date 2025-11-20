import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY");

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return new Response(
        JSON.stringify({ success: false, error: 'Supabase not configured' }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!GEMINI_API_KEY && !ANTHROPIC_API_KEY) {
      return new Response(
        JSON.stringify({ success: false, error: 'AI API keys not configured' }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { text, file_type, file_name } = await req.json();

    if (!text) {
      return new Response(
        JSON.stringify({ success: false, error: 'Text is required' }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const extractionPrompt = `You are an intelligent data extraction AI. Extract key information from the following text and structure it in a useful way.

TEXT TO ANALYZE:
${text}

INSTRUCTIONS:
1. Identify the main topics, entities (companies, products, people, dates)
2. Extract key facts, features, specifications, prices, contact info
3. Organize information into clear categories
4. If it's a CSV, table, or structured data, preserve that structure
5. If it's product information, extract: name, description, price, features
6. If it's company information, extract: name, description, products, services
7. Create a clean, searchable summary

Return a JSON object with this structure:
{
  "summary": "Brief overview of the content",
  "entities": {
    "companies": ["list of company names"],
    "products": ["list of product names"],
    "people": ["list of people names"],
    "dates": ["list of important dates"]
  },
  "key_facts": ["list of important facts"],
  "structured_data": "Cleaned and organized version of the data",
  "categories": ["list of topic categories"]
}

Be thorough and extract ALL useful information.`;

    let extractedData: any = null;

    if (ANTHROPIC_API_KEY) {
      try {
        const response = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': ANTHROPIC_API_KEY,
            'anthropic-version': '2023-06-01',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'claude-3-5-sonnet-20240620',
            max_tokens: 2048,
            messages: [{ role: 'user', content: extractionPrompt }]
          }),
        });

        if (response.ok) {
          const data = await response.json();
          const content = data.content[0].text;

          try {
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              extractedData = JSON.parse(jsonMatch[0]);
            }
          } catch (e) {
            extractedData = { raw_extraction: content };
          }
        }
      } catch (error) {
        console.log('Claude extraction failed, trying Gemini:', error);
      }
    }

    if (!extractedData && GEMINI_API_KEY) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${GEMINI_API_KEY}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: extractionPrompt }] }]
            })
          }
        );

        if (response.ok) {
          const data = await response.json();
          const content = data.candidates[0].content.parts[0].text;

          try {
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
              extractedData = JSON.parse(jsonMatch[0]);
            }
          } catch (e) {
            extractedData = { raw_extraction: content };
          }
        }
      } catch (error) {
        console.error('Gemini extraction failed:', error);
      }
    }

    if (!extractedData) {
      extractedData = {
        summary: "Raw text uploaded without AI extraction",
        structured_data: text,
        categories: ["general"]
      };
    }

    const chunks = chunkText(extractedData.structured_data || text, 500);
    const insertPromises = [];

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      let embedding: number[] = [];

      if (GEMINI_API_KEY) {
        embedding = await generateEmbedding(GEMINI_API_KEY, chunk);
      }

      const chunkMetadata = {
        type: file_type || 'text',
        source: 'smart_extraction',
        filename: file_name || 'uploaded_text',
        chunk_index: i,
        extraction_summary: extractedData.summary || '',
        entities: extractedData.entities || {},
        categories: extractedData.categories || [],
        extracted_at: new Date().toISOString()
      };

      insertPromises.push(
        supabase.from('knowledge_chunks').insert({
          content: chunk,
          embedding: embedding.length > 0 ? JSON.stringify(embedding) : null,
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
        extraction: extractedData,
        message: `Successfully processed and stored ${chunks.length} chunks with AI extraction`
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error('Smart extraction error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error.message || 'Processing failed',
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
          content: { parts: [{ text }] }
        })
      }
    );

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    return data.embedding.values;
  } catch (error) {
    console.error('Embedding failed:', error);
    return [];
  }
}
