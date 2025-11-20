import { useState, useRef } from 'react';
import { Upload, X, FileSpreadsheet, AlertCircle, CheckCircle, Loader2, Users, Send } from 'lucide-react';

interface Recipient {
  email: string;
  name: string;
  context: Record<string, any>;
  row_number: number;
}

interface BulkEmailUploadProps {
  subject: string;
  message: string;
  supabaseUrl: string;
  supabaseAnonKey: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export default function BulkEmailUpload({
  subject,
  message,
  supabaseUrl,
  supabaseAnonKey,
  onSuccess,
  onCancel
}: BulkEmailUploadProps) {
  const [recipients, setRecipients] = useState<Recipient[]>([]);
  const [validEmails, setValidEmails] = useState<string[]>([]);
  const [invalidEmails, setInvalidEmails] = useState<string[]>([]);
  const [duplicates, setDuplicates] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState({ sent: 0, failed: 0, total: 0 });
  const [showProgress, setShowProgress] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateEmail = (email: string): boolean => {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = [
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/vnd.ms-excel',
      'text/csv'
    ];

    if (!validTypes.includes(file.type) && !file.name.match(/\.(xlsx|xls|csv)$/)) {
      setError('Please upload a valid Excel (.xlsx, .xls) or CSV file');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('File size must be less than 5MB');
      return;
    }

    setUploading(true);
    setError('');

    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const base64 = event.target?.result as string;

          const response = await fetch(`${supabaseUrl}/functions/v1/parse-excel`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${supabaseAnonKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ file_data: base64 }),
          });

          const data = await response.json();

          if (!response.ok || !data.success) {
            throw new Error(data.error || 'Failed to parse file');
          }

          const parsedRecipients = data.recipients as Recipient[];
          setRecipients(parsedRecipients);

          const emails = parsedRecipients.map(r => r.email);
          const valid: string[] = [];
          const invalid: string[] = [];
          const seen = new Set<string>();
          const dupes: string[] = [];

          emails.forEach(email => {
            if (!email) return;

            if (seen.has(email.toLowerCase())) {
              dupes.push(email);
              return;
            }

            seen.add(email.toLowerCase());

            if (validateEmail(email)) {
              valid.push(email);
            } else {
              invalid.push(email);
            }
          });

          setValidEmails(valid);
          setInvalidEmails(invalid);
          setDuplicates(dupes);

        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to parse file');
        } finally {
          setUploading(false);
        }
      };

      reader.readAsDataURL(file);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read file');
      setUploading(false);
    }
  };

  const handleSendBulk = async () => {
    if (validEmails.length === 0) {
      setError('No valid email addresses to send to');
      return;
    }

    setSending(true);
    setShowProgress(true);
    setError('');

    try {
      const validRecipients = recipients.filter(r =>
        validEmails.includes(r.email) && !duplicates.includes(r.email)
      );

      let sentCount = 0;
      let failedCount = 0;

      // Send emails in batches of 10 with 2 second delays
      const BATCH_SIZE = 10;
      const DELAY = 2000;

      for (let i = 0; i < validRecipients.length; i += BATCH_SIZE) {
        const batch = validRecipients.slice(i, i + BATCH_SIZE);

        const results = await Promise.allSettled(
          batch.map(async (recipient) => {
            // Personalize the message for each recipient
            let personalizedMessage = message;
            if (recipient.name) {
              personalizedMessage = personalizedMessage.replace(/\{\{name\}\}/gi, recipient.name);
              personalizedMessage = personalizedMessage.replace(/\{\{firstName\}\}/gi, recipient.name.split(' ')[0]);
            }

            // Replace any custom placeholders from context
            for (const [key, value] of Object.entries(recipient.context)) {
              const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'gi');
              personalizedMessage = personalizedMessage.replace(regex, String(value));
            }

            const response = await fetch(`${supabaseUrl}/functions/v1/send-email`, {
              method: 'POST',
              headers: {
                'Authorization': `Bearer ${supabaseAnonKey}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                to: [recipient.email],
                subject: subject,
                message: personalizedMessage
              }),
            });

            const data = await response.json();

            if (!response.ok || !data.success) {
              throw new Error(data.message || 'Failed to send');
            }

            return data;
          })
        );

        // Count successes and failures
        results.forEach((result) => {
          if (result.status === 'fulfilled') {
            sentCount++;
          } else {
            failedCount++;
          }
        });

        // Update progress
        setProgress({
          sent: sentCount,
          failed: failedCount,
          total: validEmails.length
        });

        // Add delay between batches (but not after the last batch)
        if (i + BATCH_SIZE < validRecipients.length) {
          await new Promise(resolve => setTimeout(resolve, DELAY));
        }
      }

      // Show success for 2 seconds before closing
      setTimeout(() => {
        onSuccess();
      }, 2000);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send bulk emails');
    } finally {
      setSending(false);
    }
  };

  if (showProgress) {
    return (
      <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
        <div className="bg-gray-900 rounded-2xl shadow-2xl border border-gray-700 p-8 max-w-md w-full">
          <div className="text-center">
            <div className="w-16 h-16 bg-blue-600/20 rounded-full flex items-center justify-center mx-auto mb-4">
              {sending ? (
                <Loader2 className="w-8 h-8 text-blue-500 animate-spin" />
              ) : (
                <CheckCircle className="w-8 h-8 text-green-500" />
              )}
            </div>
            <h3 className="text-xl font-bold text-white mb-2">
              {sending ? 'Sending Emails...' : 'Emails Sent!'}
            </h3>
            <p className="text-gray-400 mb-6">
              {sending ? 'Please wait while we send your emails' : 'Bulk email campaign completed'}
            </p>

            <div className="bg-gray-800 rounded-lg p-4 mb-6">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm text-gray-400">Total:</span>
                <span className="text-lg font-bold text-white">{progress.total}</span>
              </div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm text-green-400">Sent:</span>
                <span className="text-lg font-bold text-green-400">{progress.sent}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm text-red-400">Failed:</span>
                <span className="text-lg font-bold text-red-400">{progress.failed}</span>
              </div>
            </div>

            {!sending && (
              <button
                onClick={onSuccess}
                className="w-full px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold transition-colors"
              >
                Done
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-gray-900 rounded-2xl shadow-2xl border border-gray-700 max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="w-5 h-5 text-white" />
            <h2 className="text-lg font-bold text-white">Bulk Email Upload</h2>
          </div>
          <button
            onClick={onCancel}
            disabled={loading || sending}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="bg-red-900/30 border border-red-700/50 rounded-lg p-4 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
              <p className="text-red-300 text-sm">{error}</p>
            </div>
          )}

          <div>
            <h3 className="text-sm font-semibold text-gray-300 mb-3">Upload Excel or CSV File</h3>
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-gray-600 rounded-lg p-8 text-center hover:border-blue-500 hover:bg-blue-500/5 transition-colors cursor-pointer"
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileSelect}
                className="hidden"
              />
              <Upload className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <p className="text-gray-300 font-medium mb-1">
                {uploading ? 'Processing file...' : 'Click to upload or drag and drop'}
              </p>
              <p className="text-sm text-gray-500">Excel (.xlsx, .xls) or CSV files (max 5MB)</p>
            </div>
          </div>

          <div className="bg-blue-900/20 border border-blue-700/30 rounded-lg p-4">
            <h4 className="text-sm font-semibold text-blue-300 mb-2">File Requirements:</h4>
            <ul className="text-sm text-blue-200/80 space-y-1">
              <li>• Must contain an "Email" column</li>
              <li>• Optional: "Name" column for personalization</li>
              <li>• Use placeholders like {'{{name}}'} or {'{{firstName}}'} in your message</li>
              <li>• Additional columns become available as {'{{ColumnName}}'}</li>
            </ul>
          </div>

          {recipients.length > 0 && (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-green-900/20 border border-green-700/30 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <CheckCircle className="w-4 h-4 text-green-400" />
                    <span className="text-sm font-semibold text-green-300">Valid</span>
                  </div>
                  <p className="text-2xl font-bold text-green-400">{validEmails.length}</p>
                </div>

                <div className="bg-red-900/20 border border-red-700/30 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <AlertCircle className="w-4 h-4 text-red-400" />
                    <span className="text-sm font-semibold text-red-300">Invalid</span>
                  </div>
                  <p className="text-2xl font-bold text-red-400">{invalidEmails.length}</p>
                </div>

                <div className="bg-yellow-900/20 border border-yellow-700/30 rounded-lg p-4">
                  <div className="flex items-center gap-2 mb-1">
                    <Users className="w-4 h-4 text-yellow-400" />
                    <span className="text-sm font-semibold text-yellow-300">Duplicates</span>
                  </div>
                  <p className="text-2xl font-bold text-yellow-400">{duplicates.length}</p>
                </div>
              </div>

              {validEmails.length > 0 && (
                <div className="bg-gray-800 rounded-lg p-4">
                  <h4 className="text-sm font-semibold text-gray-300 mb-3">
                    Preview (First 5 Recipients)
                  </h4>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {validEmails.slice(0, 5).map((email, idx) => (
                      <div key={idx} className="flex items-center gap-2 text-sm">
                        <CheckCircle className="w-3 h-3 text-green-500 flex-shrink-0" />
                        <span className="text-gray-300">{email}</span>
                      </div>
                    ))}
                  </div>
                  {validEmails.length > 5 && (
                    <p className="text-xs text-gray-500 mt-2">
                      And {validEmails.length - 5} more recipients...
                    </p>
                  )}
                </div>
              )}

              {invalidEmails.length > 0 && (
                <div className="bg-gray-800 rounded-lg p-4">
                  <h4 className="text-sm font-semibold text-red-400 mb-3">Invalid Emails:</h4>
                  <div className="space-y-1 max-h-32 overflow-y-auto">
                    {invalidEmails.map((email, idx) => (
                      <div key={idx} className="text-sm text-red-300">{email}</div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="border-t border-gray-700 px-6 py-4 bg-gray-800/50 flex justify-between items-center">
          <button
            onClick={onCancel}
            disabled={loading || sending}
            className="px-5 py-2.5 text-gray-300 hover:bg-gray-700 rounded-lg font-medium transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={handleSendBulk}
            disabled={validEmails.length === 0 || sending || uploading}
            className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:from-gray-700 disabled:to-gray-800 text-white rounded-lg font-semibold transition-all disabled:opacity-50"
          >
            {sending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Sending to {validEmails.length} recipients...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                Send to {validEmails.length} Recipients
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
