import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ScheduleEmailRequest {
  recipients: Array<{ email: string; name?: string; context?: Record<string, any> }>;
  cc?: Array<{ email: string; name?: string }>;
  subject: string;
  message: string;
  html_content?: string;
  template?: string;
  template_data?: any;
  scheduled_for: string; // ISO timestamp
  session_id?: string;
  metadata?: any;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const requestData: ScheduleEmailRequest = await req.json();

    // Validate required fields
    if (!requestData.recipients || requestData.recipients.length === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "No recipients provided"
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

    if (!requestData.subject || !requestData.message) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Subject and message are required"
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

    if (!requestData.scheduled_for) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "scheduled_for timestamp is required"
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

    // Validate scheduled_for is in the future
    const scheduledTime = new Date(requestData.scheduled_for);
    const now = new Date();

    if (scheduledTime <= now) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Scheduled time must be in the future"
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

    // Insert scheduled email
    const { data, error } = await supabase
      .from('scheduled_emails')
      .insert({
        session_id: requestData.session_id || null,
        recipients: requestData.recipients,
        cc: requestData.cc || null,
        subject: requestData.subject,
        message: requestData.message,
        html_content: requestData.html_content || null,
        template: requestData.template || null,
        template_data: requestData.template_data || null,
        scheduled_for: requestData.scheduled_for,
        status: 'scheduled',
        metadata: requestData.metadata || null
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Email scheduled for ${scheduledTime.toLocaleString()}`,
        scheduled_email: {
          id: data.id,
          recipients: requestData.recipients.length,
          scheduled_for: requestData.scheduled_for,
          subject: requestData.subject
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
    console.error('Schedule email error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Failed to schedule email",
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
