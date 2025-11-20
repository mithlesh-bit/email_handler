import { useState, useEffect } from 'react';
import { Calendar, Clock, XCircle, CheckCircle2, Mail, ArrowLeft, Play, Loader2 } from 'lucide-react';

interface ScheduledEmailsProps {
  supabaseUrl: string;
  supabaseAnonKey: string;
  onBack: () => void;
}

interface ScheduledEmail {
  id: string;
  recipients: Array<{ email: string; name?: string }>;
  cc?: Array<{ email: string; name?: string }>;
  subject: string;
  message: string;
  scheduled_for: string;
  status: string;
  created_at: string;
  sent_at?: string;
  error_message?: string;
}

export default function ScheduledEmails({ supabaseUrl, supabaseAnonKey, onBack }: ScheduledEmailsProps) {
  const [emails, setEmails] = useState<ScheduledEmail[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'scheduled' | 'sent' | 'failed'>('all');
  const [selectedEmail, setSelectedEmail] = useState<ScheduledEmail | null>(null);
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    loadScheduledEmails();

    let cleanup: (() => void) | undefined;

    const setupRealtime = async () => {
      const { createClient } = await import('@supabase/supabase-js');
      const supabase = createClient(supabaseUrl, supabaseAnonKey);

      const channel = supabase
        .channel('scheduled_emails_changes')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'scheduled_emails'
          },
          (payload) => {
            console.log('Real-time update received:', payload);
            loadScheduledEmails();
          }
        )
        .subscribe((status) => {
          console.log('Real-time subscription status:', status);
        });

      cleanup = () => {
        supabase.removeChannel(channel);
      };
    };

    setupRealtime();

    return () => {
      if (cleanup) cleanup();
    };
  }, [supabaseUrl, supabaseAnonKey]);

  const loadScheduledEmails = async () => {
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const supabase = createClient(supabaseUrl, supabaseAnonKey);

      const { data, error } = await supabase
        .from('scheduled_emails')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setEmails(data || []);
    } catch (error) {
      console.error('Error loading scheduled emails:', error);
    } finally {
      setLoading(false);
    }
  };

  const cancelEmail = async (emailId: string) => {
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const supabase = createClient(supabaseUrl, supabaseAnonKey);

      const { error } = await supabase
        .from('scheduled_emails')
        .update({ status: 'cancelled' })
        .eq('id', emailId);

      if (error) throw error;

      loadScheduledEmails();
      setSelectedEmail(null);
    } catch (error) {
      console.error('Error cancelling email:', error);
      alert('Failed to cancel email');
    }
  };

  const processScheduledEmails = async () => {
    setProcessing(true);
    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/email-scheduler-worker`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({})
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to process scheduled emails');
      }

      if (data.sent > 0 || data.failed > 0) {
        alert(`Processed ${data.total} emails:\n✓ Sent: ${data.sent}\n✗ Failed: ${data.failed}`);
      } else {
        alert('No emails were due to be sent at this time');
      }

      loadScheduledEmails();
    } catch (error) {
      console.error('Error processing scheduled emails:', error);
      alert('Failed to process scheduled emails: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setProcessing(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = date.getTime() - now.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 0) return date.toLocaleString();
    if (diffMins < 60) return `In ${diffMins}m`;
    if (diffHours < 24) return `In ${diffHours}h`;
    if (diffDays < 7) return `In ${diffDays}d`;
    return date.toLocaleDateString();
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'scheduled':
        return <Clock className="w-5 h-5 text-blue-400" />;
      case 'sent':
        return <CheckCircle2 className="w-5 h-5 text-green-400" />;
      case 'failed':
        return <XCircle className="w-5 h-5 text-red-400" />;
      case 'cancelled':
        return <XCircle className="w-5 h-5 text-gray-400" />;
      default:
        return <Mail className="w-5 h-5 text-gray-400" />;
    }
  };

  const filteredEmails = emails.filter(email => {
    if (filter === 'all') return true;
    return email.status === filter;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 bg-gradient-to-br from-gray-950 to-gray-900">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (selectedEmail) {
    return (
      <div className="bg-gradient-to-br from-gray-950 to-gray-900 rounded-xl border border-gray-800 overflow-hidden">
        <div className="p-6 border-b border-gray-800">
          <div className="flex items-center justify-between mb-4">
            <button
              onClick={() => setSelectedEmail(null)}
              className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
              Back to List
            </button>
            {getStatusIcon(selectedEmail.status)}
          </div>
          <h3 className="text-xl font-semibold text-white mb-2">{selectedEmail.subject}</h3>
          <div className="flex items-center gap-4 text-sm text-gray-400">
            <span className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              {new Date(selectedEmail.scheduled_for).toLocaleString()}
            </span>
            <span className="px-2 py-1 rounded-full text-xs bg-gray-800 capitalize">
              {selectedEmail.status}
            </span>
          </div>
        </div>

        <div className="p-6 space-y-4">
          <div>
            <label className="text-sm text-gray-400 mb-1 block">Recipients ({selectedEmail.recipients.length})</label>
            <div className="text-white space-y-1">
              {selectedEmail.recipients.map((r, idx) => (
                <div key={idx} className="text-sm">
                  {r.name ? `${r.name} <${r.email}>` : r.email}
                </div>
              ))}
            </div>
          </div>

          {selectedEmail.cc && selectedEmail.cc.length > 0 && (
            <div>
              <label className="text-sm text-gray-400 mb-1 block">CC</label>
              <div className="text-white text-sm">
                {selectedEmail.cc.map(c => c.email).join(', ')}
              </div>
            </div>
          )}

          <div>
            <label className="text-sm text-gray-400 mb-1 block">Message</label>
            <div className="text-white whitespace-pre-wrap bg-gray-800/50 rounded-lg p-4">
              {selectedEmail.message}
            </div>
          </div>

          {selectedEmail.error_message && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4">
              <p className="text-red-400 text-sm">{selectedEmail.error_message}</p>
            </div>
          )}

          {selectedEmail.status === 'scheduled' && (
            <button
              onClick={() => {
                if (confirm('Are you sure you want to cancel this scheduled email?')) {
                  cancelEmail(selectedEmail.id);
                }
              }}
              className="w-full px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors flex items-center justify-center gap-2"
            >
              <XCircle className="w-4 h-4" />
              Cancel Scheduled Email
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-gray-950 to-gray-900 rounded-xl border border-gray-800 overflow-hidden">
      <div className="p-6 border-b border-gray-800">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="text-gray-400 hover:text-white transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h2 className="text-2xl font-bold text-white">Scheduled Emails</h2>
              <p className="text-gray-400 text-sm mt-1">{emails.length} total scheduled</p>
            </div>
          </div>
          <button
            onClick={processScheduledEmails}
            disabled={processing}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 text-white rounded-lg font-medium transition-colors"
          >
            {processing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Process Now
              </>
            )}
          </button>
        </div>

        <div className="flex gap-2">
          {(['all', 'scheduled', 'sent', 'failed'] as const).map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors capitalize ${
                filter === f
                  ? 'bg-blue-500 text-white'
                  : 'bg-gray-800 text-gray-400 hover:bg-gray-700'
              }`}
            >
              {f} ({emails.filter(e => f === 'all' || e.status === f).length})
            </button>
          ))}
        </div>
      </div>

      <div className="p-6 max-h-[600px] overflow-y-auto">
        {filteredEmails.length === 0 ? (
          <div className="text-center py-12">
            <Calendar className="w-16 h-16 text-gray-700 mx-auto mb-4" />
            <p className="text-gray-400">No {filter !== 'all' ? filter : ''} scheduled emails</p>
          </div>
        ) : (
          <div className="space-y-3 pr-2">
            {filteredEmails.map((email) => (
              <div
                key={email.id}
                onClick={() => setSelectedEmail(email)}
                className="bg-gray-800/50 hover:bg-gray-800 rounded-lg p-4 cursor-pointer transition-all border border-gray-700/50 hover:border-gray-600"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      {getStatusIcon(email.status)}
                      <h3 className="text-white font-medium truncate">{email.subject}</h3>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-gray-400">
                      <span>{email.recipients.length} recipient{email.recipients.length > 1 ? 's' : ''}</span>
                      <span className="flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        {formatDate(email.scheduled_for)}
                      </span>
                    </div>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs capitalize ${
                    email.status === 'scheduled' ? 'bg-blue-500/20 text-blue-400' :
                    email.status === 'sent' ? 'bg-green-500/20 text-green-400' :
                    email.status === 'failed' ? 'bg-red-500/20 text-red-400' :
                    'bg-gray-700 text-gray-400'
                  }`}>
                    {email.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
