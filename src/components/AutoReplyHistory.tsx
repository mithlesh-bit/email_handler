import { useState, useEffect } from 'react';
import { Reply, CheckCircle2, XCircle, Clock, Search, ArrowLeft } from 'lucide-react';

interface AutoReplyHistoryProps {
  supabaseUrl: string;
  supabaseAnonKey: string;
  onBack: () => void;
}

interface AutoReply {
  id: string;
  sender_email: string;
  subject: string;
  reply_content: string;
  sent_at: string;
  success: boolean;
  error_message?: string;
}

export default function AutoReplyHistory({ supabaseUrl, supabaseAnonKey, onBack }: AutoReplyHistoryProps) {
  const [replies, setReplies] = useState<AutoReply[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedReply, setSelectedReply] = useState<AutoReply | null>(null);

  useEffect(() => {
    loadHistory();

    // Set up real-time subscription for new auto-replies
    const setupRealtime = async () => {
      const { createClient } = await import('@supabase/supabase-js');
      const supabase = createClient(supabaseUrl, supabaseAnonKey);

      const channel = supabase
        .channel('auto_reply_history_changes')
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'auto_reply_history'
          },
          (payload) => {
            console.log('New auto-reply:', payload);
            setReplies(prev => [payload.new as AutoReply, ...prev]);
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    };

    setupRealtime();
  }, []);

  const loadHistory = async () => {
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const supabase = createClient(supabaseUrl, supabaseAnonKey);

      const { data, error } = await supabase
        .from('auto_reply_history')
        .select('*')
        .order('sent_at', { ascending: false })
        .limit(100);

      if (error) throw error;
      setReplies(data || []);
    } catch (error) {
      console.error('Error loading auto-reply history:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredReplies = replies.filter(reply =>
    reply.sender_email.toLowerCase().includes(searchTerm.toLowerCase()) ||
    reply.subject.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 bg-gradient-to-br from-gray-950 to-gray-900">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cyan-400"></div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-gradient-to-br from-gray-950 to-gray-900">
      <div className="p-4 border-b border-gray-800/50">
        <div className="flex items-center gap-3 mb-4">
          <button
            onClick={onBack}
            className="p-2 hover:bg-gray-800/70 rounded-lg transition-colors"
            title="Back to Inbox"
          >
            <ArrowLeft className="w-5 h-5 text-gray-400" />
          </button>
          <Reply className="w-6 h-6 text-cyan-400" />
          <h2 className="text-xl font-semibold bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">Auto-Reply History</h2>
          <span className="ml-auto text-sm text-gray-400">{replies.length} replies</span>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by email or subject..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-700 bg-gray-800/50 text-gray-100 placeholder-gray-500 rounded-lg focus:ring-2 focus:ring-cyan-500 focus:border-transparent"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {filteredReplies.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-gray-500">
            <Reply className="w-16 h-16 mb-4 text-gray-700" />
            <p className="text-lg font-medium text-gray-400">No auto-replies yet</p>
            <p className="text-sm text-gray-500">Auto-replies will appear here when sent</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-800/50">
            {filteredReplies.map((reply) => (
              <div
                key={reply.id}
                onClick={() => setSelectedReply(reply)}
                className="p-4 hover:bg-gray-800/70 cursor-pointer transition-all duration-200"
              >
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      {reply.success ? (
                        <CheckCircle2 className="w-4 h-4 text-green-600 flex-shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                      )}
                      <span className="font-medium text-gray-100 truncate">
                        {reply.sender_email}
                      </span>
                    </div>
                    <p className="text-sm text-gray-300 truncate font-medium">
                      {reply.subject}
                    </p>
                    <p className="text-sm text-gray-400 line-clamp-2 mt-1">
                      {reply.reply_content}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 ml-4 flex-shrink-0">
                    <Clock className="w-3 h-3 text-gray-400" />
                    <span className="text-xs text-gray-500">
                      {formatDate(reply.sent_at)}
                    </span>
                  </div>
                </div>
                {!reply.success && reply.error_message && (
                  <p className="text-xs text-red-400 mt-1">Error: {reply.error_message}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedReply && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50"
          onClick={() => setSelectedReply(null)}
        >
          <div
            className="bg-gray-900 border border-gray-700/50 rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b border-gray-800/50">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    {selectedReply.success ? (
                      <CheckCircle2 className="w-5 h-5 text-green-600" />
                    ) : (
                      <XCircle className="w-5 h-5 text-red-600" />
                    )}
                    <h3 className="text-lg font-semibold text-gray-100">Auto-Reply Details</h3>
                  </div>
                  <p className="text-sm text-gray-400">
                    Sent {new Date(selectedReply.sent_at).toLocaleString()}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedReply(null)}
                  className="text-gray-500 hover:text-gray-300"
                >
                  <XCircle className="w-6 h-6" />
                </button>
              </div>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(80vh-180px)]">
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-cyan-400">To:</label>
                  <p className="text-gray-100">{selectedReply.sender_email}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-cyan-400">Subject:</label>
                  <p className="text-gray-100">{selectedReply.subject}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-cyan-400">Reply Content:</label>
                  <div className="mt-2 p-4 bg-gray-800/50 rounded-lg border border-gray-700/50">
                    <p className="text-gray-200 whitespace-pre-wrap leading-relaxed">{selectedReply.reply_content}</p>
                  </div>
                </div>
                {!selectedReply.success && selectedReply.error_message && (
                  <div className="p-4 bg-red-900/20 border border-red-500/30 rounded-lg">
                    <p className="text-sm font-medium text-red-400">Error:</p>
                    <p className="text-sm text-red-300 mt-1">{selectedReply.error_message}</p>
                  </div>
                )}
              </div>
            </div>

            <div className="p-6 border-t border-gray-800/50 flex justify-end">
              <button
                onClick={() => setSelectedReply(null)}
                className="px-4 py-2 bg-gradient-to-r from-gray-800 to-gray-700 text-gray-200 rounded-lg hover:from-gray-700 hover:to-gray-600 transition-all duration-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
