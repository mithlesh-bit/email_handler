import { useState } from 'react';
import { Mail, Send, Loader2, CheckCircle2, AlertCircle, Upload } from 'lucide-react';
import BulkEmailUpload from './BulkEmailUpload';

interface EmailFormProps {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export default function EmailForm({ supabaseUrl, supabaseAnonKey }: EmailFormProps) {
  const [to, setTo] = useState('');
  const [cc, setCc] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [showBulkUpload, setShowBulkUpload] = useState(false);
  const [status, setStatus] = useState<{
    type: 'success' | 'error' | null;
    message: string;
  }>({ type: null, message: '' });

  const handleBulkUpload = () => {
    if (!subject.trim()) {
      setStatus({ type: 'error', message: 'Please enter a subject before uploading recipients' });
      return;
    }
    if (!message.trim()) {
      setStatus({ type: 'error', message: 'Please enter a message before uploading recipients' });
      return;
    }
    setStatus({ type: null, message: '' });
    setShowBulkUpload(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus({ type: null, message: '' });

    try {
      const apiUrl = `${supabaseUrl}/functions/v1/send-email`;

      const toEmails = to.split(',').map(e => e.trim()).filter(e => e);
      const ccEmails = cc ? cc.split(',').map(e => e.trim()).filter(e => e) : [];

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: toEmails,
          cc: ccEmails.length > 0 ? ccEmails : undefined,
          subject,
          message: message,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || data.message || 'Failed to send email');
      }

      setStatus({
        type: 'success',
        message: 'Email sent successfully!',
      });

      setTo('');
      setCc('');
      setSubject('');
      setMessage('');
    } catch (error) {
      setStatus({
        type: 'error',
        message: error instanceof Error ? error.message : 'Failed to send email',
      });
    } finally {
      setLoading(false);
    }
  };

  if (showBulkUpload) {
    return (
      <BulkEmailUpload
        subject={subject}
        message={message}
        template="modern"
        supabaseUrl={supabaseUrl}
        supabaseAnonKey={supabaseAnonKey}
        onSuccess={() => {
          setShowBulkUpload(false);
          setStatus({ type: 'success', message: 'Bulk emails sent successfully!' });
          setSubject('');
          setMessage('');
        }}
        onCancel={() => setShowBulkUpload(false)}
      />
    );
  }

  return (
    <div className="w-full max-w-2xl mx-auto bg-white rounded-2xl shadow-lg p-8">
      <div className="flex items-center gap-3 mb-8">
        <div className="p-3 bg-blue-100 rounded-xl">
          <Mail className="w-8 h-8 text-blue-600" />
        </div>
        <h1 className="text-3xl font-bold text-gray-900">Send Email</h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="to" className="block text-sm font-semibold text-gray-700">
              To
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
            id="to"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            required
            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none"
            placeholder="recipient@example.com, another@example.com"
          />
          <p className="mt-1 text-xs text-gray-500">Separate multiple emails with commas or use bulk upload</p>
        </div>

        <div>
          <label htmlFor="cc" className="block text-sm font-semibold text-gray-700 mb-2">
            CC (Optional)
          </label>
          <input
            type="text"
            id="cc"
            value={cc}
            onChange={(e) => setCc(e.target.value)}
            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none"
            placeholder="cc@example.com, cc2@example.com"
          />
          <p className="mt-1 text-xs text-gray-500">Separate multiple emails with commas</p>
        </div>

        <div>
          <label htmlFor="subject" className="block text-sm font-semibold text-gray-700 mb-2">
            Subject
          </label>
          <input
            type="text"
            id="subject"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            required
            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none"
            placeholder="Email subject"
          />
        </div>

        <div>
          <label htmlFor="message" className="block text-sm font-semibold text-gray-700 mb-2">
            Message
          </label>
          <textarea
            id="message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
            rows={6}
            className="w-full px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all outline-none resize-none"
            placeholder="Your message here..."
          />
        </div>

        {status.type && (
          <div
            className={`flex items-center gap-3 p-4 rounded-lg ${
              status.type === 'success'
                ? 'bg-green-50 text-green-800'
                : 'bg-red-50 text-red-800'
            }`}
          >
            {status.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 flex-shrink-0" />
            )}
            <p className="text-sm font-medium">{status.message}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold py-3 px-6 rounded-lg transition-colors flex items-center justify-center gap-2 shadow-md hover:shadow-lg"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 animate-spin" />
              Sending...
            </>
          ) : (
            <>
              <Send className="w-5 h-5" />
              Send Email
            </>
          )}
        </button>
      </form>
    </div>
  );
}
