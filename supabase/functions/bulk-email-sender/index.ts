import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface BulkEmailRequest {
  job_id: string;
}

interface Recipient {
  id: string;
  email: string;
  name: string;
  context: Record<string, any>;
}

const BATCH_SIZE = 10;
const DELAY_BETWEEN_BATCHES = 2000;
const RESEND_API_URL = "https://api.resend.com/emails";

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const resendApiKey = Deno.env.get("RESEND_API_KEY");

    if (!resendApiKey) {
      throw new Error("RESEND_API_KEY not configured");
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    const { job_id }: BulkEmailRequest = await req.json();

    if (!job_id) {
      return new Response(
        JSON.stringify({ error: "job_id is required" }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    const { data: job, error: jobError } = await supabase
      .from("bulk_email_jobs")
      .select("*")
      .eq("id", job_id)
      .single();

    if (jobError || !job) {
      return new Response(
        JSON.stringify({ error: "Job not found" }),
        {
          status: 404,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    await supabase
      .from("bulk_email_jobs")
      .update({ status: "processing", updated_at: new Date().toISOString() })
      .eq("id", job_id);

    const { data: recipients, error: recipientsError } = await supabase
      .from("bulk_email_recipients")
      .select("*")
      .eq("job_id", job_id)
      .eq("status", "pending");

    if (recipientsError || !recipients || recipients.length === 0) {
      await supabase
        .from("bulk_email_jobs")
        .update({
          status: "completed",
          updated_at: new Date().toISOString(),
          completed_at: new Date().toISOString()
        })
        .eq("id", job_id);

      return new Response(
        JSON.stringify({
          success: true,
          message: "No pending recipients to send to"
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

    let sentCount = 0;
    let failedCount = 0;

    for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
      const batch = recipients.slice(i, i + BATCH_SIZE);

      await Promise.all(
        batch.map(async (recipient: Recipient) => {
          try {
            const personalizedBody = personalizeContent(
              job.body,
              recipient.name,
              recipient.context
            );
            const personalizedHtml = job.html_body
              ? personalizeContent(job.html_body, recipient.name, recipient.context)
              : null;

            const emailPayload: any = {
              from: "support@selianueka.resend.app",
              to: [recipient.email],
              subject: job.subject,
              text: personalizedBody,
            };

            if (personalizedHtml) {
              emailPayload.html = personalizedHtml;
            }

            const response = await fetch(RESEND_API_URL, {
              method: "POST",
              headers: {
                "Authorization": `Bearer ${resendApiKey}`,
                "Content-Type": "application/json",
              },
              body: JSON.stringify(emailPayload),
            });

            if (response.ok) {
              const result = await response.json();
              await supabase
                .from("bulk_email_recipients")
                .update({
                  status: "sent",
                  resend_id: result.id,
                  sent_at: new Date().toISOString(),
                })
                .eq("id", recipient.id);
              sentCount++;
            } else {
              const errorData = await response.text();
              await supabase
                .from("bulk_email_recipients")
                .update({
                  status: "failed",
                  error_message: errorData,
                })
                .eq("id", recipient.id);
              failedCount++;
            }
          } catch (error) {
            await supabase
              .from("bulk_email_recipients")
              .update({
                status: "failed",
                error_message: error.message,
              })
              .eq("id", recipient.id);
            failedCount++;
          }
        })
      );

      await supabase
        .from("bulk_email_jobs")
        .update({
          sent_count: job.sent_count + sentCount,
          failed_count: job.failed_count + failedCount,
          updated_at: new Date().toISOString(),
        })
        .eq("id", job_id);

      if (i + BATCH_SIZE < recipients.length) {
        await new Promise((resolve) => setTimeout(resolve, DELAY_BETWEEN_BATCHES));
      }
    }

    await supabase
      .from("bulk_email_jobs")
      .update({
        status: "completed",
        sent_count: job.sent_count + sentCount,
        failed_count: job.failed_count + failedCount,
        updated_at: new Date().toISOString(),
        completed_at: new Date().toISOString(),
      })
      .eq("id", job_id);

    return new Response(
      JSON.stringify({
        success: true,
        job_id,
        sent_count: sentCount,
        failed_count: failedCount,
        total_processed: sentCount + failedCount,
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
        error: "Failed to send bulk emails",
        message: error.message,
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

function personalizeContent(
  content: string,
  name: string,
  context: Record<string, any>
): string {
  let result = content;

  if (name) {
    result = result.replace(/\{\{name\}\}/gi, name);
    result = result.replace(/\{\{firstName\}\}/gi, name.split(" ")[0]);
  }

  for (const [key, value] of Object.entries(context)) {
    const regex = new RegExp(`\\{\\{${key}\\}\\}`, "gi");
    result = result.replace(regex, String(value));
  }

  return result;
}