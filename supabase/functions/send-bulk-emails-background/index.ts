import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface BulkEmailRequest {
  session_id: string;
  recipients: Array<{ email: string; name?: string; context?: Record<string, any> }>;
  subject: string;
  message: string;
  template: string;
  templateData: any;
}

const BATCH_SIZE = 10;
const DELAY = 2000;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
    const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const {
      session_id,
      recipients,
      subject,
      message,
      template,
      templateData,
    }: BulkEmailRequest = await req.json();

    // Respond immediately to avoid timeout
    const response = new Response(
      JSON.stringify({
        success: true,
        message: "Bulk email job started",
        total: recipients.length,
      }),
      {
        status: 200,
        headers: {
          ...corsHeaders,
          "Content-Type": "application/json",
        },
      }
    );

    // Continue processing in background
    (async () => {
      let sentCount = 0;
      let failedCount = 0;

      try {
        for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
          const batch = recipients.slice(i, i + BATCH_SIZE);

          const results = await Promise.allSettled(
            batch.map(async (recipient) => {
              try {
                // Personalize the message
                let personalizedMessage = message;
                if (recipient.name) {
                  personalizedMessage = personalizedMessage.replace(
                    /\{\{name\}\}/gi,
                    recipient.name
                  );
                  personalizedMessage = personalizedMessage.replace(
                    /\{\{firstName\}\}/gi,
                    recipient.name.split(" ")[0]
                  );
                }

                // Replace custom placeholders
                if (recipient.context) {
                  for (const [key, value] of Object.entries(recipient.context)) {
                    const regex = new RegExp(`\\{\\{${key}\\}\\}`, "gi");
                    personalizedMessage = personalizedMessage.replace(
                      regex,
                      String(value)
                    );
                  }
                }

                const sendResponse = await fetch(
                  `${SUPABASE_URL}/functions/v1/send-email`,
                  {
                    method: "POST",
                    headers: {
                      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                      to: [recipient.email],
                      subject: subject,
                      message: personalizedMessage,
                      template: template,
                      templateData: {
                        ...templateData,
                        mainContent: personalizedMessage,
                      },
                    }),
                  }
                );

                const sendData = await sendResponse.json();

                if (!sendResponse.ok || !sendData.success) {
                  throw new Error(sendData.message || "Failed to send");
                }

                return { success: true };
              } catch (error) {
                console.error(`Failed to send to ${recipient.email}:`, error);
                return { success: false, error: error.message };
              }
            })
          );

          // Count results
          results.forEach((result) => {
            if (result.status === "fulfilled" && result.value.success) {
              sentCount++;
            } else {
              failedCount++;
            }
          });

          // Add delay between batches
          if (i + BATCH_SIZE < recipients.length) {
            await new Promise((resolve) => setTimeout(resolve, DELAY));
          }
        }

        // Update session with completion notification
        await supabase.from("chat_sessions").update({
          context: {
            bulk_complete: true,
            bulk_sent: sentCount,
            bulk_failed: failedCount,
            bulk_completed_at: new Date().toISOString(),
          },
        }).eq("id", session_id);
      } catch (error) {
        console.error("Background bulk send error:", error);

        // Update session with error
        await supabase.from("chat_sessions").update({
          context: {
            bulk_complete: true,
            bulk_error: error.message,
            bulk_sent: sentCount,
            bulk_failed: failedCount,
          },
        }).eq("id", session_id);
      }
    })();

    return response;
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: "Failed to start bulk email job",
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
