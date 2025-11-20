import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.57.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface ChatRequest {
  message: string;
  session_id?: string;
  file_data?: string;
  context?: any;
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

    const supabase = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE_KEY!);
    const { message, session_id, file_data, context }: ChatRequest = await req.json();

    if (!message && !file_data) {
      return new Response(
        JSON.stringify({ error: "Message or file_data is required" }),
        {
          status: 400,
          headers: {
            ...corsHeaders,
            "Content-Type": "application/json",
          },
        }
      );
    }

    let sessionId = session_id;
    let sessionData: any = null;

    if (sessionId) {
      const { data } = await supabase
        .from('chat_sessions')
        .select('*')
        .eq('id', sessionId)
        .maybeSingle();
      sessionData = data;
    }

    if (!sessionData) {
      const { data, error } = await supabase
        .from('chat_sessions')
        .insert({
          messages: [],
          context: context || {}
        })
        .select()
        .single();

      if (error) {
        throw new Error(`Failed to create session: ${error.message}`);
      }

      sessionData = data;
      sessionId = data.id;
    }

    const messages = sessionData.messages || [];
    messages.push({
      role: 'user',
      content: message || 'Uploaded file',
      timestamp: new Date().toISOString()
    });

    let response_text = '';
    let action = null;

    if (file_data) {
      try {
        const parseResponse = await fetch(`${SUPABASE_URL}/functions/v1/parse-excel`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ file_data })
        });

        if (!parseResponse.ok) {
          throw new Error('Failed to parse Excel file');
        }

        const parseResult = await parseResponse.json();
        const recipients = parseResult.recipients || [];

        response_text = `Great! I found ${recipients.length} recipients in your Excel file.\n\nWhat subject and message would you like me to send them?`;
        action = {
          action: 'bulk_email_waiting',
          recipients: recipients,
          missing_fields: ['subject', 'message']
        };

        await supabase
          .from('chat_sessions')
          .update({
            context: {
              ...sessionData.context,
              bulk_recipients: recipients,
              pending_bulk: true
            }
          })
          .eq('id', sessionId);
      } catch (error) {
        response_text = `Sorry, I couldn't parse the Excel file. ${error.message}`;
        action = { action: 'error', error: error.message };
      }
    } else {
      const userMessage = message.toLowerCase().trim();

      const greetings = ['hello', 'hi', 'hey', 'hii', 'hiii', 'good morning', 'good afternoon', 'good evening'];
      const isGreeting = greetings.some(g => userMessage === g || userMessage.startsWith(g + ' ') || userMessage.startsWith(g + ','));

      const isHistoryQuery = (
        userMessage.includes('show my') && (userMessage.includes('email') || userMessage.includes('sent') || userMessage.includes('received')) ||
        userMessage.includes('show me') && (userMessage.includes('email') || userMessage.includes('sent') || userMessage.includes('received')) ||
        userMessage.includes('show email') ||
        userMessage.includes('list my') ||
        userMessage.includes('list email') ||
        userMessage.includes('search email') ||
        userMessage.includes('find email') ||
        userMessage.includes('email history') ||
        userMessage.includes('sent history') ||
        userMessage.includes('received history') ||
        (userMessage.includes('latest') || userMessage.includes('last')) &&
        (userMessage.includes('email') || userMessage.includes('sent') || userMessage.includes('received')) &&
        !userMessage.includes('send') ||
        userMessage.match(/top \d+.*email/) ||
        userMessage.match(/latest \d+.*email/) ||
        userMessage.startsWith('what') && (userMessage.includes('email') || userMessage.includes('sent') || userMessage.includes('received')) && !userMessage.includes('send') ||
        userMessage.includes('received from') ||
        userMessage.includes('got from') ||
        userMessage.includes('emails i sent') ||
        userMessage.includes('emails i received') ||
        userMessage.includes('emails did i receive') ||
        userMessage.includes('emails we sent') ||
        userMessage.includes('sent to') && userMessage.includes('@')
      );

      if (isHistoryQuery) {
        try {
          const historyResponse = await fetch(`${SUPABASE_URL}/functions/v1/email-history-search`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ query: message })
          });

          if (!historyResponse.ok) {
            throw new Error('History search failed');
          }

          const historyResult = await historyResponse.json();
          response_text = historyResult.results || 'No emails found.';
          action = {
            action: 'history_search',
            filters: historyResult.filters,
            counts: historyResult.counts
          };
        } catch (error) {
          response_text = `I couldn't search the email history right now. ${error.message}`;
          action = { action: 'error', error: error.message };
        }
      } else if (isGreeting && !sessionData.context?.pending_email) {
        response_text = "Hello! I'm your Email Assistant. I can help you:\n\n• Send emails to one or multiple recipients\n• Search email history (try: 'show my last emails')\n• Parse Excel files with recipient lists\n• Draft professional emails\n\nWhat would you like to do? For example:\n• 'Send an email to john@example.com about the meeting'\n• 'Show me emails I sent today'\n• 'What was the last email from support@company.com?'\n• 'Upload an Excel file with recipients'";
        action = { action: 'greeting' };
      } else if (userMessage === '__EMAIL_SENT_CONFIRMATION__') {
        response_text = "Email sent successfully!";
        action = { action: 'confirmed' };
      } else if (userMessage === 'yes' && sessionData.context?.pending_email) {
        try {
          const pendingEmail = sessionData.context.pending_email;
          const isBulk = sessionData.context?.pending_bulk === true;
          const isScheduled = pendingEmail.schedule_for && pendingEmail.schedule_for.length > 0;

          // If scheduled, use schedule-email function instead
          if (isScheduled) {
            const scheduleResponse = await fetch(`${SUPABASE_URL}/functions/v1/schedule-email`, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                session_id: sessionId,
                recipients: pendingEmail.recipients,
                cc: pendingEmail.cc || [],
                subject: pendingEmail.subject,
                message: pendingEmail.message,
                template: pendingEmail.templateType || 'modern',
                template_data: pendingEmail.templateData || {
                  companyName: "Your Brand",
                  headline: pendingEmail.subject,
                  mainContent: pendingEmail.message
                },
                scheduled_for: pendingEmail.schedule_for
              })
            });

            const scheduleResult = await scheduleResponse.json();

            if (scheduleResult.success) {
              response_text = `✅ Email scheduled successfully!\n\n⏰ Will be sent ${pendingEmail.schedule_parsed}\n📧 To ${pendingEmail.recipients.length} recipient(s)\n\nWhat else can I help you with?`;
              action = { action: 'scheduled', success: true };
            } else {
              response_text = `❌ Failed to schedule email: ${scheduleResult.message || scheduleResult.error}`;
              action = { action: 'schedule_failed', error: scheduleResult.message };
            }

            await supabase
              .from('chat_sessions')
              .update({
                context: {
                  ...sessionData.context,
                  pending_bulk: false,
                  pending_email: null
                }
              })
              .eq('id', sessionId);

          } else if (isBulk) {
            response_text = `🚀 Starting bulk email send to ${pendingEmail.recipients.length} recipients...\n\nI'll send them in the background and notify you when complete. You can continue using the chat!`;
            action = { action: 'bulk_sending', count: pendingEmail.recipients.length };

            await supabase
              .from('chat_sessions')
              .update({
                context: {
                  ...sessionData.context,
                  pending_bulk: false,
                  pending_email: null
                }
              })
              .eq('id', sessionId);

            fetch(`${SUPABASE_URL}/functions/v1/send-bulk-emails-background`, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                session_id: sessionId,
                recipients: pendingEmail.recipients,
                subject: pendingEmail.subject,
                message: pendingEmail.message,
                template: pendingEmail.templateType || 'modern',
                templateData: pendingEmail.templateData || {
                  companyName: "Your Brand",
                  headline: pendingEmail.subject,
                  mainContent: pendingEmail.message
                }
              })
            }).catch(err => console.error('Background job error:', err));
          } else {
            const sendResponse = await fetch(`${SUPABASE_URL}/functions/v1/send-email`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              to: pendingEmail.recipients.map((r: any) => r.email),
              cc: pendingEmail.cc && pendingEmail.cc.length > 0 ? pendingEmail.cc.map((c: any) => c.email) : undefined,
              subject: pendingEmail.subject,
              message: pendingEmail.message,
              template: pendingEmail.templateType || 'ecommerce',
              templateData: pendingEmail.templateData || {
                companyName: "Your Brand",
                headline: pendingEmail.subject,
                mainContent: pendingEmail.message
              }
            })
          });

          const sendResult = await sendResponse.json();

            if (sendResult.success) {
              response_text = `✅ Email sent successfully to ${sendResult.sent} recipient(s)!\n\nWhat else can I help you with?`;
              action = { action: 'sent', success: true };

              await supabase
                .from('chat_sessions')
                .update({
                  context: {
                    last_action: 'sent',
                    last_sent_at: new Date().toISOString(),
                    email_count: (sessionData.context?.email_count || 0) + 1
                  },
                  messages: []
                })
                .eq('id', sessionId);
            } else {
              const errorDetails = sendResult.errors && sendResult.errors.length > 0
                ? sendResult.errors[0].error
                : sendResult.message || 'Unknown error';

              response_text = `❌ Failed to send email.\n\nError: ${errorDetails}`;
              action = { action: 'send_failed', error: errorDetails };
            }
          }
        } catch (error) {
          response_text = `❌ Failed to send email: ${error.message}`;
          action = { action: 'error', error: error.message };
        }
      } else if (userMessage === 'no' && sessionData.context?.pending_email) {
        response_text = "Email cancelled. What would you like to do next?";
        action = { action: 'cancelled' };

        await supabase
          .from('chat_sessions')
          .update({
            context: {
              last_action: 'cancelled',
              email_count: sessionData.context?.email_count || 0
            }
          })
          .eq('id', sessionId);
      } else {
        const isNewEmailRequest = !sessionData.context?.pending_email &&
                                   (sessionData.context?.last_action === 'sent' ||
                                    sessionData.context?.last_action === 'cancelled') &&
                                   !userMessage.includes('yes') &&
                                   !userMessage.includes('no');

        const contextToSend = isNewEmailRequest ? {
          email_count: sessionData.context?.email_count || 0
        } : sessionData.context;

        try {
          const aiResponse = await fetch(`${SUPABASE_URL}/functions/v1/ai-orchestrator`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${SUPABASE_ANON_KEY}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              provider: 'claude',
              task: 'extract_intent',
              prompt: message,
              data: contextToSend
            })
          });

          const aiResult = await aiResponse.json();

          if (!aiResponse.ok || !aiResult.success) {
            console.error('AI processing failed:', aiResult);
            response_text = `I'm having trouble understanding your request. Please tell me:\n• Who should I send the email to?\n• What's the subject?\n• What's the message?`;
            action = { action: 'manual_input', error: aiResult.message };
          } else {
            action = aiResult.result;

            // CRITICAL: If we have bulk_recipients in context, ALWAYS use them
            if (sessionData.context?.bulk_recipients && sessionData.context.bulk_recipients.length > 0) {
              action.recipients = sessionData.context.bulk_recipients;
              console.log(`Using ${action.recipients.length} bulk recipients from context`);
            }

            if (action.action === 'non_email') {
              response_text = "I only handle email-related tasks. How can I help you send an email?";
            } else if (action.missing_fields && action.missing_fields.length > 0) {
              if (action.follow_up_question) {
                response_text = action.follow_up_question;
              } else {
                const missing = action.missing_fields.map((f: string) => {
                  if (f === 'recipient') return 'recipient email address';
                  if (f === 'subject') return 'email subject';
                  if (f === 'message') return 'email message/body';
                  return f;
                });
                response_text = `I need some more information:\n${missing.map((m: string) => `• ${m}`).join('\n')}`;
              }

              const pendingRecipient = action.recipients && action.recipients.length > 0
                ? action.recipients[0].email
                : sessionData.context?.pending_recipient;

              await supabase
                .from('chat_sessions')
                .update({
                  context: {
                    ...sessionData.context,
                    pending_recipient: pendingRecipient,
                    pending_recipients: action.recipients || sessionData.context?.pending_recipients,
                    pending_cc: action.cc || sessionData.context?.pending_cc,
                    pending_subject: action.subject || sessionData.context?.pending_subject,
                    pending_message: action.message || sessionData.context?.pending_message
                  }
                })
                .eq('id', sessionId);
            }

            if (!action.missing_fields || action.missing_fields.length === 0) {
              if (!action.subject) {
                action.subject = 'Email from ' + (action.recipients && action.recipients[0]?.name || 'sender');
              }

              if (!action.message || action.message === 'undefined') {
                action.message = `Hi,\n\nThank you for your message.\n\nBest regards`;
              }

              // Check if we still don't have recipients (should have been set earlier from bulk_recipients)
              if (!action.recipients || action.recipients.length === 0) {
                response_text = "I need to know who to send the email to. Please provide at least one recipient email address.";
                action.missing_fields = ['recipient'];
              }

              if (action.recipients && action.recipients.length > 0) {
                let previewText = `📧 **Email Preview:**\n\n**To:** ${action.recipients.map((r: any) => r.email).join(', ')}\n`;

                if (action.cc && action.cc.length > 0) {
                  previewText += `**CC:** ${action.cc.map((c: any) => c.email).join(', ')}\n`;
                }

                previewText += `**Subject:** ${action.subject}\n**Message:**\n${action.message}\n`;

                // Add schedule info if present
                if (action.schedule_for && action.schedule_parsed) {
                  previewText += `\n⏰ **Scheduled for:** ${action.schedule_parsed}\n`;
                }

                previewText += `\n---\n\n**Should I send this email? (yes/no)**`;

                response_text = previewText;

                const isBulk = sessionData.context?.bulk_recipients && action.recipients.length > 1;

              await supabase
                  .from('chat_sessions')
                  .update({
                    context: {
                      ...sessionData.context,
                      pending_email: {
                        recipients: action.recipients,
                        cc: action.cc || [],
                        subject: action.subject,
                        message: action.message,
                        templateType: 'modern',
                        schedule_for: action.schedule_for || null,
                        schedule_parsed: action.schedule_parsed || null
                      },
                      pending_bulk: isBulk
                    }
                  })
                  .eq('id', sessionId);

                action.action = 'preview';
              }
            }
          }
        } catch (error) {
          console.error('Chat processing error:', error);
          response_text = `I encountered an error: ${error.message}\n\nPlease try again or provide:\n• Recipient email\n• Subject\n• Message`;
          action = { action: 'error', error: error.message };
        }
      }
    }

    messages.push({
      role: 'assistant',
      content: response_text,
      timestamp: new Date().toISOString(),
      action: action
    });

    await supabase
      .from('chat_sessions')
      .update({
        messages: messages,
        updated_at: new Date().toISOString()
      })
      .eq('id', sessionId);

    return new Response(
      JSON.stringify({
        success: true,
        session_id: sessionId,
        message: response_text,
        action: action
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
    console.error('Chat handler error:', error);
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
