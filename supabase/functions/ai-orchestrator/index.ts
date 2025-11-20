import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface AIRequest {
  provider: 'claude' | 'gemini';
  task: string;
  prompt: string;
  data?: any;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { provider, task, prompt, data }: AIRequest = await req.json();

    if (!provider || !task || !prompt) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: provider, task, prompt" }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    let result;

    try {
      if (provider === 'claude') {
        result = await callClaude(task, prompt, data);
      } else if (provider === 'gemini') {
        result = await callGemini(task, prompt, data);
      } else {
        return new Response(
          JSON.stringify({ error: "Invalid provider. Use 'claude' or 'gemini'" }),
          {
            status: 400,
            headers: {
              ...corsHeaders,
              "Content-Type": "application/json",
            },
          }
        );
      }
    } catch (providerError) {
      console.error(`${provider} API error:`, providerError);

      return new Response(
        JSON.stringify({
          success: false,
          error: `${provider} service is temporarily unavailable`,
          message: providerError.message,
          fallback_available: true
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

    return new Response(
      JSON.stringify({ success: true, result }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error('AI Orchestrator error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "An unexpected error occurred. Please try again.",
        message: error.message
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

async function callClaude(task: string, prompt: string, data: any) {
  const ANTHROPIC_API_KEY = Deno.env.get("ANTHROPIC_API_KEY");
  const PRIMARY_MODEL = "claude-3-5-sonnet-20240620";
  const FALLBACK_MODEL = "claude-3-haiku-20240307";

  if (!ANTHROPIC_API_KEY) {
    throw new Error("AI service is not configured. Please contact support.");
  }

  const systemPrompts: Record<string, string> = {
    extract_intent: `You are an AI email assistant. Extract email details from natural language.

RULES:
1. Parse complete sentences - extract recipient, subject, and message intent
2. Recognize patterns like "send email to X about Y"
3. Extract email addresses in format xxx@yyy.zzz
4. Identify CC with keywords "cc", "carbon copy", "copy to"
5. Generate professional email body based on topic
6. DETECT SCHEDULING: Parse time/date phrases like:
   - "tomorrow at 8 AM" → calculate timestamp
   - "next Monday at 10" → calculate next Monday 10:00
   - "in 2 hours" → calculate from now
   - "tonight at 9 PM" → today 21:00
   - "schedule for Friday 3 PM" → this Friday 15:00
7. Return valid JSON only

Return JSON:
{
  "action": "send_email",
  "recipients": [{"email": "user@example.com"}],
  "cc": [{"email": "cc@example.com"}] or null,
  "subject": "Email subject",
  "message": "Email body with greeting and closing",
  "schedule_for": "2025-11-21T15:00:00Z" or null,
  "schedule_parsed": "Friday, Nov 21 at 3 PM" or null,
  "missing_fields": ["recipient", "subject", "message"] or [],
  "confidence": "high"
}

If scheduling is detected, set schedule_for to ISO timestamp and schedule_parsed to human-readable format.
Only respond with valid JSON.`,
    generate_email: `Generate professional email content. Return JSON with subject and body.`,
    generate_marketing_email: `Generate marketing email with template data. Return JSON with subject, body, templateType, templateData.`,
    research_data: `Provide research data for emails. Return JSON with data and sources.`
  };

  const systemPrompt = systemPrompts[task] || systemPrompts.extract_intent;

  const makeRequest = async (model: string) => {
    return await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: model,
        max_tokens: 2000,
        system: systemPrompt,
        messages: [{ role: "user", content: data ? `${prompt}\n\nData: ${JSON.stringify(data)}` : prompt }]
      }),
    });
  };

  try {
    let response = await makeRequest(PRIMARY_MODEL);
    if (!response.ok) {
      console.log(`Primary model ${PRIMARY_MODEL} failed, trying ${FALLBACK_MODEL}`);
      response = await makeRequest(FALLBACK_MODEL);
    }

    if (!response.ok) {
      const errorData = await response.text();
      let errorMessage = "AI processing is temporarily unavailable.";
      try {
        const parsedError = JSON.parse(errorData);
        if (parsedError.error?.message) {
          if (parsedError.error.message.includes('credit') || parsedError.error.message.includes('quota')) {
            errorMessage = "AI service quota exceeded. Please try again later.";
          } else if (parsedError.error.message.includes('rate_limit')) {
            errorMessage = "Too many requests. Please wait a moment.";
          }
        }
      } catch {
        console.error('Raw error:', errorData);
      }
      throw new Error(errorMessage);
    }

    const result = await response.json();
    if (!result.content || !result.content[0] || !result.content[0].text) {
      throw new Error('Received an invalid response from AI. Please try again.');
    }

    const content = result.content[0].text;
    try {
      return JSON.parse(content);
    } catch {
      return { raw_response: content };
    }
  } catch (error) {
    console.error('Error calling Claude:', error);
    throw error;
  }
}

async function callGemini(task: string, prompt: string, data: any) {
  const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
  const GEMINI_MODEL = Deno.env.get("GEMINI_MODEL") || "gemini-1.5-flash";

  if (!GEMINI_API_KEY) {
    throw new Error("Gemini API key not configured");
  }

  const systemPrompt = "Process the following request and return valid JSON.";

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${systemPrompt}\n\n${prompt}${data ? `\n\nData: ${JSON.stringify(data)}` : ''}` }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 2000 }
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini API error (${response.status})`);
    }

    const result = await response.json();
    if (!result.candidates || !result.candidates[0] || !result.candidates[0].content) {
      throw new Error('Invalid response format from Gemini API');
    }

    const content = result.candidates[0].content.parts[0].text;
    const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/) || content.match(/```\n([\s\S]*?)\n```/);
    const jsonText = jsonMatch ? jsonMatch[1] : content;

    try {
      return JSON.parse(jsonText.trim());
    } catch {
      return { raw_response: content };
    }
  } catch (error) {
    console.error('Error calling Gemini:', error);
    throw error;
  }
}
