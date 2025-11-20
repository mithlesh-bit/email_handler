import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ValidateRequest {
  recipients: Array<{email: string; name?: string; context?: string}>;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const { recipients }: ValidateRequest = await req.json();

    if (!recipients || !Array.isArray(recipients)) {
      return new Response(
        JSON.stringify({ error: "Invalid recipients array" }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const valid = [];
    const invalid = [];
    const seen = new Set();

    for (const recipient of recipients) {
      const email = recipient.email?.toLowerCase().trim();
      
      if (!email) {
        invalid.push({ ...recipient, reason: "Missing email" });
        continue;
      }

      if (seen.has(email)) {
        invalid.push({ ...recipient, reason: "Duplicate email" });
        continue;
      }

      if (!emailRegex.test(email)) {
        invalid.push({ ...recipient, reason: "Invalid email format" });
        continue;
      }

      seen.add(email);
      valid.push({
        email,
        name: recipient.name?.trim() || '',
        context: recipient.context || ''
      });
    }

    return new Response(
      JSON.stringify({
        success: true,
        valid,
        invalid,
        stats: {
          total: recipients.length,
          valid_count: valid.length,
          invalid_count: invalid.length
        }
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ 
        error: "Internal server error",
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