import { useState, useEffect } from 'react';
import { X, Mail, Clock, Search, Send, FileText, ChevronRight } from 'lucide-react';

interface EmailHistoryItem {
  id: string;
  session_id: string;
  recipients: Array<{ email: string; name?: string }>;
  cc: Array<{ email: string; name?: string }>;
  subject: string;
  message: string;
  html_content: string;
  template_type: string;
  template_data: any;
  status: string;
  sent_at: string;
  created_at: string;
}

interface EmailSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  supabaseUrl: string;
  supabaseAnonKey: string;
  onEmailSelect: (email: EmailHistoryItem) => void;
}

export default function EmailSidebar({
  isOpen,
  onClose,
  supabaseUrl,
  supabaseAnonKey,
  onEmailSelect
}: EmailSidebarProps) {
  const [emails, setEmails] = useState<EmailHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (isOpen) {
      fetchEmailHistory();
    }
  }, [isOpen]);

  const fetchEmailHistory = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${supabaseUrl}/rest/v1/email_history?select=*&order=created_at.desc&limit=50`, {
        headers: {
          'apikey': supabaseAnonKey,
          'Authorization': `Bearer ${supabaseAnonKey}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setEmails(data);
      }
    } catch (error) {
      console.error('Failed to fetch email history:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredEmails = emails.filter(email =>
    email.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
    email.recipients.some(r => r.email.toLowerCase().includes(searchQuery.toLowerCase()))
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

  if (!isOpen) return null;

  return (
    <>
      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40" onClick={onClose} />

      <div className="fixed right-0 top-0 h-full w-full sm:w-96 bg-gray-900 border-l border-gray-700 shadow-2xl z-50 flex flex-col">
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Mail className="w-5 h-5 text-white" />
            <h2 className="text-lg font-bold text-white">Email History</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        <div className="p-3 sm:p-4 border-b border-gray-700">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search emails..."
              className="w-full pl-10 pr-4 py-2 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none text-sm"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center h-32">
              <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            </div>
          ) : filteredEmails.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-32 text-gray-400">
              <FileText className="w-12 h-12 mb-2 opacity-50" />
              <p className="text-sm">No emails found</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-700">
              {filteredEmails.map((email) => (
                <button
                  key={email.id}
                  onClick={() => {
                    onEmailSelect(email);
                    onClose();
                  }}
                  className="w-full px-3 sm:px-4 py-3 hover:bg-gray-800/50 transition-colors text-left group"
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      {email.status === 'sent' ? (
                        <Send className="w-4 h-4 text-green-400 flex-shrink-0" />
                      ) : email.status === 'failed' ? (
                        <X className="w-4 h-4 text-red-400 flex-shrink-0" />
                      ) : (
                        <Clock className="w-4 h-4 text-yellow-400 flex-shrink-0" />
                      )}
                      <span className={`text-xs font-medium ${
                        email.status === 'sent' ? 'text-green-400' :
                        email.status === 'failed' ? 'text-red-400' :
                        'text-yellow-400'
                      }`}>
                        {email.status.toUpperCase()}
                      </span>
                    </div>
                    <span className="text-xs text-gray-500 flex-shrink-0">
                      {formatDate(email.sent_at || email.created_at)}
                    </span>
                  </div>

                  <div className="mb-1">
                    <h3 className="text-sm font-semibold text-gray-200 truncate group-hover:text-blue-400 transition-colors">
                      {email.subject}
                    </h3>
                  </div>

                  <div className="flex items-center gap-1 text-xs text-gray-400 mb-2">
                    <span className="truncate">
                      To: {email.recipients[0]?.email}
                      {email.recipients.length > 1 && ` +${email.recipients.length - 1}`}
                    </span>
                  </div>

                  <div className="text-xs text-gray-500 line-clamp-2">
                    {email.message}
                  </div>

                  <div className="flex items-center justify-end mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <ChevronRight className="w-4 h-4 text-blue-400" />
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="p-3 sm:p-4 border-t border-gray-700 bg-gray-800/50">
          <div className="text-xs text-gray-400 text-center">
            {filteredEmails.length} {filteredEmails.length === 1 ? 'email' : 'emails'} found
          </div>
        </div>
      </div>
    </>
  );
}
