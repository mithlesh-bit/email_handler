import { createClient } from 'npm:@supabase/supabase-js@2.57.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Client-Info, Apikey',
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const { userMessage } = await req.json();

    if (!userMessage) {
      return new Response(
        JSON.stringify({ error: 'userMessage is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const messageLower = userMessage.toLowerCase().trim();

    const { data: templates, error } = await supabase
      .from('email_template_library')
      .select('*')
      .eq('is_active', true);

    if (error) {
      console.error('Database error:', error);
      return new Response(
        JSON.stringify({ error: 'Failed to fetch templates', details: error }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    let bestMatch = null;
    let highestScore = 0;
    const categoryScores = new Map();

    for (const template of templates || []) {
      let score = 0;
      const keywords = template.intent_keywords || [];
      let matchCount = 0;

      for (const keyword of keywords) {
        const keywordLower = keyword.toLowerCase();
        if (messageLower.includes(keywordLower)) {
          matchCount++;
          const words = keywordLower.split(' ');
          score += words.length * 15;
        }
      }

      if (matchCount > 0) {
        score = score * matchCount * 2;
      }

      const currentScore = categoryScores.get(template.category) || 0;
      if (score > currentScore) {
        categoryScores.set(template.category, score);
      }

      if (score > highestScore) {
        highestScore = score;
        bestMatch = template;
      }
    }

    if (!bestMatch || highestScore === 0) {
      bestMatch = templates?.find(t => t.category === 'casual') || templates?.[0];
      highestScore = 1;
      console.log('No keyword match found, defaulting to casual template');
    } else {
      console.log(`Matched template: ${bestMatch.category} (score: ${highestScore})`);
    }

    if (!bestMatch) {
      console.error('No templates available in database!');
      return new Response(
        JSON.stringify({ error: 'No templates available', success: false }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        template: bestMatch,
        matchScore: highestScore,
        category: bestMatch?.category
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  } catch (error) {
    console.error('Error in template-matcher:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error', details: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
