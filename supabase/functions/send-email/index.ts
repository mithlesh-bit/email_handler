import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface Recipient {
  email: string;
  name?: string;
}

interface EmailRequest {
  to?: string | string[] | Recipient | Recipient[];
  cc?: string | string[] | Recipient | Recipient[];
  recipients?: Recipient[];
  subject?: string;
  message?: string;
  text?: string;
  body?: string;
  html?: string;
  from_email?: string;
  from_name?: string;
  template?: string;
  templateData?: any;
  session_id?: string;
}

function validateEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

function normalizeRecipients(data: string | string[] | Recipient | Recipient[] | undefined): Recipient[] {
  if (!data) return [];

  const recipients: Recipient[] = [];

  if (typeof data === 'string') {
    recipients.push({ email: data.trim() });
  } else if (Array.isArray(data)) {
    data.forEach(item => {
      if (typeof item === 'string') {
        recipients.push({ email: item.trim() });
      } else if (item && typeof item === 'object' && item.email) {
        recipients.push(item);
      }
    });
  } else if (typeof data === 'object' && data.email) {
    recipients.push(data);
  }

  const validRecipients = recipients.filter(r => validateEmail(r.email));
  const uniqueRecipients = Array.from(
    new Map(validRecipients.map(r => [r.email, r])).values()
  );

  return uniqueRecipients;
}

function validateAllEmails(recipients: Recipient[], cc: Recipient[]): { valid: boolean; invalid: string[] } {
  const invalid: string[] = [];

  recipients.forEach(r => {
    if (!validateEmail(r.email)) {
      invalid.push(r.email);
    }
  });

  cc.forEach(c => {
    if (!validateEmail(c.email)) {
      invalid.push(c.email);
    }
  });

  return { valid: invalid.length === 0, invalid };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!RESEND_API_KEY) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Configuration error",
          message: "Email service is not configured properly"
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

    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);
    const requestData: EmailRequest = await req.json();

    const toRecipients = normalizeRecipients(requestData.to || requestData.recipients);
    const ccRecipients = normalizeRecipients(requestData.cc);

    if (toRecipients.length === 0) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Validation error",
          message: "No valid recipient email addresses provided"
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

    const validation = validateAllEmails(toRecipients, ccRecipients);
    if (!validation.valid) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Validation error",
          message: `Invalid email address(es): ${validation.invalid.join(', ')}`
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

    const subject = requestData.subject?.trim();
    let body = (requestData.message || requestData.text || requestData.body || '').trim();
    let html = requestData.html?.trim();

    if (!subject) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Validation error",
          message: "Email subject is required"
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

    // Template generation removed - sending plain text emails only
    // HTML is not generated from templates anymore

    if (!body && !html) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Validation error",
          message: "Email body/message is required"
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

    const SENDER_EMAIL = Deno.env.get("SENDER_EMAIL");
    if (!SENDER_EMAIL) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Configuration error",
          message: "SENDER_EMAIL is not configured"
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

    const from_email = SENDER_EMAIL;
    const from_name = requestData.from_name || "Email Assistant";

    const allRecipients = [...toRecipients];

    const emailRecord = await supabase
      .from('email_history')
      .insert({
        session_id: requestData.session_id || null,
        recipients: allRecipients,
        cc: ccRecipients,
        template_id: null,
        subject: subject,
        message: body,
        html_content: html || null,
        template_type: 'plain',
        template_data: {},
        status: 'pending',
        metadata: {
          from_email,
          from_name,
          recipient_count: toRecipients.length,
          cc_count: ccRecipients.length
        }
      })
      .select()
      .single();

    if (emailRecord.error) {
      console.error('Failed to create email record:', emailRecord.error);
    }

    const results = [];
    const errors = [];

    // Helper function to send with retry
    const sendWithRetry = async (recipientEmail: string, maxRetries = 3) => {
      let lastError;

      for (let attempt = 1; attempt <= maxRetries; attempt++) {
        try {
          const emailData: any = {
            from: from_name ? `${from_name} <${from_email}>` : from_email,
            to: [recipientEmail],
            subject: subject,
            text: body,
            html: html || body.replace(/\n/g, '<br>')
          };

          if (ccRecipients.length > 0) {
            emailData.cc = ccRecipients.map(cc => cc.email);
          }

          const response = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              "Authorization": `Bearer ${RESEND_API_KEY}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(emailData),
          });

          const responseData = await response.json();

          if (!response.ok) {
            lastError = responseData.message || responseData.error || "Failed to send email";

            // Retry on rate limit or server errors
            if (response.status === 429 || response.status >= 500) {
              console.log(`Attempt ${attempt} failed for ${recipientEmail}, retrying...`);
              await new Promise(resolve => setTimeout(resolve, 1000 * attempt)); // Exponential backoff
              continue;
            }

            // Don't retry on client errors (400, 403, etc)
            throw new Error(lastError);
          }

          return {
            email: recipientEmail,
            status: 'sent',
            id: responseData.id
          };
        } catch (error) {
          lastError = error.message || "Unknown error occurred";
          if (attempt === maxRetries) {
            throw error;
          }
          console.log(`Attempt ${attempt} failed for ${recipientEmail}, retrying...`);
          await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
        }
      }

      throw new Error(lastError);
    };

    // Send emails with delay between each
    for (let i = 0; i < toRecipients.length; i++) {
      const recipient = toRecipients[i];

      try {
        const result = await sendWithRetry(recipient.email);
        results.push(result);
        console.log(`✓ Sent to ${recipient.email}`);
      } catch (error) {
        errors.push({
          email: recipient.email,
          error: error.message || "Unknown error occurred"
        });
        console.error(`✗ Failed to send to ${recipient.email}:`, error.message);
      }

      // Add 500ms delay between emails to avoid rate limits
      if (i < toRecipients.length - 1) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    if (emailRecord.data) {
      await supabase
        .from('email_history')
        .update({
          status: errors.length === 0 ? 'sent' : (results.length > 0 ? 'partial' : 'failed'),
          error_message: errors.length > 0 ? JSON.stringify(errors) : null,
          sent_at: results.length > 0 ? new Date().toISOString() : null
        })
        .eq('id', emailRecord.data.id);
    }

    const successCount = results.length;
    const failCount = errors.length;
    const totalCount = toRecipients.length;

    let message = '';
    if (successCount === totalCount) {
      message = `Successfully sent email to ${successCount} recipient${successCount > 1 ? 's' : ''}`;
    } else if (successCount > 0) {
      message = `Partially sent: ${successCount} succeeded, ${failCount} failed`;
    } else {
      message = `Failed to send email to all ${failCount} recipient${failCount > 1 ? 's' : ''}`;
    }

    return new Response(
      JSON.stringify({
        success: errors.length === 0,
        message: message,
        sent: successCount,
        failed: failCount,
        total: totalCount,
        results,
        errors: errors.length > 0 ? errors : undefined
      }),
      {
        status: errors.length === 0 ? 200 : (results.length > 0 ? 207 : 400),
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );
  } catch (error) {
    console.error('Send email error:', error);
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
