import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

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
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Find all emails that should be sent now
    const now = new Date().toISOString();
    const { data: scheduledEmails, error: fetchError } = await supabase
      .from('scheduled_emails')
      .select('*')
      .eq('status', 'scheduled')
      .lte('scheduled_for', now)
      .order('scheduled_for', { ascending: true })
      .limit(50); // Process 50 at a time

    if (fetchError) {
      throw fetchError;
    }

    if (!scheduledEmails || scheduledEmails.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          message: "No emails to send at this time",
          processed: 0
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

    console.log(`Processing ${scheduledEmails.length} scheduled emails`);

    let sentCount = 0;
    let failedCount = 0;

    for (const email of scheduledEmails) {
      try {
        // Mark as sending
        await supabase
          .from('scheduled_emails')
          .update({ status: 'sending' })
          .eq('id', email.id);

        const recipients = email.recipients as Array<{ email: string; name?: string }>;
        const isBulk = recipients.length > 1;

        // Send using appropriate endpoint
        if (isBulk) {
          // Use bulk sender for multiple recipients
          const bulkResponse = await fetch(
            `${SUPABASE_URL}/functions/v1/send-bulk-emails-background`,
            {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                session_id: email.session_id,
                recipients: recipients,
                subject: email.subject,
                message: email.message,
                template: email.template || 'modern',
                templateData: email.template_data || {}
              })
            }
          );

          if (!bulkResponse.ok) {
            throw new Error('Bulk send failed');
          }

          await supabase
            .from('scheduled_emails')
            .update({
              status: 'sent',
              sent_at: new Date().toISOString()
            })
            .eq('id', email.id);

          sentCount++;
          console.log(`✓ Bulk email ${email.id} sent to ${recipients.length} recipients`);
        } else {
          // Use single email sender
          const sendResponse = await fetch(
            `${SUPABASE_URL}/functions/v1/send-email`,
            {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                to: recipients,
                cc: email.cc || [],
                subject: email.subject,
                message: email.message,
                html: email.html_content,
                template: email.template,
                templateData: email.template_data,
                session_id: email.session_id
              })
            }
          );

          const sendResult = await sendResponse.json();

          if (!sendResponse.ok || !sendResult.success) {
            throw new Error(sendResult.message || 'Send failed');
          }

          await supabase
            .from('scheduled_emails')
            .update({
              status: 'sent',
              sent_at: new Date().toISOString()
            })
            .eq('id', email.id);

          sentCount++;
          console.log(`✓ Single email ${email.id} sent to ${recipients[0].email}`);
        }
      } catch (error) {
        console.error(`✗ Failed to send email ${email.id}:`, error);

        await supabase
          .from('scheduled_emails')
          .update({
            status: 'failed',
            error_message: error.message || 'Unknown error'
          })
          .eq('id', email.id);

        failedCount++;
      }

      // Small delay between emails
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: `Processed ${scheduledEmails.length} scheduled emails`,
        sent: sentCount,
        failed: failedCount,
        total: scheduledEmails.length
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
    console.error('Scheduler worker error:', error);
    return new Response(
      JSON.stringify({
        success: false,
        error: "Scheduler error",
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
