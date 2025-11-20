import { useState } from 'react';
import { X, Send, Mail, Loader2, Eye, Upload } from 'lucide-react';
import EmailHTMLPreview from './EmailHTMLPreview';
import BulkEmailUpload from './BulkEmailUpload';

interface EmailComposeProps {
  isOpen: boolean;
  onClose: () => void;
  supabaseUrl: string;
  supabaseAnonKey: string;
  onSuccess: () => void;
  initialEmail?: {
    recipients: Array<{ email: string; name?: string }>;
    cc?: Array<{ email: string; name?: string }>;
    subject: string;
    message: string;
    template_type?: string;
    template_data?: any;
  };
}

export default function EmailCompose({
  isOpen,
  onClose,
  supabaseUrl,
  supabaseAnonKey,
  onSuccess,
  initialEmail
}: EmailComposeProps) {
  const [to, setTo] = useState(initialEmail?.recipients.map(r => r.email).join(', ') || '');
  const [cc, setCc] = useState(initialEmail?.cc?.map(c => c.email).join(', ') || '');
  const [subject, setSubject] = useState(initialEmail?.subject || '');
  const [message, setMessage] = useState(initialEmail?.message || '');
  // Template removed - sending plain text emails only
  const [loading, setLoading] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [error, setError] = useState('');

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

  const handleSend = async (editedEmail?: { recipients: string[]; cc: string[]; subject: string; message: string }) => {
    setLoading(true);
    setError('');

    try {
      const toEmails = editedEmail?.recipients || to.split(',').map(e => e.trim()).filter(e => e);
      const ccEmails = editedEmail?.cc || (cc ? cc.split(',').map(e => e.trim()).filter(e => e) : []);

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

      setShowPreview(false);
      onSuccess();
      onClose();

      setTo('');
      setCc('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send email');
      setShowPreview(false);
    } finally {
      setLoading(false);
    }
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

  if (!isOpen) return null;

  if (showBulkUpload) {
    return (
      <BulkEmailUpload
        subject={subject}
        message={message}
        supabaseUrl={supabaseUrl}
        supabaseAnonKey={supabaseAnonKey}
        onSuccess={() => {
          setShowBulkUpload(false);
          onSuccess();
          onClose();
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
        loading={loading}
      />
    );
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-40" onClick={onClose} />

      <div className="fixed inset-4 sm:inset-auto sm:right-4 sm:top-4 sm:bottom-4 sm:w-[500px] bg-gray-900 rounded-2xl shadow-2xl z-50 flex flex-col border border-gray-700">
        <div className="bg-gradient-to-r from-blue-600 to-cyan-600 px-4 sm:px-6 py-4 flex items-center justify-between rounded-t-2xl">
          <div className="flex items-center gap-3">
            <Mail className="w-5 h-5 text-white" />
            <h2 className="text-lg font-bold text-white">Compose Email</h2>
          </div>
          <button
            onClick={onClose}
            disabled={loading}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
          {error && (
            <div className="bg-red-900/30 border border-red-700/50 rounded-lg p-3 text-red-300 text-sm">
              {error}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-semibold text-gray-300">
                To: <span className="text-red-400">*</span>
              </label>
              <button
                type="button"
                onClick={handleBulkUpload}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-cyan-600/20 hover:bg-cyan-600/30 text-cyan-400 rounded-lg text-xs font-medium transition-colors"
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
              className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 outline-none text-sm"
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
              className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 outline-none text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-300 mb-2">
              Subject: <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Enter email subject"
              className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 outline-none text-sm"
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
              rows={8}
              className="w-full px-4 py-2.5 bg-gray-800 border border-gray-600 rounded-lg text-white placeholder-gray-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20 outline-none resize-none text-sm"
            />
          </div>
        </div>

        <div className="border-t border-gray-700 px-4 sm:px-6 py-4 bg-gray-800/50 flex flex-col sm:flex-row gap-2 sm:gap-3 rounded-b-2xl">
          <button
            onClick={onClose}
            disabled={loading}
            className="flex-1 sm:flex-none px-5 py-2.5 text-gray-300 hover:bg-gray-700 rounded-lg font-medium transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handlePreview}
            disabled={loading}
            className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-5 py-2.5 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
          >
            <Eye className="w-4 h-4" />
            Preview
          </button>
          <button
            onClick={() => handleSend()}
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 px-6 py-2.5 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 disabled:from-gray-700 disabled:to-gray-800 text-white rounded-lg font-semibold transition-all shadow-lg shadow-blue-500/30"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Sending...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                Send
              </>
            )}
          </button>
        </div>
      </div>
    </>
  );
}
