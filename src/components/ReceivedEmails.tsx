import { useState, useEffect } from 'react';
import { Mail, RefreshCw, Trash2, CheckCircle, Clock, Reply, Settings } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import AutoReplyHistory from './AutoReplyHistory';

interface ReceivedEmail {
  id: string;
  from_email: string;
  from_name: string | null;
  subject: string;
  body: string;
  received_at: string;
  status: 'pending' | 'responded' | 'ignored';
  metadata: any;
}

interface ReceivedEmailsProps {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export default function ReceivedEmails({ supabaseUrl, supabaseAnonKey }: ReceivedEmailsProps) {
  const [emails, setEmails] = useState<ReceivedEmail[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEmail, setSelectedEmail] = useState<ReceivedEmail | null>(null);
  const [autoReplyEnabled, setAutoReplyEnabled] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const supabase = createClient(supabaseUrl, supabaseAnonKey);

  const fetchEmails = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('received_emails')
        .select('*')
        .order('received_at', { ascending: false });

      if (error) throw error;
      setEmails(data || []);
    } catch (error) {
      console.error('Error fetching emails:', error);
    } finally {
      setLoading(false);
    }
  };

  const deleteEmail = async (id: string) => {
    try {
      const { error } = await supabase
        .from('received_emails')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setEmails(emails.filter(e => e.id !== id));
      if (selectedEmail?.id === id) {
        setSelectedEmail(null);
      }
    } catch (error) {
      console.error('Error deleting email:', error);
    }
  };

  const updateStatus = async (id: string, status: 'responded' | 'ignored') => {
    try {
      const { error } = await supabase
        .from('received_emails')
        .update({ status })
        .eq('id', id);

      if (error) throw error;
      setEmails(emails.map(e => e.id === id ? { ...e, status } : e));
    } catch (error) {
      console.error('Error updating status:', error);
    }
  };

  useEffect(() => {
    fetchEmails();
    loadAutoReplySettings();

    // Set up real-time subscription for new emails
    const channel = supabase
      .channel('received_emails_changes')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'received_emails'
        },
        (payload) => {
          console.log('New email received:', payload);
          setEmails(prev => [payload.new as ReceivedEmail, ...prev]);
        }
      )
      .subscribe();

    // Auto-refresh every 30 seconds as backup
    const interval = setInterval(() => {
      fetchEmails();
    }, 30000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, []);

  const loadAutoReplySettings = async () => {
    try {
      const { data } = await supabase
        .from('auto_reply_settings')
        .select('enabled')
        .limit(1)
        .maybeSingle();

      if (data) {
        setAutoReplyEnabled(data.enabled);
      }
    } catch (error) {
      console.error('Error loading auto-reply settings:', error);
    }
  };

  const toggleAutoReply = async () => {
    try {
      const newValue = !autoReplyEnabled;

      const { data: existing } = await supabase
        .from('auto_reply_settings')
        .select('id')
        .limit(1)
        .maybeSingle();

      if (existing) {
        await supabase
          .from('auto_reply_settings')
          .update({ enabled: newValue, updated_at: new Date().toISOString() })
          .eq('id', existing.id);
      } else {
        await supabase
          .from('auto_reply_settings')
          .insert({ enabled: newValue });
      }

      setAutoReplyEnabled(newValue);
    } catch (error) {
      console.error('Error toggling auto-reply:', error);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
    return date.toLocaleDateString();
  };

  if (showHistory) {
    return (
      <div className="h-full">
        <AutoReplyHistory
          supabaseUrl={supabaseUrl}
          supabaseAnonKey={supabaseAnonKey}
          onBack={() => setShowHistory(false)}
        />
      </div>
    );
  }

  return (
    <div className="flex h-full bg-gradient-to-br from-gray-950 to-gray-900">
      {/* Email List */}
      <div className="w-full md:w-1/3 border-r border-gray-800/50 bg-gray-900/50 backdrop-blur-xl flex flex-col">
        <div className="p-4 border-b border-gray-800/50">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">Inbox</h2>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowHistory(!showHistory)}
                className={`p-2 rounded-lg transition-colors ${
                  showHistory ? 'bg-blue-100 text-blue-600' : 'hover:bg-gray-100 text-gray-600'
                }`}
                title="Auto-reply history"
              >
                <Reply className="w-5 h-5" />
              </button>
              <button
                onClick={fetchEmails}
                disabled={loading}
                className="p-2 hover:bg-gray-800/70 rounded-lg transition-colors"
              >
                <RefreshCw className={`w-5 h-5 text-gray-400 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 bg-gray-800/50 rounded-lg border border-gray-700/50">
            <div className="flex items-center gap-2">
              <Reply className="w-4 h-4 text-cyan-400" />
              <span className="text-sm font-medium text-gray-200">Auto-Reply</span>
            </div>
            <button
              onClick={toggleAutoReply}
              className={`relative inline-flex h-6 w-11 items-center rounded-full transition-all duration-300 shadow-lg ${
                autoReplyEnabled ? 'bg-gradient-to-r from-green-500 to-emerald-500 shadow-green-500/50' : 'bg-gray-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  autoReplyEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading && emails.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-2 text-cyan-400" />
              <p className="text-gray-400">Loading emails...</p>
            </div>
          ) : emails.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              <Mail className="w-12 h-12 mx-auto mb-3 text-gray-600" />
              <p className="font-medium text-gray-400">No emails yet</p>
              <p className="text-sm mt-1 text-gray-500">Received emails will appear here</p>
            </div>
          ) : (
            emails.map((email) => (
              <div
                key={email.id}
                onClick={() => setSelectedEmail(email)}
                className={`p-4 border-b border-gray-800/50 cursor-pointer hover:bg-gray-800/70 transition-all duration-200 ${
                  selectedEmail?.id === email.id ? 'bg-gradient-to-r from-blue-900/50 to-cyan-900/50 border-l-4 border-l-cyan-500 shadow-lg shadow-cyan-500/10' : ''
                }`}
              >
                <div className="flex items-start justify-between mb-1">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-100 truncate">
                      {email.from_name || email.from_email}
                    </p>
                    <p className="text-xs text-gray-400 truncate">{email.from_email}</p>
                  </div>
                  <span className="text-xs text-gray-500 ml-2 flex-shrink-0">
                    {formatDate(email.received_at)}
                  </span>
                </div>
                <p className="text-sm font-medium text-gray-300 truncate mb-1">
                  {email.subject}
                </p>
                <div className="flex items-center gap-2">
                  {email.status === 'pending' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">
                      <Clock className="w-3 h-3" />
                      Pending
                    </span>
                  )}
                  {email.status === 'responded' && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-green-500/20 text-green-400 border border-green-500/30">
                      <CheckCircle className="w-3 h-3" />
                      Responded
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Email Detail */}
      <div className="hidden md:flex flex-1 flex-col bg-gray-900/30 backdrop-blur-xl">
        {selectedEmail ? (
          <>
            <div className="p-6 border-b border-gray-800/50">
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h3 className="text-xl font-semibold text-gray-100 mb-2">
                    {selectedEmail.subject}
                  </h3>
                  <div className="flex items-center gap-2 text-sm text-gray-400">
                    <Mail className="w-4 h-4 text-cyan-400" />
                    <span className="font-medium text-gray-300">{selectedEmail.from_name || selectedEmail.from_email}</span>
                    <span className="text-gray-600">•</span>
                    <span>{selectedEmail.from_email}</span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {new Date(selectedEmail.received_at).toLocaleString()}
                  </p>
                </div>
                <button
                  onClick={() => deleteEmail(selectedEmail.id)}
                  className="p-2 hover:bg-red-900/30 rounded-lg transition-colors text-red-400 hover:text-red-300"
                  title="Delete email"
                >
                  <Trash2 className="w-5 h-5" />
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => updateStatus(selectedEmail.id, 'responded')}
                  disabled={selectedEmail.status === 'responded'}
                  className="px-4 py-2 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-500 hover:to-emerald-500 disabled:from-gray-700 disabled:to-gray-700 text-white text-sm rounded-lg transition-all duration-300 shadow-lg disabled:shadow-none shadow-green-500/30"
                >
                  Mark as Responded
                </button>
                <button
                  onClick={() => updateStatus(selectedEmail.id, 'ignored')}
                  disabled={selectedEmail.status === 'ignored'}
                  className="px-4 py-2 bg-gradient-to-r from-gray-700 to-gray-800 hover:from-gray-600 hover:to-gray-700 disabled:from-gray-800 disabled:to-gray-800 text-white text-sm rounded-lg transition-all duration-300"
                >
                  Mark as Ignored
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="prose max-w-none">
                {selectedEmail.body.includes('<html') || selectedEmail.body.includes('<div') ? (
                  <div dangerouslySetInnerHTML={{ __html: selectedEmail.body }} />
                ) : (
                  <p className="whitespace-pre-wrap text-gray-300 leading-relaxed">{selectedEmail.body}</p>
                )}
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-gray-500">
            <div className="text-center">
              <Mail className="w-16 h-16 mx-auto mb-3 text-gray-700" />
              <p className="text-lg font-medium text-gray-400">Select an email to read</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
