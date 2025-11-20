import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface AutoReplyRequest {
  email_id: string;
  sender_email: string;
  sender_name?: string;
  subject: string;
  content: string;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");
    const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY");
    const GEMINI_MODEL = "gemini-2.0-flash";

    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);
    const { email_id, sender_email, sender_name, subject, content }: AutoReplyRequest = await req.json();

    // Check if auto-reply is enabled
    const { data: settings } = await supabase
      .from('auto_reply_settings')
      .select('*')
      .limit(1)
      .maybeSingle();

    if (!settings || !settings.enabled) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "Auto-reply is disabled"
        }),
        {
          status: 200,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    // Check if we already replied to this email
    const { data: existingReply } = await supabase
      .from('auto_reply_history')
      .select('id')
      .eq('original_email_id', email_id)
      .maybeSingle();

    if (existingReply) {
      return new Response(
        JSON.stringify({
          success: false,
          message: "Already replied to this email"
        }),
        {
          status: 200,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    // Generate AI reply using Gemini
    if (!GEMINI_API_KEY) {
      throw new Error("AI service is not configured");
    }

    const systemPrompt = settings.reply_template ||
      "You are a professional email assistant. Generate ONLY plain text email replies. Do NOT use JSON, markdown, or any formatting. Just return the email reply text directly.";

    const userPrompt = `Generate an auto-reply for this email:

From: ${sender_name || sender_email}
Subject: ${subject}
Message:
${content}

Write a professional, friendly auto-reply (2-3 sentences). Acknowledge their message and provide a helpful response.

IMPORTANT: Return ONLY the plain text of the email reply. Do NOT use JSON format, markdown, or any special formatting. Just the email text.`;

    const fullPrompt = `${systemPrompt}\n\n${userPrompt}`;

    const geminiResponse = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: fullPrompt }] }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 300
          }
        }),
      }
    );

    if (!geminiResponse.ok) {
      const errorText = await geminiResponse.text();
      console.error('Gemini API error:', geminiResponse.status, errorText);
      throw new Error(`AI generation failed (${geminiResponse.status}): ${errorText}`);
    }

    const geminiResult = await geminiResponse.json();
    if (!geminiResult.candidates || !geminiResult.candidates[0] || !geminiResult.candidates[0].content) {
      throw new Error('Invalid response from AI service');
    }

    let replyContent = geminiResult.candidates[0].content.parts[0].text.trim();

    // Try to parse if AI returned JSON despite instructions
    try {
      const parsed = JSON.parse(replyContent);
      if (parsed.message) {
        replyContent = parsed.message;
      } else if (parsed.action === 'send_email' && parsed.message) {
        replyContent = parsed.message;
      } else if (typeof parsed === 'object') {
        // If it's an object but no message field, use default
        console.error('AI returned unexpected JSON:', parsed);
        replyContent = "Thank you for your email. I've received your message and will get back to you as soon as possible.";
      }
    } catch {
      // Not JSON, use as-is (expected case)
    }

    // Clean up any remaining newlines from JSON formatting
    replyContent = replyContent.replace(/\\n/g, '\n').trim();

    if (!replyContent || replyContent.length === 0) {
      replyContent = "Thank you for your email. I've received your message and will get back to you as soon as possible.";
    }

    // Generate reply subject based on setting
    let replySubject = subject;
    if (settings.add_re_prefix !== false) {
      // Add "Re:" prefix if setting is true or undefined (default behavior)
      replySubject = subject.toLowerCase().startsWith('re:')
        ? subject
        : `Re: ${subject}`;
    }

    // Send the auto-reply
    const sendResponse = await fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to: [sender_email],
        subject: replySubject,
        message: replyContent,
        template: 'modern',
        templateData: {
          companyName: "Auto-Reply System",
          headline: replySubject,
          mainContent: replyContent
        }
      })
    });

    const sendResult = await sendResponse.json();
    const success = sendResult.success === true;

    // Log to history
    await supabase
      .from('auto_reply_history')
      .insert({
        original_email_id: email_id,
        sender_email: sender_email,
        subject: replySubject,
        reply_content: replyContent,
        sent_at: new Date().toISOString(),
        success: success,
        error_message: success ? null : (sendResult.message || 'Failed to send')
      });

    return new Response(
      JSON.stringify({
        success: true,
        message: "Auto-reply sent successfully",
        reply_content: replyContent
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
    console.error('Auto-reply error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Internal server error",
        message: error.message || "An unexpected error occurred"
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
