import { useState, useRef, useEffect } from 'react';
import { Send, Upload, Loader2, CheckCircle2, Mail, Sparkles, FileSpreadsheet, Inbox, X } from 'lucide-react';
import EmailHTMLPreview from './EmailHTMLPreview';
import EmailPanel from './EmailPanel';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  action?: any;
}

interface ChatInterfaceProps {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export default function ChatInterface({ supabaseUrl, supabaseAnonKey }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'Hi! I\'m your email assistant. I can help you send emails, validate addresses, parse Excel files, or draft content. What would you like to do?',
      timestamp: new Date().toISOString()
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<any>(null);
  const [showEmailPreview, setShowEmailPreview] = useState(false);
  const [previewEmail, setPreviewEmail] = useState<any>(null);
  const [showEmailPanel, setShowEmailPanel] = useState(false);
  const [bulkEmailStatus, setBulkEmailStatus] = useState<{ sent: number; failed: number; total: number } | null>(null);
  const [showBulkNotification, setShowBulkNotification] = useState(false);
  const [isBulkSend, setIsBulkSend] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pollIntervalRef = useRef<number | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Poll for bulk email completion
  useEffect(() => {
    if (!sessionId) return;

    const pollBulkStatus = async () => {
      try {
        const { createClient } = await import('@supabase/supabase-js');
        const supabase = createClient(supabaseUrl, supabaseAnonKey);

        const { data } = await supabase
          .from('chat_sessions')
          .select('context')
          .eq('id', sessionId)
          .single();

        if (data?.context?.bulk_complete) {
          setBulkEmailStatus({
            sent: data.context.bulk_sent || 0,
            failed: data.context.bulk_failed || 0,
            total: (data.context.bulk_sent || 0) + (data.context.bulk_failed || 0)
          });
          setShowBulkNotification(true);

          // Clear the flag
          await supabase
            .from('chat_sessions')
            .update({
              context: {
                ...data.context,
                bulk_complete: false
              }
            })
            .eq('id', sessionId);

          // Stop polling
          if (pollIntervalRef.current) {
            clearInterval(pollIntervalRef.current);
            pollIntervalRef.current = null;
          }
        }
      } catch (error) {
        console.error('Error polling bulk status:', error);
      }
    };

    // Start polling when we have a bulk email action
    const lastMessage = messages[messages.length - 1];
    if (lastMessage?.action?.action === 'bulk_sending' && !pollIntervalRef.current) {
      pollIntervalRef.current = window.setInterval(pollBulkStatus, 3000);
    }

    return () => {
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    };
  }, [sessionId, messages, supabaseUrl, supabaseAnonKey]);

  const handleSendMessage = async (message?: string) => {
    const messageText = message || input.trim();
    if (!messageText || loading) return;

    setInput('');
    setLoading(true);

    const userMessage: Message = {
      role: 'user',
      content: messageText,
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage]);

    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/chat-handler`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: messageText,
          session_id: sessionId,
          context: pendingAction
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to process message');
      }

      setSessionId(data.session_id);

      const assistantMessage: Message = {
        role: 'assistant',
        content: data.message,
        timestamp: new Date().toISOString(),
        action: data.action
      };

      setMessages(prev => [...prev, assistantMessage]);

      if (data.action?.action === 'bulk_sending') {
        // Start polling for completion
        if (!pollIntervalRef.current) {
          pollIntervalRef.current = window.setInterval(async () => {
            try {
              const { createClient } = await import('@supabase/supabase-js');
              const supabase = createClient(supabaseUrl, supabaseAnonKey);

              const { data: sessionData } = await supabase
                .from('chat_sessions')
                .select('context')
                .eq('id', sessionId)
                .single();

              if (sessionData?.context?.bulk_complete) {
                setBulkEmailStatus({
                  sent: sessionData.context.bulk_sent || 0,
                  failed: sessionData.context.bulk_failed || 0,
                  total: (sessionData.context.bulk_sent || 0) + (sessionData.context.bulk_failed || 0)
                });
                setShowBulkNotification(true);

                // Clear the flag
                await supabase
                  .from('chat_sessions')
                  .update({
                    context: {
                      ...sessionData.context,
                      bulk_complete: false
                    }
                  })
                  .eq('id', sessionId);

                // Stop polling
                if (pollIntervalRef.current) {
                  clearInterval(pollIntervalRef.current);
                  pollIntervalRef.current = null;
                }
              }
            } catch (error) {
              console.error('Error checking bulk status:', error);
            }
          }, 3000);
        }
      } else if (data.action?.action === 'preview' && data.action.recipients && data.action.subject && data.action.message) {
        setPreviewEmail({
          recipients: data.action.recipients,
          cc: data.action.cc || [],
          subject: data.action.subject,
          message: data.action.message,
          templateType: data.action.templateType,
          templateData: data.action.templateData
        });
        setIsBulkSend(data.action.recipients.length > 1);
        setShowEmailPreview(true);
      } else if (data.requires_confirmation) {
        setPendingAction(data.action);
      } else if (data.action?.action === 'send_email' && !data.action.missing_fields) {
        setPendingAction(data.action);
      }
    } catch (error) {
      const errorMessage: Message = {
        role: 'assistant',
        content: `Error: ${error instanceof Error ? error.message : 'Something went wrong'}`,
        timestamp: new Date().toISOString()
      };
      setMessages(prev => [...prev, errorMessage]);
    } finally {
      setLoading(false);
    }
  };

  const handleConfirmSend = async (editedEmail?: { recipients: string[]; cc: string[]; subject: string; message: string; templateData?: any }) => {
    const emailData = editedEmail || previewEmail;
    if (!emailData) return;

    setLoading(true);
    setShowEmailPreview(false);

    try {
      const recipients = editedEmail?.recipients
        ? editedEmail.recipients.map(email => ({ email, name: email.split('@')[0] }))
        : previewEmail?.recipients || [];

      if (isBulkSend && recipients.length > 1) {
        const resultMessage: Message = {
          role: 'assistant',
          content: `🚀 Starting bulk email send to ${recipients.length} recipients...\n\nI'll send them in the background and notify you when complete!`,
          timestamp: new Date().toISOString()
        };
        setMessages(prev => [...prev, resultMessage]);

        fetch(`${supabaseUrl}/functions/v1/send-bulk-emails-background`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${supabaseAnonKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            session_id: sessionId,
            recipients: recipients,
            subject: emailData.subject,
            message: emailData.message,
            template: previewEmail?.templateType || 'modern',
            templateData: editedEmail?.templateData || previewEmail?.templateData || {
              companyName: "Your Brand",
              headline: emailData.subject,
              mainContent: emailData.message
            }
          })
        }).catch(err => console.error('Background job error:', err));

        if (!pollIntervalRef.current) {
          pollIntervalRef.current = window.setInterval(async () => {
            try {
              const { createClient } = await import('@supabase/supabase-js');
              const supabase = createClient(supabaseUrl, supabaseAnonKey);

              const { data: sessionData } = await supabase
                .from('chat_sessions')
                .select('context')
                .eq('id', sessionId)
                .single();

              if (sessionData?.context?.bulk_complete) {
                setBulkEmailStatus({
                  sent: sessionData.context.bulk_sent || 0,
                  failed: sessionData.context.bulk_failed || 0,
                  total: (sessionData.context.bulk_sent || 0) + (sessionData.context.bulk_failed || 0)
                });
                setShowBulkNotification(true);

                await supabase
                  .from('chat_sessions')
                  .update({
                    context: {
                      ...sessionData.context,
                      bulk_complete: false
                    }
                  })
                  .eq('id', sessionId);

                if (pollIntervalRef.current) {
                  clearInterval(pollIntervalRef.current);
                  pollIntervalRef.current = null;
                }
              }
            } catch (error) {
              console.error('Error checking bulk status:', error);
            }
          }, 3000);
        }

        setPreviewEmail(null);
        setPendingAction(null);
        setIsBulkSend(false);
      } else {
        const toEmails = recipients.map((r: any) => r.email);
        const ccEmails = editedEmail?.cc || previewEmail?.cc?.map((c: any) => c.email) || [];

        const response = await fetch(`${supabaseUrl}/functions/v1/send-email`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${supabaseAnonKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            to: toEmails,
            cc: ccEmails.length > 0 ? ccEmails : undefined,
            subject: emailData.subject,
            message: emailData.message,
            template: previewEmail?.templateType || 'ecommerce',
            templateData: editedEmail?.templateData || previewEmail?.templateData || {
              companyName: "Your Brand",
              headline: emailData.subject,
              mainContent: emailData.message
            },
            session_id: sessionId
          }),
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          const errorDetails = data.errors && data.errors.length > 0
            ? data.errors[0].error
            : data.message || 'Failed to send email';
          throw new Error(errorDetails);
        }

        const resultMessage: Message = {
          role: 'assistant',
          content: `✅ Email sent successfully to ${data.sent} recipient(s)!\n\nWhat else can I help you with?`,
          timestamp: new Date().toISOString()
        };

        setMessages(prev => [...prev, resultMessage]);
        setPreviewEmail(null);
        setPendingAction(null);

        await fetch(`${supabaseUrl}/functions/v1/chat-handler`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${supabaseAnonKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: '__EMAIL_SENT_CONFIRMATION__',
            session_id: sessionId
          }),
        });
      }
    } catch (error) {
      const errorMessage: Message = {
        role: 'assistant',
        content: `❌ Failed to send email.\n\nError: ${error instanceof Error ? error.message : 'Unknown error'}`,
        timestamp: new Date().toISOString()
      };
      setMessages(prev => [...prev, errorMessage]);
      setShowEmailPreview(false);
    } finally {
      setLoading(false);
    }
  };

  const handleCancelPreview = async () => {
    setShowEmailPreview(false);
    setPreviewEmail(null);

    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/chat-handler`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: 'no',
          session_id: sessionId
        }),
      });

      const data = await response.json();

      if (response.ok && data.message) {
        const cancelMessage: Message = {
          role: 'assistant',
          content: data.message,
          timestamp: new Date().toISOString()
        };
        setMessages(prev => [...prev, cancelMessage]);
      }
    } catch (error) {
      const cancelMessage: Message = {
        role: 'assistant',
        content: 'Email cancelled. What would you like to do next?',
        timestamp: new Date().toISOString()
      };
      setMessages(prev => [...prev, cancelMessage]);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setLoading(true);

    const userMessage: Message = {
      role: 'user',
      content: `Uploaded file: ${file.name}`,
      timestamp: new Date().toISOString()
    };

    setMessages(prev => [...prev, userMessage]);

    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64Data = e.target?.result as string;

        const response = await fetch(`${supabaseUrl}/functions/v1/chat-handler`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${supabaseAnonKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: `Processing Excel file: ${file.name}`,
            session_id: sessionId,
            file_data: base64Data
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.error || 'Failed to process file');
        }

        setSessionId(data.session_id);

        const assistantMessage: Message = {
          role: 'assistant',
          content: data.message,
          timestamp: new Date().toISOString(),
          action: data.action
        };

        setMessages(prev => [...prev, assistantMessage]);

        if (data.action) {
          setPendingAction(data.action);
        }

        setLoading(false);
      };

      reader.onerror = () => {
        const errorMessage: Message = {
          role: 'assistant',
          content: 'Error reading file. Please try again.',
          timestamp: new Date().toISOString()
        };
        setMessages(prev => [...prev, errorMessage]);
        setLoading(false);
      };

      reader.readAsDataURL(file);
    } catch (error) {
      const errorMessage: Message = {
        role: 'assistant',
        content: `Error: ${error instanceof Error ? error.message : 'Failed to upload file'}`,
        timestamp: new Date().toISOString()
      };
      setMessages(prev => [...prev, errorMessage]);
      setLoading(false);
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <>
      {showEmailPreview && previewEmail && (
        <EmailHTMLPreview
          recipients={previewEmail.recipients}
          cc={previewEmail.cc}
          subject={previewEmail.subject}
          message={previewEmail.message}
          templateType={previewEmail.templateType}
          templateData={previewEmail.templateData}
          supabaseUrl={supabaseUrl}
          supabaseAnonKey={supabaseAnonKey}
          onConfirm={handleConfirmSend}
          onCancel={handleCancelPreview}
          loading={loading}
        />
      )}

      <EmailPanel
        isOpen={showEmailPanel}
        onClose={() => setShowEmailPanel(false)}
        supabaseUrl={supabaseUrl}
        supabaseAnonKey={supabaseAnonKey}
      />

      {/* Bulk Email Completion Notification */}
      {showBulkNotification && bulkEmailStatus && (
        <div className="fixed top-4 right-4 z-50 animate-slide-in">
          <div className="bg-gradient-to-r from-green-600 to-emerald-600 text-white rounded-xl shadow-2xl p-6 max-w-sm border-2 border-green-400">
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-lg">Bulk Emails Complete!</h3>
                  <p className="text-sm text-green-100">Your campaign finished</p>
                </div>
              </div>
              <button
                onClick={() => setShowBulkNotification(false)}
                className="p-1 hover:bg-white/20 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-white/10 rounded-lg p-4 space-y-2">
              <div className="flex justify-between items-center">
                <span className="text-sm">Total:</span>
                <span className="font-bold text-lg">{bulkEmailStatus.total}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm">Sent:</span>
                <span className="font-bold text-lg text-green-200">{bulkEmailStatus.sent}</span>
              </div>
              {bulkEmailStatus.failed > 0 && (
                <div className="flex justify-between items-center">
                  <span className="text-sm">Failed:</span>
                  <span className="font-bold text-lg text-red-200">{bulkEmailStatus.failed}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col h-full bg-gradient-to-br from-gray-950 to-gray-900">
        <div className="flex-1 overflow-y-auto px-4 py-6 space-y-4">
          <div className="max-w-4xl mx-auto space-y-4">
            {messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] sm:max-w-2xl rounded-xl px-4 py-3 shadow-lg ${
                    msg.role === 'user'
                      ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-blue-500/30'
                      : 'bg-gray-800/70 backdrop-blur-xl text-gray-100 border border-gray-700/50'
                  }`}
                >
                  {msg.role === 'assistant' && (
                    <div className="flex items-center gap-2 mb-2">
                      <Sparkles className="w-4 h-4 text-cyan-400" />
                      <span className="text-xs font-semibold text-cyan-400">Assistant</span>
                    </div>
                  )}
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{msg.content}</p>
                  {msg.action?.type === 'excel_parsed' && (
                    <div className="mt-3 p-3 bg-gray-900/50 rounded-lg border border-gray-700/50">
                      <div className="flex items-center gap-2">
                        <FileSpreadsheet className="w-4 h-4 text-cyan-400" />
                        <span className="text-xs font-semibold text-gray-200">
                          {msg.action.recipients.length} recipients loaded
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="bg-gray-800/70 border border-gray-700/50 rounded-xl px-5 py-3.5 shadow-lg">
                  <Loader2 className="w-5 h-5 animate-spin text-cyan-400" />
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </div>

        <div className="bg-gray-900/80 backdrop-blur-xl border-t border-gray-800/50 px-4 py-4">
          <div className="max-w-4xl mx-auto flex gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileUpload}
              className="hidden"
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
              className="p-3 rounded-lg border border-gray-700 hover:border-cyan-500 hover:bg-cyan-500/10 transition-all disabled:opacity-50 flex-shrink-0"
              title="Upload Excel file"
            >
              <Upload className="w-5 h-5 text-gray-400" />
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleSendMessage()}
              disabled={loading}
              placeholder="Type your message..."
              className="flex-1 px-4 py-3 rounded-lg border border-gray-700 bg-gray-800/50 text-gray-100 placeholder-gray-500 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 transition-all outline-none disabled:bg-gray-900/50"
            />
            <button
              onClick={() => handleSendMessage()}
              disabled={loading || !input.trim()}
              className="p-3 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 disabled:from-gray-700 disabled:to-gray-700 text-white rounded-lg transition-all shadow-lg shadow-blue-500/30 disabled:opacity-50 flex-shrink-0 hover:scale-105 disabled:hover:scale-100"
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
