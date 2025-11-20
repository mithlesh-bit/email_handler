import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.39.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, svix-id, svix-timestamp, svix-signature",
};

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const RECEIVER_EMAIL = Deno.env.get("RECEIVER_EMAIL");
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      return new Response(
        JSON.stringify({ success: false, error: 'Supabase not configured' }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const webhookData = await req.json();

    console.log('Resend webhook received:', {
      type: webhookData.type,
      created_at: webhookData.created_at,
      data: webhookData.data
    });

    if (webhookData.type === 'email.received') {
      const email = webhookData.data;

      const fromEmail = email.from || '';
      const toEmail = email.to?.[0] || RECEIVER_EMAIL || '';
      const subject = email.subject || 'No Subject';

      let textBody = '';
      let htmlBody = '';

      const emailId = email.id || email.email_id;
      console.log('Email ID to fetch:', emailId, 'from email.id:', email.id, 'from email.email_id:', email.email_id);

      if (RESEND_API_KEY && emailId) {
        const endpoints = [
          `https://api.resend.com/emails/receiving/${emailId}`,
          `https://api.resend.com/emails/${emailId}/receiving`,
          `https://api.resend.com/inbound/${emailId}`
        ];

        for (const endpoint of endpoints) {
          try {
            console.log('Trying endpoint:', endpoint);
            const emailDetailsResponse = await fetch(endpoint, {
              method: 'GET',
              headers: {
                'Authorization': `Bearer ${RESEND_API_KEY}`
              }
            });

            if (emailDetailsResponse.ok) {
              const emailDetails = await emailDetailsResponse.json();
              console.log('SUCCESS! Email details received from:', endpoint);
              console.log('Response keys:', Object.keys(emailDetails));

              textBody = emailDetails.text || emailDetails.plain_text || '';
              htmlBody = emailDetails.html || emailDetails.html_body || '';

              if (textBody || htmlBody) {
                console.log('Email body fetched successfully');
                break;
              }
            } else {
              console.log(`${endpoint} returned:`, emailDetailsResponse.status, await emailDetailsResponse.text());
            }
          } catch (fetchError) {
            console.error(`Error with ${endpoint}:`, fetchError);
          }
        }
      }

      if (!textBody && !htmlBody) {
        textBody = `Email received but body content is not available yet.\n\n` +
                   `This may be because:\n` +
                   `1. Resend inbound email receiving needs to be fully configured\n` +
                   `2. The email is still being processed\n` +
                   `3. API access to received email content is not enabled\n\n` +
                   `Email ID: ${emailId}\n` +
                   `From: ${fromEmail}\n` +
                   `Subject: ${subject}`;
      }

      console.log('Processing received email:', {
        from: fromEmail,
        to: toEmail,
        subject: subject
      });

      const emailMetadata = {
        to: toEmail,
        cc: email.cc || null,
        bcc: email.bcc || null,
        reply_to: email.reply_to || null,
        received_at: webhookData.created_at || new Date().toISOString(),
        message_id: emailId || null,
        raw_webhook_data: webhookData
      };

      const { data: received, error: insertError } = await supabase
        .from('received_emails')
        .insert({
          from_email: fromEmail,
          from_name: email.from_name || null,
          subject: subject,
          body: htmlBody || textBody,
          status: 'pending',
          metadata: emailMetadata
        })
        .select()
        .maybeSingle();

      if (insertError) {
        console.error('Database insert error:', insertError);
        throw insertError;
      }

      console.log('Email stored in database:', received?.id);

      // Trigger auto-reply if enabled
      if (received?.id) {
        const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY");
        console.log('Triggering auto-reply for email:', received.id);

        try {
          const autoReplyResponse = await fetch(`${SUPABASE_URL}/functions/v1/auto-reply-engine`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              email_id: received.id,
              sender_email: fromEmail,
              sender_name: email.from_name || null,
              subject: subject,
              content: textBody || htmlBody
            })
          });

          const autoReplyResult = await autoReplyResponse.json();
          console.log('Auto-reply trigger result:', autoReplyResult);

          if (!autoReplyResponse.ok) {
            console.error('Auto-reply failed:', autoReplyResult);
          }
        } catch (err) {
          console.error('Auto-reply trigger error:', err);
        }
      }

      return new Response(
        JSON.stringify({
          success: true,
          message: 'Email received and stored',
          email_id: received?.id
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: 'Webhook received',
        type: webhookData.type
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error('Webhook error:', error);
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
