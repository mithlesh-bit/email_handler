import { useState, useEffect } from 'react';
import { Mail, Edit2, Check, X, Eye, Code } from 'lucide-react';

interface EmailHTMLPreviewProps {
  recipients: Array<{ email: string; name?: string }>;
  cc?: Array<{ email: string; name?: string }>;
  subject: string;
  message: string;
  // Template props removed
  supabaseUrl: string;
  supabaseAnonKey: string;
  onConfirm: (editedEmail: { recipients: string[]; cc: string[]; subject: string; message: string }) => void;
  onCancel: () => void;
  loading?: boolean;
  hideConfirmation?: boolean;
}

export default function EmailHTMLPreview({
  recipients,
  cc = [],
  subject,
  message,
  // Template params removed
  supabaseUrl,
  supabaseAnonKey,
  onConfirm,
  onCancel,
  loading = false,
  hideConfirmation = false
}: EmailHTMLPreviewProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [showHTML, setShowHTML] = useState(true);
  const [editedTo, setEditedTo] = useState(recipients.map(r => r.email).join(', '));
  const [editedCc, setEditedCc] = useState(cc.map(c => c.email).join(', '));
  const [editedSubject, setEditedSubject] = useState(subject);
  const [editedMessage, setEditedMessage] = useState(message);
  const [editedTemplateData, setEditedTemplateData] = useState<any>({});
  const [htmlContent, setHtmlContent] = useState('');
  const [loadingHTML, setLoadingHTML] = useState(true);

  useEffect(() => {
    generateHTMLPreview();
  }, [editedMessage]);

  const generateHTMLPreview = async () => {
    // Just set message as HTML content for plain text emails
    setHtmlContent(`<pre style="font-family: sans-serif; white-space: pre-wrap; word-wrap: break-word;">${editedMessage}</pre>`);
    setLoadingHTML(false);
  };

  const handleConfirm = () => {
    const toEmails = editedTo.split(',').map(e => e.trim()).filter(e => e);
    const ccEmails = editedCc ? editedCc.split(',').map(e => e.trim()).filter(e => e) : [];

    onConfirm({
      recipients: toEmails,
      cc: ccEmails,
      subject: editedSubject,
      message: editedMessage
    });
  };

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setEditedTo(recipients.map(r => r.email).join(', '));
    setEditedCc(cc.map(c => c.email).join(', '));
    setEditedSubject(subject);
    setEditedMessage(message);
    setEditedTemplateData({});
    setIsEditing(false);
  };

  const handleSaveEdit = () => {
    setIsEditing(false);
    generateHTMLPreview();
  };

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 z-50 overflow-y-auto">
      <div className="bg-gray-900 rounded-2xl shadow-2xl max-w-6xl w-full my-4 sm:my-8 border border-gray-700">
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between rounded-t-2xl">
          <div className="flex items-center gap-2 sm:gap-3">
            <Mail className="w-5 h-5 sm:w-6 sm:h-6 text-white" />
            <h2 className="text-lg sm:text-xl font-bold text-white">Email Preview</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowHTML(!showHTML)}
              className="flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1.5 sm:py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors text-white text-xs sm:text-sm"
            >
              {showHTML ? <Eye className="w-3 h-3 sm:w-4 sm:h-4" /> : <Code className="w-3 h-3 sm:w-4 sm:h-4" />}
              <span className="hidden sm:inline">{showHTML ? 'Preview' : 'HTML'}</span>
            </button>
            <button
              onClick={onCancel}
              disabled={loading}
              className="p-1.5 sm:p-2 hover:bg-white/20 rounded-lg transition-colors disabled:opacity-50"
            >
              <X className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 sm:gap-6 p-3 sm:p-6 max-h-[calc(90vh-180px)] overflow-y-auto">
          <div className="space-y-3 sm:space-y-4">
            <div className="bg-gray-800/80 backdrop-blur-sm rounded-xl p-3 sm:p-4 border border-gray-700">
              <h3 className="text-xs sm:text-sm font-bold text-gray-300 mb-3 flex items-center gap-2">
                <Mail className="w-4 h-4" />
                Email Details
              </h3>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1">To:</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editedTo}
                      onChange={(e) => setEditedTo(e.target.value)}
                      className="w-full px-3 py-2 text-sm border-2 border-blue-500/50 bg-gray-700 text-white rounded-lg focus:border-blue-500 outline-none"
                      placeholder="email1@example.com, email2@example.com"
                    />
                  ) : (
                    <div className="flex flex-wrap gap-1">
                      {recipients.map((recipient, idx) => (
                        <span key={idx} className="inline-flex items-center px-2 py-1 bg-blue-900/50 text-blue-300 rounded text-xs border border-blue-700/50">
                          {recipient.email}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1">CC: <span className="text-gray-500 text-xs">(optional)</span></label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editedCc}
                      onChange={(e) => setEditedCc(e.target.value)}
                      className="w-full px-3 py-2 text-sm border-2 border-blue-500/50 bg-gray-700 text-white rounded-lg focus:border-blue-500 outline-none"
                      placeholder="cc1@example.com, cc2@example.com"
                    />
                  ) : editedCc && editedCc.trim() ? (
                    <div className="flex flex-wrap gap-1">
                      {editedCc.split(',').map((email, idx) => (
                        <span key={idx} className="inline-flex items-center px-2 py-1 bg-purple-900/50 text-purple-300 rounded text-xs border border-purple-700/50">
                          {email.trim()}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="px-3 py-2 bg-gray-700/50 border border-gray-600 rounded-lg text-xs text-gray-500 italic">
                      No CC recipients
                    </div>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1">Subject:</label>
                  {isEditing ? (
                    <input
                      type="text"
                      value={editedSubject}
                      onChange={(e) => setEditedSubject(e.target.value)}
                      className="w-full px-3 py-2 text-sm border-2 border-blue-500/50 bg-gray-700 text-white rounded-lg focus:border-blue-500 outline-none"
                    />
                  ) : (
                    <div className="px-3 py-2 bg-gray-700 border border-gray-600 rounded-lg text-sm text-gray-200">
                      {editedSubject}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {isEditing && (
              <div className="bg-blue-900/30 backdrop-blur-sm rounded-xl p-3 sm:p-4 border border-blue-700/50 space-y-3">
                <h3 className="text-xs sm:text-sm font-bold text-blue-300 mb-2 flex items-center gap-2">
                  <Edit2 className="w-4 h-4" />
                  Edit Message
                </h3>

                <div>
                  <label className="block text-xs font-semibold text-gray-400 mb-1">Message Content:</label>
                  <textarea
                    value={editedMessage}
                    onChange={(e) => setEditedMessage(e.target.value)}
                    rows={10}
                    className="w-full px-3 py-2 text-sm border-2 border-blue-500/50 bg-gray-700 text-white rounded-lg focus:border-blue-500 outline-none resize-none"
                    placeholder="Enter your email message..."
                  />
                </div>
              </div>
            )}

            {!isEditing && (
              <button
                onClick={handleEdit}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 sm:py-3 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-xl font-semibold transition-all shadow-lg text-sm sm:text-base"
              >
                <Edit2 className="w-4 h-4" />
                Edit Email Content
              </button>
            )}
          </div>

          <div className="bg-gray-800/80 backdrop-blur-sm rounded-xl border border-gray-700 overflow-hidden">
            <div className="bg-gray-700 px-3 sm:px-4 py-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-gray-200">Live Preview</span>
              <span className="text-xs text-gray-400 hidden sm:block">How recipients will see it</span>
            </div>

            {loadingHTML ? (
              <div className="h-[400px] sm:h-[600px] flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : showHTML ? (
              <div
                className="bg-white h-[400px] sm:h-[600px] overflow-y-auto"
                dangerouslySetInnerHTML={{ __html: htmlContent }}
              />
            ) : (
              <div className="h-[400px] sm:h-[600px] overflow-y-auto p-3 sm:p-4 bg-gray-900">
                <pre className="text-xs text-green-400 font-mono whitespace-pre-wrap break-words">
                  {htmlContent}
                </pre>
              </div>
            )}
          </div>
        </div>

        {!hideConfirmation && (
          <div className="border-t border-gray-700 px-3 sm:px-6 py-3 sm:py-4 bg-gray-800/50 backdrop-blur-sm flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 sm:gap-0 rounded-b-2xl">
            {isEditing ? (
              <>
                <button
                  onClick={handleCancelEdit}
                  className="px-5 py-2.5 text-gray-300 hover:bg-gray-700 rounded-lg font-medium transition-colors text-sm sm:text-base"
                >
                  Cancel Changes
                </button>
                <button
                  onClick={handleSaveEdit}
                  className="flex items-center justify-center gap-2 px-6 py-2.5 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white rounded-lg font-semibold transition-all shadow-lg text-sm sm:text-base"
                >
                  <Check className="w-4 h-4" />
                  Apply Changes
                </button>
              </>
            ) : (
              <>
                <button
                  onClick={onCancel}
                  disabled={loading}
                  className="px-5 py-2.5 text-gray-300 hover:bg-gray-700 rounded-lg font-medium transition-colors disabled:opacity-50 text-sm sm:text-base"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirm}
                  disabled={loading}
                  className="flex items-center justify-center gap-2 px-6 py-2.5 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 disabled:from-gray-700 disabled:to-gray-800 text-white rounded-lg font-semibold transition-all shadow-lg text-sm sm:text-base"
                >
                  {loading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Sending...
                    </>
                  ) : (
                    <>
                      <Check className="w-4 h-4" />
                      Send Email
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
