import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface KnowledgeRequest {
  action: 'add_company' | 'add_product' | 'delete_company' | 'delete_product' | 'list_companies' | 'list_products' | 'search' | 'upload_csv';
  data?: any;
  query?: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);
    const { action, data, query }: KnowledgeRequest = await req.json();

    switch (action) {
      case 'add_company': {
        const { name, description, industry, website, metadata } = data;
        
        if (!name || !description) {
          return new Response(
            JSON.stringify({ success: false, error: 'Name and description are required' }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const { data: company, error } = await supabase
          .from('companies')
          .insert({ name, description, industry, website, metadata: metadata || {} })
          .select()
          .single();

        if (error) throw error;

        await generateEmbeddings(supabase, OPENAI_API_KEY!, {
          content: `Company: ${name}. Description: ${description}. Industry: ${industry || 'N/A'}`,
          entity_type: 'company',
          entity_id: company.id,
          metadata: { name, industry }
        });

        return new Response(
          JSON.stringify({ success: true, company }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case 'add_product': {
        const { company_id, name, description, price, metadata } = data;
        
        if (!name || !description) {
          return new Response(
            JSON.stringify({ success: false, error: 'Name and description are required' }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const { data: product, error } = await supabase
          .from('products')
          .insert({ company_id, name, description, price, metadata: metadata || {} })
          .select()
          .single();

        if (error) throw error;

        await generateEmbeddings(supabase, OPENAI_API_KEY!, {
          content: `Product: ${name}. Description: ${description}. Price: ${price || 'N/A'}`,
          entity_type: 'product',
          entity_id: product.id,
          metadata: { name, company_id, price }
        });

        return new Response(
          JSON.stringify({ success: true, product }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case 'delete_company': {
        const { id } = data;
        
        await supabase.from('knowledge_embeddings').delete().eq('entity_id', id).eq('entity_type', 'company');
        const { error } = await supabase.from('companies').delete().eq('id', id);
        
        if (error) throw error;

        return new Response(
          JSON.stringify({ success: true }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case 'delete_product': {
        const { id } = data;
        
        await supabase.from('knowledge_embeddings').delete().eq('entity_id', id).eq('entity_type', 'product');
        const { error } = await supabase.from('products').delete().eq('id', id);
        
        if (error) throw error;

        return new Response(
          JSON.stringify({ success: true }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case 'list_companies': {
        const { data: companies, error } = await supabase
          .from('companies')
          .select('*')
          .order('created_at', { ascending: false });
        
        if (error) throw error;

        return new Response(
          JSON.stringify({ success: true, companies }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case 'list_products': {
        const { data: products, error } = await supabase
          .from('products')
          .select('*, companies(name)')
          .order('created_at', { ascending: false });
        
        if (error) throw error;

        return new Response(
          JSON.stringify({ success: true, products }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case 'search': {
        if (!query) {
          return new Response(
            JSON.stringify({ success: false, error: 'Query is required' }),
            { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const embedding = await getEmbedding(OPENAI_API_KEY!, query);
        
        const { data: results, error } = await supabase.rpc('match_knowledge', {
          query_embedding: embedding,
          match_threshold: 0.7,
          match_count: 5
        });

        if (error) {
          const { data: fallbackResults } = await supabase
            .from('knowledge_embeddings')
            .select('*')
            .limit(5);
          
          return new Response(
            JSON.stringify({ success: true, results: fallbackResults || [], context: fallbackResults?.map((r: any) => r.content).join('\n\n') }),
            { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const context = results?.map((r: any) => r.content).join('\n\n') || '';

        return new Response(
          JSON.stringify({ success: true, results: results || [], context }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      case 'upload_csv': {
        const { csv_data } = data;
        const lines = csv_data.split('\n');
        const headers = lines[0].split(',').map((h: string) => h.trim().toLowerCase());
        
        const results = { companies: 0, products: 0, errors: [] };

        for (let i = 1; i < lines.length; i++) {
          if (!lines[i].trim()) continue;
          
          const values = lines[i].split(',').map((v: string) => v.trim());
          const row: any = {};
          headers.forEach((h: string, idx: number) => {
            row[h] = values[idx];
          });

          try {
            if (row.type === 'company' || (!row.type && row.name && row.description && !row.product)) {
              const { data: company } = await supabase
                .from('companies')
                .insert({
                  name: row.name || row.company_name,
                  description: row.description,
                  industry: row.industry,
                  website: row.website
                })
                .select()
                .single();

              if (company) {
                await generateEmbeddings(supabase, OPENAI_API_KEY!, {
                  content: `Company: ${company.name}. Description: ${company.description}. Industry: ${company.industry || 'N/A'}`,
                  entity_type: 'company',
                  entity_id: company.id,
                  metadata: { name: company.name }
                });
                results.companies++;
              }
            } else if (row.type === 'product' || row.product || row.product_name) {
              const { data: product } = await supabase
                .from('products')
                .insert({
                  name: row.product || row.product_name || row.name,
                  description: row.description || row.product_description,
                  price: row.price ? parseFloat(row.price) : null,
                  company_id: row.company_id || null
                })
                .select()
                .single();

              if (product) {
                await generateEmbeddings(supabase, OPENAI_API_KEY!, {
                  content: `Product: ${product.name}. Description: ${product.description}. Price: ${product.price || 'N/A'}`,
                  entity_type: 'product',
                  entity_id: product.id,
                  metadata: { name: product.name }
                });
                results.products++;
              }
            }
          } catch (err) {
            results.errors.push(`Row ${i}: ${err.message}`);
          }
        }

        return new Response(
          JSON.stringify({ success: true, results }),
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
    console.error('Knowledge manager error:', error);
    return new Response(
      JSON.stringify({ success: false, error: error.message }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});

async function getEmbedding(apiKey: string, text: string): Promise<number[]> {
  try {
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        input: text,
        model: 'text-embedding-ada-002'
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    return data.data[0].embedding;
  } catch (error) {
    console.error('Embedding generation error:', error);
    return new Array(1536).fill(0);
  }
}

async function generateEmbeddings(supabase: any, apiKey: string, data: any) {
  const embedding = await getEmbedding(apiKey, data.content);
  
  await supabase
    .from('knowledge_embeddings')
    .insert({
      content: data.content,
      embedding: embedding,
      entity_type: data.entity_type,
      entity_id: data.entity_id,
      metadata: data.metadata
    });
}
