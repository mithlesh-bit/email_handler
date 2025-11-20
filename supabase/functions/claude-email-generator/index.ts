import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

const PRIMARY_MODEL = "claude-3-5-sonnet-20240620";
const FALLBACK_MODEL = "claude-3-haiku-20240307";

async function callClaude(apiKey: string, prompt: string, systemPrompt: string, model: string) {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      model: model,
      max_tokens: 1024,
      messages: [
        {
          role: "user",
          content: prompt
        }
      ],
      system: systemPrompt
    }),
  });

  return response;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY");

    if (!ANTHROPIC_API_KEY) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "AI email generation is currently unavailable. Please contact support to configure the API."
        }),
        {
          status: 503,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const { prompt, context, emailType, recipients } = await req.json();

    if (!prompt || prompt.trim() === '') {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Please provide a description of the email you want to generate."
        }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    let systemPrompt = `You are an expert email writer. Generate professional, well-structured emails based on the user's request.

RULES:
1. Generate complete emails ready to send
2. Use appropriate tone (professional, casual, formal) based on context
3. Include proper greeting and closing
4. Keep it concise but informative
5. If product/service info is provided, integrate it naturally
6. NEVER use placeholder text like [Company Name] or [Product]
7. Return JSON with subject, body, and tone

Response format:
{
  "subject": "Clear, specific subject line",
  "body": "Complete email body with greeting, content, and closing",
  "tone": "professional|casual|formal",
  "suggestions": ["Optional improvement 1", "Optional improvement 2"]
}`;

    if (emailType) {
      systemPrompt += `\n\nEmail Type: ${emailType}`;
    }

    if (context) {
      systemPrompt += `\n\nAdditional Context: ${context}`;
    }

    if (recipients && recipients.length > 0) {
      systemPrompt += `\n\nRecipients: ${recipients.join(', ')}`;
    }

    let response = await callClaude(ANTHROPIC_API_KEY, prompt, systemPrompt, PRIMARY_MODEL);

    if (!response.ok) {
      console.log(`Primary model ${PRIMARY_MODEL} failed with ${response.status}, trying fallback ${FALLBACK_MODEL}`);
      response = await callClaude(ANTHROPIC_API_KEY, prompt, systemPrompt, FALLBACK_MODEL);
    }

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Claude API error:', errorText);
      
      let errorMessage = "Unable to generate email at this time. Please try again in a moment.";
      try {
        const errorData = JSON.parse(errorText);
        if (errorData.error?.message) {
          if (errorData.error.message.includes('credit') || errorData.error.message.includes('quota')) {
            errorMessage = "AI service is temporarily unavailable. Please try manual composition.";
          } else if (errorData.error.message.includes('rate_limit')) {
            errorMessage = "Too many requests. Please wait a moment and try again.";
          } else if (errorData.error.message.includes('overloaded')) {
            errorMessage = "AI service is busy. Please try again in a few moments.";
          }
        }
      } catch (e) {
        console.error('Error parsing Claude error:', e);
      }
      
      return new Response(
        JSON.stringify({
          success: false,
          error: errorMessage
        }),
        {
          status: 503,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const data = await response.json();
    
    if (!data.content || !data.content[0] || !data.content[0].text) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Received an invalid response from the AI. Please try again."
        }),
        {
          status: 500,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }
    
    let content = data.content[0].text;
    console.log('=== RAW AI RESPONSE ===');
    console.log(content);
    console.log('======================');

    let emailData;
    try {
      // Remove all markdown code fences
      let cleanContent = content.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim();

      // Try to extract JSON object (must contain both subject and body fields)
      const jsonMatch = cleanContent.match(/\{\s*"subject"\s*:\s*"[^"]*"\s*,\s*"body"\s*:\s*"[\s\S]*?"\s*(?:,\s*"[^"]*"\s*:\s*[^}]*)?\}/);

      if (jsonMatch) {
        const jsonStr = jsonMatch[0];
        console.log('=== EXTRACTED JSON ===');
        console.log(jsonStr.substring(0, 200) + '...');
        console.log('===================');

        emailData = JSON.parse(jsonStr);

        // Validate and sanitize
        if (!emailData.subject || typeof emailData.subject !== 'string') {
          emailData.subject = 'Generated Email';
        }
        if (!emailData.body || typeof emailData.body !== 'string') {
          throw new Error('Body field is missing or not a string');
        }
        if (!emailData.tone) {
          emailData.tone = 'professional';
        }
        if (!Array.isArray(emailData.suggestions)) {
          emailData.suggestions = [];
        }

        console.log('=== PARSED SUCCESS ===');
        console.log('Subject:', emailData.subject);
        console.log('Body length:', emailData.body.length);
        console.log('Body preview:', emailData.body.substring(0, 100));
        console.log('====================');
      } else {
        console.log('=== NO JSON FOUND, USING RAW ===');
        emailData = {
          subject: "Generated Email",
          body: cleanContent,
          tone: "professional",
          suggestions: []
        };
      }
    } catch (e) {
      console.error('=== JSON PARSING ERROR ===');
      console.error(e);
      console.error('Content length:', content.length);
      console.error('========================');

      emailData = {
        subject: "Generated Email",
        body: content.replace(/```json\s*/gi, '').replace(/```\s*/g, '').trim(),
        tone: "professional",
        suggestions: []
      };
    }

    return new Response(
      JSON.stringify({
        success: true,
        email: emailData
      }),
      {
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error('Unexpected error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "An unexpected error occurred. Please try again or use manual composition."
      }),
      {
        status: 500,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  }
});
