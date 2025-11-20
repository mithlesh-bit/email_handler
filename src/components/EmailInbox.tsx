import { useState, useEffect, useRef } from 'react';
import { Mail, Inbox, Send, Loader2, Sparkles, Eye, CheckCircle, Bell, RefreshCw } from 'lucide-react';

interface ReceivedEmail {
  id: string;
  from_email: string;
  from_name?: string;
  subject: string;
  body: string;
  received_at: string;
  status: 'pending' | 'responded' | 'ignored';
  metadata?: {
    to?: string;
    domain?: string;
    forwarded_to?: string;
    forwarded_status?: string;
  };
}

interface EmailResponse {
  id: string;
  received_email_id: string;
  response_subject: string;
  response_body: string;
  context_used: any;
  sent_at: string;
  received_emails?: ReceivedEmail;
}

interface EmailInboxProps {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export default function EmailInbox({ supabaseUrl, supabaseAnonKey }: EmailInboxProps) {
  const [view, setView] = useState<'inbox' | 'responded'>('inbox');
  const [emails, setEmails] = useState<ReceivedEmail[]>([]);
  const [responses, setResponses] = useState<EmailResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedEmail, setSelectedEmail] = useState<ReceivedEmail | null>(null);
  const [generatedResponse, setGeneratedResponse] = useState<any>(null);
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);
  const [showManualInput, setShowManualInput] = useState(false);
  const [newEmailCount, setNewEmailCount] = useState(0);
  const [showNotification, setShowNotification] = useState(false);
  const previousEmailCountRef = useRef(0);
  const [manualEmail, setManualEmail] = useState({
    from_email: '',
    from_name: '',
    subject: '',
    body: ''
  });

  useEffect(() => {
    if (view === 'inbox') {
      fetchReceivedEmails();
    } else {
      fetchResponses();
    }
  }, [view]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (view === 'inbox') {
        fetchReceivedEmails(true);
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [view]);

  const fetchReceivedEmails = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/intelligent-email-responder`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'list_received' }),
      });
      const data = await response.json();
      if (data.success) {
        const newEmails = data.emails || [];
        const pendingCount = newEmails.filter((e: ReceivedEmail) => e.status === 'pending').length;

        if (silent && pendingCount > previousEmailCountRef.current) {
          const diff = pendingCount - previousEmailCountRef.current;
          setNewEmailCount(diff);
          setShowNotification(true);
          setTimeout(() => setShowNotification(false), 5000);
        }

        previousEmailCountRef.current = pendingCount;
        setEmails(newEmails);
      }
    } catch (error) {
      console.error('Failed to fetch emails:', error);
    } finally {
      if (!silent) setLoading(false);
    }
  };

  const fetchResponses = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/intelligent-email-responder`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'list_responded' }),
      });
      const data = await response.json();
      if (data.success) {
        setResponses(data.responses || []);
      }
    } catch (error) {
      console.error('Failed to fetch responses:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateResponse = async (email: ReceivedEmail) => {
    setSelectedEmail(email);
    setGeneratedResponse(null);
    setGenerating(true);

    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/intelligent-email-responder`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'generate_response',
          email_id: email.id
        }),
      });
      const data = await response.json();
      if (data.success) {
        setGeneratedResponse(data);
      }
    } catch (error) {
      console.error('Failed to generate response:', error);
    } finally {
      setGenerating(false);
    }
  };

  const handleSendResponse = async () => {
    if (!selectedEmail || !generatedResponse) return;

    setSending(true);
    try {
      await fetch(`${supabaseUrl}/functions/v1/intelligent-email-responder`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'send_response',
          email_id: selectedEmail.id,
          response_subject: generatedResponse.response.response_subject,
          response_body: generatedResponse.response.response_body,
          context_used: generatedResponse.context_used
        }),
      });

      setSelectedEmail(null);
      setGeneratedResponse(null);
      fetchReceivedEmails();
    } catch (error) {
      console.error('Failed to send response:', error);
    } finally {
      setSending(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/intelligent-email-responder`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'receive',
          ...manualEmail
        }),
      });
      const data = await response.json();
      if (data.success) {
        setManualEmail({ from_email: '', from_name: '', subject: '', body: '' });
        setShowManualInput(false);
        fetchReceivedEmails();
      }
    } catch (error) {
      console.error('Failed to add email:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  return (
    <div className="h-full flex flex-col bg-gray-900">
      {showNotification && (
        <div className="bg-green-600 text-white px-4 py-2 text-sm font-medium flex items-center justify-center gap-2 animate-pulse">
          <Bell className="w-4 h-4" />
          {newEmailCount} new email{newEmailCount > 1 ? 's' : ''} received!
        </div>
      )}

      <div className="bg-gray-800 border-b border-gray-700 p-4">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <h2 className="text-xl font-bold text-white">Email Inbox</h2>
            {emails.filter(e => e.status === 'pending').length > 0 && (
              <span className="px-2 py-1 bg-blue-600 text-white text-xs font-bold rounded-full">
                {emails.filter(e => e.status === 'pending').length}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchReceivedEmails()}
              disabled={loading}
              className="p-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => setShowManualInput(!showManualInput)}
              className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg text-sm font-medium transition-colors"
            >
              {showManualInput ? 'Cancel' : '+ Add Test Email'}
            </button>
          </div>
        </div>

        {showManualInput && (
          <form onSubmit={handleManualSubmit} className="bg-gray-900 rounded-lg p-4 mb-4 space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <input
                type="email"
                placeholder="From Email *"
                required
                value={manualEmail.from_email}
                onChange={(e) => setManualEmail({ ...manualEmail, from_email: e.target.value })}
                className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white text-sm focus:outline-none focus:border-blue-500"
              />
              <input
                type="text"
                placeholder="From Name"
                value={manualEmail.from_name}
                onChange={(e) => setManualEmail({ ...manualEmail, from_name: e.target.value })}
                className="px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white text-sm focus:outline-none focus:border-blue-500"
              />
            </div>
            <input
              type="text"
              placeholder="Subject *"
              required
              value={manualEmail.subject}
              onChange={(e) => setManualEmail({ ...manualEmail, subject: e.target.value })}
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white text-sm focus:outline-none focus:border-blue-500"
            />
            <textarea
              placeholder="Email Body *"
              required
              value={manualEmail.body}
              onChange={(e) => setManualEmail({ ...manualEmail, body: e.target.value })}
              rows={4}
              className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded text-white text-sm focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 text-white rounded-lg text-sm font-medium transition-colors"
            >
              {loading ? 'Adding...' : 'Add Email to Inbox'}
            </button>
          </form>
        )}

        <div className="flex items-center gap-2">
          <button
            onClick={() => setView('inbox')}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
              view === 'inbox'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            <Inbox className="w-4 h-4 inline mr-2" />
            Received ({emails.filter(e => e.status === 'pending').length})
          </button>
          <button
            onClick={() => setView('responded')}
            className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
              view === 'responded'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
            }`}
          >
            <CheckCircle className="w-4 h-4 inline mr-2" />
            Responded ({responses.length})
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
          </div>
        ) : view === 'inbox' ? (
          <div className="space-y-3">
            {emails.filter(e => e.status === 'pending').map((email) => (
              <div key={email.id} className="bg-gray-800 rounded-lg p-4 border border-gray-700">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <Mail className="w-4 h-4 text-blue-400" />
                      <span className="font-semibold text-white">
                        {email.from_name || email.from_email}
                      </span>
                    </div>
                    {email.from_name && (
                      <p className="text-xs text-gray-500 ml-6">{email.from_email}</p>
                    )}
                  </div>
                  <span className="text-xs text-gray-500">{formatDate(email.received_at)}</span>
                </div>

                <h3 className="font-medium text-white mb-2">{email.subject}</h3>
                <p className="text-gray-300 text-sm mb-3 line-clamp-3">{email.body}</p>

                <div className="flex flex-wrap gap-2 mb-3">
                  {email.metadata?.to && (
                    <span className="text-xs bg-gray-700 text-gray-300 px-2 py-1 rounded">
                      To: {email.metadata.to}
                    </span>
                  )}
                  {email.metadata?.domain && (
                    <span className="text-xs bg-blue-900/30 text-blue-300 px-2 py-1 rounded border border-blue-700">
                      {email.metadata.domain}
                    </span>
                  )}
                  {email.metadata?.forwarded_to && (
                    <span className={`text-xs px-2 py-1 rounded ${
                      email.metadata.forwarded_status === 'success'
                        ? 'bg-green-900/30 text-green-300 border border-green-700'
                        : 'bg-red-900/30 text-red-300 border border-red-700'
                    }`}>
                      Forwarded to {email.metadata.forwarded_to}
                    </span>
                  )}
                </div>

                <button
                  onClick={() => handleGenerateResponse(email)}
                  disabled={generating}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-gray-600 disabled:to-gray-700 text-white rounded-lg text-sm font-medium transition-all"
                >
                  {generating && selectedEmail?.id === email.id ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Generating with AI...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Generate Smart Response
                    </>
                  )}
                </button>
              </div>
            ))}
            {emails.filter(e => e.status === 'pending').length === 0 && (
              <div className="text-center py-12 text-gray-500">
                <Inbox className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No pending emails</p>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {responses.map((response) => (
              <div key={response.id} className="bg-gray-800 rounded-lg p-4 border border-green-900/50">
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle className="w-4 h-4 text-green-400" />
                  <span className="text-xs text-green-400 font-medium">Responded</span>
                  <span className="text-xs text-gray-500 ml-auto">{formatDate(response.sent_at)}</span>
                </div>

                {response.received_emails && (
                  <div className="bg-gray-900/50 rounded p-3 mb-3">
                    <p className="text-xs text-gray-500 mb-1">Original from: {response.received_emails.from_email}</p>
                    <p className="text-sm text-gray-400">{response.received_emails.subject}</p>
                  </div>
                )}

                <h3 className="font-medium text-white mb-2">{response.response_subject}</h3>
                <p className="text-gray-300 text-sm whitespace-pre-wrap">{response.response_body}</p>

                {response.context_used && response.context_used.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-gray-700">
                    <p className="text-xs text-gray-500 mb-1">Context used from knowledge base:</p>
                    <div className="text-xs text-blue-400">
                      {response.context_used.length} knowledge entries
                    </div>
                  </div>
                )}
              </div>
            ))}
            {responses.length === 0 && (
              <div className="text-center py-12 text-gray-500">
                <Send className="w-12 h-12 mx-auto mb-3 opacity-50" />
                <p>No responses yet</p>
              </div>
            )}
          </div>
        )}
      </div>

      {selectedEmail && generatedResponse && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-gray-900 rounded-2xl shadow-2xl max-w-3xl w-full border border-gray-700">
            <div className="bg-gradient-to-r from-blue-600 to-purple-600 px-6 py-4 flex items-center justify-between rounded-t-2xl">
              <h3 className="text-lg font-bold text-white">Generated Response</h3>
              <button
                onClick={() => { setSelectedEmail(null); setGeneratedResponse(null); }}
                className="text-white hover:bg-white/20 rounded-lg p-2 transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="p-6 max-h-[70vh] overflow-y-auto">
              <div className="bg-gray-800 rounded-lg p-4 mb-4">
                <p className="text-xs text-gray-500 mb-1">Original Email:</p>
                <p className="text-sm text-gray-400 font-medium">{selectedEmail.subject}</p>
                <p className="text-sm text-gray-300 mt-2">{selectedEmail.body}</p>
              </div>

              <div className="bg-green-900/20 border border-green-700 rounded-lg p-4 mb-4">
                <p className="text-xs text-green-400 font-medium mb-2">AI Generated Response:</p>
                <p className="text-sm text-white font-medium mb-2">{generatedResponse.response.response_subject}</p>
                <p className="text-sm text-gray-300 whitespace-pre-wrap">{generatedResponse.response.response_body}</p>
              </div>

              {generatedResponse.context_used && generatedResponse.context_used.length > 0 && (
                <div className="bg-blue-900/20 border border-blue-700 rounded-lg p-4">
                  <p className="text-xs text-blue-400 font-medium mb-2">
                    Knowledge Used ({generatedResponse.context_used.length} items):
                  </p>
                  {generatedResponse.context_used.slice(0, 2).map((ctx: any, idx: number) => (
                    <div key={idx} className="text-xs text-gray-400 mb-1">
                      • {ctx.content.substring(0, 100)}...
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="border-t border-gray-700 px-6 py-4 flex gap-3">
              <button
                onClick={() => { setSelectedEmail(null); setGeneratedResponse(null); }}
                className="flex-1 px-6 py-3 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSendResponse}
                disabled={sending}
                className="flex-1 px-6 py-3 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 disabled:from-gray-600 disabled:to-gray-700 text-white rounded-lg font-medium transition-all flex items-center justify-center gap-2"
              >
                {sending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Send Response
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
