import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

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
    const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY");
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");

    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);
    const { email_id, subject, body, from_email, from_name, action } = await req.json();

    if (action === 'receive') {
      const { data: received, error } = await supabase
        .from('received_emails')
        .insert({
          from_email,
          from_name,
          subject,
          body,
          status: 'pending'
        })
        .select()
        .single();

      if (error) throw error;

      return new Response(
        JSON.stringify({ success: true, email: received }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === 'list_received') {
      const { data: emails, error } = await supabase
        .from('received_emails')
        .select('*')
        .order('received_at', { ascending: false });

      if (error) throw error;

      return new Response(
        JSON.stringify({ success: true, emails }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === 'list_responded') {
      const { data: responses, error } = await supabase
        .from('email_responses')
        .select('*, received_emails(*)')
        .order('sent_at', { ascending: false });

      if (error) throw error;

      return new Response(
        JSON.stringify({ success: true, responses }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === 'generate_response') {
      if (!email_id) {
        return new Response(
          JSON.stringify({ success: false, error: 'email_id is required' }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const { data: receivedEmail, error: fetchError } = await supabase
        .from('received_emails')
        .select('*')
        .eq('id', email_id)
        .single();

      if (fetchError || !receivedEmail) {
        throw new Error('Email not found');
      }

      const searchQuery = `${receivedEmail.subject} ${receivedEmail.body}`;
      const embedding = await getEmbedding(OPENAI_API_KEY!, searchQuery);
      
      let context = 'No specific company or product information found in our database.';
      let relevantData: any[] = [];

      try {
        const { data: searchResults } = await supabase
          .from('knowledge_embeddings')
          .select('*')
          .limit(5);

        if (searchResults && searchResults.length > 0) {
          relevantData = searchResults;
          context = searchResults.map((r: any) => r.content).join('\n\n');
        }
      } catch (err) {
        console.error('Vector search error:', err);
      }

      const systemPrompt = `You are a professional email assistant. Generate intelligent email responses based on company knowledge.

RULES:
1. Use the provided context from company/product database to answer accurately
2. If no relevant information exists, politely say so and offer to help in other ways
3. NEVER hallucinate or make up information
4. Be professional, courteous, and helpful
5. Format emails properly with greeting, body, and closing
6. Return JSON with response_subject and response_body

CONTEXT FROM DATABASE:
${context}

ORIGINAL EMAIL:
From: ${receivedEmail.from_name || receivedEmail.from_email}
Subject: ${receivedEmail.subject}
Body: ${receivedEmail.body}

Generate an appropriate response. Return JSON:
{
  "response_subject": "Re: [original subject]",
  "response_body": "Professional email response"
}`;

      const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'x-api-key': ANTHROPIC_API_KEY!,
          'anthropic-version': '2023-06-01',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: 'claude-3-5-sonnet-20240620',
          max_tokens: 1024,
          system: systemPrompt,
          messages: [{
            role: 'user',
            content: 'Generate the email response based on the context provided.'
          }]
        }),
      });

      if (!response.ok) {
        const fallbackResponse = await fetch('https://api.anthropic.com/v1/messages', {
          method: 'POST',
          headers: {
            'x-api-key': ANTHROPIC_API_KEY!,
            'anthropic-version': '2023-06-01',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: 'claude-3-haiku-20240307',
            max_tokens: 1024,
            system: systemPrompt,
            messages: [{
              role: 'user',
              content: 'Generate the email response based on the context provided.'
            }]
          }),
        });

        if (!fallbackResponse.ok) {
          throw new Error('Failed to generate response with AI');
        }

        const fallbackData = await fallbackResponse.json();
        const fallbackContent = fallbackData.content[0].text;
        const fallbackJson = JSON.parse(fallbackContent);

        return new Response(
          JSON.stringify({
            success: true,
            response: fallbackJson,
            context_used: relevantData
          }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const data = await response.json();
      const content = data.content[0].text;
      
      let responseData;
      try {
        responseData = JSON.parse(content);
      } catch {
        responseData = {
          response_subject: `Re: ${receivedEmail.subject}`,
          response_body: content
        };
      }

      return new Response(
        JSON.stringify({
          success: true,
          response: responseData,
          context_used: relevantData
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === 'send_response') {
      const { email_id: targetEmailId, response_subject, response_body, context_used } = await req.json();

      const { data: responseRecord, error } = await supabase
        .from('email_responses')
        .insert({
          received_email_id: targetEmailId,
          response_subject,
          response_body,
          context_used
        })
        .select()
        .single();

      if (error) throw error;

      await supabase
        .from('received_emails')
        .update({ status: 'responded' })
        .eq('id', targetEmailId);

      return new Response(
        JSON.stringify({ success: true, response: responseRecord }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({ success: false, error: 'Invalid action' }),
      { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error('Email responder error:', error);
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
      return new Array(1536).fill(0);
    }

    const data = await response.json();
    return data.data[0].embedding;
  } catch (error) {
    console.error('Embedding error:', error);
    return new Array(1536).fill(0);
  }
}
