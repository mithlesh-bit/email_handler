import { useState, useEffect } from 'react';
import {
  X, Mail, Send, Loader2, Clock, Search, Sparkles,
  ChevronRight, FileText, PenSquare, ArrowLeft, Eye,
  Trash2, CheckCircle2, AlertCircle, RefreshCw, Wand2,
  Inbox, Upload, Calendar
} from 'lucide-react';
import EmailHTMLPreview from './EmailHTMLPreview';
import ReceivedEmails from './ReceivedEmails';
import BulkEmailUpload from './BulkEmailUpload';
import ScheduledEmails from './ScheduledEmails';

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

interface EmailPanelProps {
  isOpen: boolean;
  onClose: () => void;
  supabaseUrl: string;
  supabaseAnonKey: string;
}

type View = 'history' | 'compose' | 'inbox' | 'scheduled';

export default function EmailPanel({
  isOpen,
  onClose,
  supabaseUrl,
  supabaseAnonKey
}: EmailPanelProps) {
  const [view, setView] = useState<View>('history');
  const [emails, setEmails] = useState<EmailHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEmail, setSelectedEmail] = useState<EmailHistoryItem | null>(null);

  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  // Template removed - sending plain text emails only
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showPreview, setShowPreview] = useState(false);

  const [aiPrompt, setAiPrompt] = useState('');
  const [generatingAI, setGeneratingAI] = useState(false);
  const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [scheduleDate, setScheduleDate] = useState('');
  const [scheduleTime, setScheduleTime] = useState('');
  const [isScheduled, setIsScheduled] = useState(false);

  useEffect(() => {
    if (isOpen) {
      fetchEmailHistory();
    }
  }, [isOpen]);

  useEffect(() => {
    if (selectedEmail) {
      setTo(selectedEmail.recipients.map(r => r.email).join(', '));
      setCc(selectedEmail.cc?.map(c => c.email).join(', ') || '');
      setSubject(selectedEmail.subject);
      setMessage(selectedEmail.message);
      // Template removed
      setView('compose');
    }
  }, [selectedEmail]);

  const fetchEmailHistory = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `${supabaseUrl}/rest/v1/email_history?select=*&order=created_at.desc&limit=100`,
        {
          headers: {
            'apikey': supabaseAnonKey,
            'Authorization': `Bearer ${supabaseAnonKey}`,
          },
        }
      );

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

  const generateWithClaude = async () => {
    if (!aiPrompt.trim()) return;

    setGeneratingAI(true);
    setError('');

    try {
      const recipients = to.split(',').map(e => e.trim()).filter(e => e);

      const response = await fetch(`${supabaseUrl}/functions/v1/claude-email-generator`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          prompt: aiPrompt,
          context: message || '',
          recipients: recipients,
          emailType: 'plain'
        }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        if (data.email && data.email.subject) {
          setSubject(data.email.subject);
        }
        if (data.email && data.email.body) {
          setMessage(data.email.body);
        }
        if (data.email && data.email.suggestions && Array.isArray(data.email.suggestions)) {
          setAiSuggestions(data.email.suggestions);
        }
        setAiPrompt('');
        setSuccess('Email generated successfully!');
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(data.error || 'Failed to generate email. Please try again.');
      }
    } catch (err) {
      console.error('AI generation error:', err);
      setError(err instanceof Error ? err.message : 'Failed to generate email with AI. Please check your input and try again.');
    } finally {
      setGeneratingAI(false);
    }
  };

  const handleSend = async (editedEmail?: { recipients: string[]; cc: string[]; subject: string; message: string }) => {
    setSending(true);
    setError('');
    setSuccess('');

    try {
      const toEmails = editedEmail?.recipients || to.split(',').map(e => e.trim()).filter(e => e);
      const ccEmails = editedEmail?.cc || (cc ? cc.split(',').map(e => e.trim()).filter(e => e) : []);

      if (toEmails.length === 0) {
        setError('Please enter at least one recipient');
        setSending(false);
        return;
      }

      // Check if scheduling
      if (isScheduled && scheduleDate && scheduleTime) {
        const scheduledDateTime = new Date(`${scheduleDate}T${scheduleTime}`);
        const now = new Date();

        if (scheduledDateTime <= now) {
          setError('Scheduled time must be in the future');
          setSending(false);
          return;
        }

        const scheduleResponse = await fetch(`${supabaseUrl}/functions/v1/schedule-email`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${supabaseAnonKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            recipients: toEmails.map(email => ({ email })),
            cc: ccEmails.length > 0 ? ccEmails.map(email => ({ email })) : undefined,
            subject: editedEmail?.subject || subject,
            message: editedEmail?.message || message,
            scheduled_for: scheduledDateTime.toISOString()
          }),
        });

        const scheduleData = await scheduleResponse.json();

        if (!scheduleResponse.ok || !scheduleData.success) {
          throw new Error(scheduleData.message || scheduleData.error || 'Failed to schedule email');
        }

        setSuccess(`Email scheduled successfully for ${scheduledDateTime.toLocaleString()}!`);
        setShowPreview(false);

        setTo('');
        setCc('');
        setSubject('');
        setMessage('');
        setScheduleDate('');
        setScheduleTime('');
        setIsScheduled(false);
        setAiSuggestions([]);

        fetchEmailHistory();

        setTimeout(() => {
          setSuccess('');
          setView('scheduled');
        }, 2000);
      } else {
        // Send immediately
        const response = await fetch(`${supabaseUrl}/functions/v1/send-email`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${supabaseAnonKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            to: toEmails,
            cc: ccEmails.length > 0 ? ccEmails : undefined,
            subject: editedEmail?.subject || subject,
            message: editedEmail?.message || message
          }),
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          const errorDetails = data.errors && data.errors.length > 0
            ? data.errors[0].error
            : data.message || 'Failed to send email';
          throw new Error(errorDetails);
        }

        setSuccess(`Email sent successfully to ${data.sent} recipient(s)!`);
        setShowPreview(false);

        setTo('');
        setCc('');
        setSubject('');
        setMessage('');
        setAiSuggestions([]);

        fetchEmailHistory();

        setTimeout(() => {
          setSuccess('');
          setView('history');
        }, 2000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send email');
      setShowPreview(false);
    } finally {
      setSending(false);
    }
  };

  const handlePreview = () => {
    if (!to.trim()) {
      setError('Please enter at least one recipient');
      return;
    }
    if (!subject.trim()) {
      setError('Please enter a subject');
      return;
    }
    if (!message.trim()) {
      setError('Please enter a message');
      return;
    }
    setError('');
    setShowPreview(true);
  };

  const handleBulkUpload = () => {
    if (!subject.trim()) {
      setError('Please enter a subject before uploading recipients');
      return;
    }
    if (!message.trim()) {
      setError('Please enter a message before uploading recipients');
      return;
    }
    setError('');
    setShowBulkUpload(true);
  };

  const resetForm = () => {
    setTo('');
    setCc('');
    setSubject('');
    setMessage('');
    setAiPrompt('');
    setAiSuggestions([]);
    setError('');
    setSuccess('');
    setScheduleDate('');
    setScheduleTime('');
    setIsScheduled(false);
    setSelectedEmail(null);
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

  if (showBulkUpload) {
    return (
      <BulkEmailUpload
        subject={subject}
        message={message}
        // Template prop removed
        supabaseUrl={supabaseUrl}
        supabaseAnonKey={supabaseAnonKey}
        onSuccess={() => {
          setShowBulkUpload(false);
          setSuccess('Bulk emails sent successfully!');
          setSubject('');
          setMessage('');
          fetchEmailHistory();
          setTimeout(() => {
            setSuccess('');
            setView('history');
          }, 2000);
        }}
        onCancel={() => setShowBulkUpload(false)}
      />
    );
  }

  if (showPreview) {
    const recipients = to.split(',').map(e => ({ email: e.trim() })).filter(e => e.email);
    const ccRecipients = cc ? cc.split(',').map(e => ({ email: e.trim() })).filter(e => e.email) : [];

    return (
      <EmailHTMLPreview
        recipients={recipients}
        cc={ccRecipients}
        subject={subject}
        message={message}
        supabaseUrl={supabaseUrl}
        supabaseAnonKey={supabaseAnonKey}
        onConfirm={handleSend}
        onCancel={() => setShowPreview(false)}
        loading={sending}
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-gradient-to-br from-gray-950 to-gray-900 flex">
      <div className="w-full flex flex-col">
        <div className="bg-gray-900/80 backdrop-blur-xl border-b border-gray-800/50 px-4 sm:px-6 py-4 flex items-center justify-between shadow-2xl">
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-800/70 rounded-lg transition-colors"
            >
              <ArrowLeft className="w-5 h-5 text-gray-400" />
            </button>
            <Mail className="w-6 h-6 text-cyan-400" />
            <h2 className="text-xl font-bold bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">Email Management</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setView('inbox')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg font-medium transition-all text-sm ${
                view === 'inbox'
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg shadow-blue-500/30'
                  : 'bg-gray-800/50 text-gray-300 hover:bg-gray-800'
              }`}
            >
              <Inbox className="w-4 h-4" />
              <span className="hidden sm:inline">Inbox</span>
            </button>
            <button
              onClick={() => {
                resetForm();
                setView('compose');
              }}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg font-medium transition-all text-sm ${
                view === 'compose'
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg shadow-blue-500/30'
                  : 'bg-gray-800/50 text-gray-300 hover:bg-gray-800'
              }`}
            >
              <PenSquare className="w-4 h-4" />
              <span className="hidden sm:inline">Compose</span>
            </button>
            <button
              onClick={() => setView('history')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg font-medium transition-all text-sm ${
                view === 'history'
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg shadow-blue-500/30'
                  : 'bg-gray-800/50 text-gray-300 hover:bg-gray-800'
              }`}
            >
              <Clock className="w-4 h-4" />
              <span className="hidden sm:inline">History</span>
            </button>
            <button
              onClick={() => setView('scheduled')}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg font-medium transition-all text-sm ${
                view === 'scheduled'
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg shadow-blue-500/30'
                  : 'bg-gray-800/50 text-gray-300 hover:bg-gray-800'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span className="hidden sm:inline">Scheduled</span>
            </button>
          </div>
        </div>

        {view === 'history' ? (
          <div className="flex-1 flex flex-col overflow-hidden">
            <div className="p-4 border-b border-gray-700 bg-gray-800/50">
              <div className="max-w-4xl mx-auto">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search emails by subject or recipient..."
                    className="w-full pl-11 pr-4 py-3 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto bg-gray-800/30">
              {loading ? (
                <div className="flex items-center justify-center h-64">
                  <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
                </div>
              ) : filteredEmails.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-64 text-gray-400">
                  <FileText className="w-16 h-16 mb-4 opacity-50" />
                  <p className="text-lg">No emails found</p>
                  <button
                    onClick={() => {
                      resetForm();
                      setView('compose');
                    }}
                    className="mt-4 flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
                  >
                    <PenSquare className="w-4 h-4" />
                    Compose your first email
                  </button>
                </div>
              ) : (
                <div className="max-w-4xl mx-auto p-4 space-y-3">
                  {filteredEmails.map((email) => (
                    <button
                      key={email.id}
                      onClick={() => setSelectedEmail(email)}
                      className="w-full bg-gray-800/80 backdrop-blur-sm hover:bg-gray-700/80 border border-gray-700 hover:border-blue-500/50 rounded-xl p-4 transition-all text-left group"
                    >
                      <div className="flex items-start justify-between gap-4 mb-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          {email.status === 'sent' ? (
                            <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0" />
                          ) : email.status === 'failed' ? (
                            <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0" />
                          ) : (
                            <Clock className="w-5 h-5 text-yellow-400 flex-shrink-0" />
                          )}
                          <div className="min-w-0 flex-1">
                            <h3 className="text-base font-semibold text-gray-100 group-hover:text-blue-400 transition-colors truncate">
                              {email.subject}
                            </h3>
                            <p className="text-sm text-gray-400 truncate mt-0.5">
                              To: {email.recipients.map(r => r.email).join(', ')}
                              {email.recipients.length > 2 && ` +${email.recipients.length - 2} more`}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0">
                          <span className="text-sm text-gray-500">
                            {formatDate(email.sent_at || email.created_at)}
                          </span>
                          <ChevronRight className="w-5 h-5 text-gray-500 group-hover:text-blue-400 transition-colors" />
                        </div>
                      </div>
                      <p className="text-sm text-gray-400 line-clamp-2">
                        {email.message}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto bg-gray-800/30">
            <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
              {(error || success) && (
                <div className={`rounded-lg p-4 ${
                  error ? 'bg-red-900/30 border border-red-700/50 text-red-300' :
                  'bg-green-900/30 border border-green-700/50 text-green-300'
                }`}>
                  <div className="flex items-center gap-2">
                    {error ? <AlertCircle className="w-5 h-5" /> : <CheckCircle2 className="w-5 h-5" />}
                    <span className="font-medium">{error || success}</span>
                  </div>
                </div>
              )}

              <div className="bg-gradient-to-br from-blue-900/30 to-purple-900/30 border border-blue-700/50 rounded-xl p-6">
                <div className="flex items-start gap-3 mb-4">
                  <Sparkles className="w-6 h-6 text-blue-400 flex-shrink-0 mt-1" />
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-white mb-2">AI Email Generator</h3>
                    <p className="text-sm text-gray-300 mb-4">
                      Describe what you want to say, and Claude will generate a professional email for you.
                    </p>
                    <div className="flex gap-3">
                      <input
                        type="text"
                        value={aiPrompt}
                        onChange={(e) => setAiPrompt(e.target.value)}
                        onKeyPress={(e) => e.key === 'Enter' && generateWithClaude()}
                        placeholder="E.g., 'Write a follow-up email about yesterday's meeting'"
                        disabled={generatingAI}
                        className="flex-1 px-4 py-3 bg-gray-800/80 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none disabled:opacity-50"
                      />
                      <button
                        onClick={generateWithClaude}
                        disabled={generatingAI || !aiPrompt.trim()}
                        className="flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 disabled:from-gray-700 disabled:to-gray-800 text-white rounded-lg font-semibold transition-all shadow-lg disabled:opacity-50"
                      >
                        {generatingAI ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            Generating...
                          </>
                        ) : (
                          <>
                            <Wand2 className="w-4 h-4" />
                            Generate
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {aiSuggestions.length > 0 && (
                  <div className="mt-4 pt-4 border-t border-blue-700/30">
                    <p className="text-sm font-semibold text-blue-300 mb-2">AI Suggestions:</p>
                    <ul className="text-sm text-gray-300 space-y-1">
                      {aiSuggestions.map((suggestion, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-blue-400 mt-0.5">•</span>
                          <span>{suggestion}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="bg-gray-800/80 backdrop-blur-sm border border-gray-700 rounded-xl p-6">
                    <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                      <Mail className="w-5 h-5 text-blue-400" />
                      Email Details
                    </h3>

                    <div className="space-y-4">
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="block text-sm font-semibold text-gray-300">
                            To: <span className="text-red-400">*</span>
                          </label>
                          <button
                            type="button"
                            onClick={handleBulkUpload}
                            className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-medium transition-colors"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            Bulk Upload
                          </button>
                        </div>
                        <input
                          type="text"
                          value={to}
                          onChange={(e) => setTo(e.target.value)}
                          placeholder="recipient@example.com, another@example.com"
                          className="w-full px-4 py-2.5 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none"
                        />
                        <p className="text-xs text-gray-500 mt-1">Separate multiple emails with commas or use bulk upload</p>
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-gray-300 mb-2">
                          CC:
                        </label>
                        <input
                          type="text"
                          value={cc}
                          onChange={(e) => setCc(e.target.value)}
                          placeholder="cc@example.com (optional)"
                          className="w-full px-4 py-2.5 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none"
                        />
                      </div>

                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="bg-gray-800/80 backdrop-blur-sm border border-gray-700 rounded-xl p-6">
                    <h3 className="text-lg font-bold text-white mb-4">Content</h3>

                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-semibold text-gray-300 mb-2">
                          Subject: <span className="text-red-400">*</span>
                        </label>
                        <input
                          type="text"
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          placeholder="Enter email subject"
                          className="w-full px-4 py-2.5 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-sm font-semibold text-gray-300 mb-2">
                          Message: <span className="text-red-400">*</span>
                        </label>
                        <textarea
                          value={message}
                          onChange={(e) => setMessage(e.target.value)}
                          placeholder="Type your message here..."
                          rows={12}
                          className="w-full px-4 py-2.5 bg-gray-700 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none resize-none"
                        />
                      </div>

                      {/* Scheduling Section */}
                      <div className="bg-gray-800/30 rounded-xl p-4 border border-gray-700/50">
                        <div className="flex items-center justify-between mb-3">
                          <label className="flex items-center gap-2 text-sm font-medium text-gray-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isScheduled}
                              onChange={(e) => setIsScheduled(e.target.checked)}
                              className="w-4 h-4 rounded border-gray-600 text-blue-600 focus:ring-blue-500 focus:ring-offset-gray-900"
                            />
                            <Calendar className="w-4 h-4" />
                            Schedule for later
                          </label>
                        </div>

                        {isScheduled && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
                            <div>
                              <label className="block text-sm font-medium text-gray-400 mb-1">
                                Date
                              </label>
                              <input
                                type="date"
                                value={scheduleDate}
                                onChange={(e) => setScheduleDate(e.target.value)}
                                min={new Date().toISOString().split('T')[0]}
                                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-medium text-gray-400 mb-1">
                                Time
                              </label>
                              <input
                                type="time"
                                value={scheduleTime}
                                onChange={(e) => setScheduleTime(e.target.value)}
                                className="w-full px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-white focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 justify-end bg-gray-800/50 border border-gray-700 rounded-xl p-4">
                <button
                  onClick={resetForm}
                  disabled={sending}
                  className="px-6 py-3 text-gray-300 hover:bg-gray-700 rounded-lg font-medium transition-colors disabled:opacity-50"
                >
                  Clear
                </button>
                <button
                  onClick={handlePreview}
                  disabled={sending}
                  className="flex items-center justify-center gap-2 px-6 py-3 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
                >
                  <Eye className="w-4 h-4" />
                  Preview
                </button>
                <button
                  onClick={() => handleSend()}
                  disabled={sending || (isScheduled && (!scheduleDate || !scheduleTime))}
                  className="flex items-center justify-center gap-2 px-8 py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:from-gray-700 disabled:to-gray-800 text-white rounded-lg font-semibold transition-all shadow-lg"
                >
                  {sending ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      {isScheduled ? 'Scheduling...' : 'Sending...'}
                    </>
                  ) : (
                    <>
                      {isScheduled ? <Calendar className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                      {isScheduled ? 'Schedule Email' : 'Send Email'}
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {view === 'inbox' && (
          <ReceivedEmails supabaseUrl={supabaseUrl} supabaseAnonKey={supabaseAnonKey} />
        )}

        {view === 'scheduled' && (
          <ScheduledEmails
            supabaseUrl={supabaseUrl}
            supabaseAnonKey={supabaseAnonKey}
            onBack={() => setView('history')}
          />
        )}
      </div>
    </div>
  );
}
