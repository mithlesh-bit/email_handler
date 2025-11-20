import { useState } from 'react';
import { Mail, Edit2, Check, X } from 'lucide-react';

interface EmailPreviewProps {
  recipients: Array<{ email: string; name?: string }>;
  cc?: Array<{ email: string; name?: string }>;
  subject: string;
  message: string;
  onConfirm: (editedEmail: { recipients: string[]; cc: string[]; subject: string; message: string }) => void;
  onCancel: () => void;
  loading?: boolean;
}

export default function EmailPreview({
  recipients,
  cc = [],
  subject,
  message,
  onConfirm,
  onCancel,
  loading = false
}: EmailPreviewProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedTo, setEditedTo] = useState(recipients.map(r => r.email).join(', '));
  const [editedCc, setEditedCc] = useState(cc.map(c => c.email).join(', '));
  const [editedSubject, setEditedSubject] = useState(subject);
  const [editedMessage, setEditedMessage] = useState(message);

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
    setIsEditing(false);
  };

  const handleSaveEdit = () => {
    setIsEditing(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-2xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-hidden">
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Mail className="w-6 h-6 text-white" />
            <h2 className="text-xl font-bold text-white">Email Preview</h2>
          </div>
          <button
            onClick={onCancel}
            disabled={loading}
            className="p-2 hover:bg-white/20 rounded-lg transition-colors disabled:opacity-50"
          >
            <X className="w-5 h-5 text-white" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">To:</label>
              {isEditing ? (
                <input
                  type="text"
                  value={editedTo}
                  onChange={(e) => setEditedTo(e.target.value)}
                  className="w-full px-4 py-2.5 border-2 border-blue-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none transition-all"
                  placeholder="email1@example.com, email2@example.com"
                />
              ) : (
                <div className="flex flex-wrap gap-2">
                  {recipients.map((recipient, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center px-3 py-1.5 bg-blue-100 text-blue-800 rounded-lg text-sm font-medium"
                    >
                      {recipient.name && `${recipient.name} `}
                      <span className="text-blue-600">{recipient.email}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">CC (Optional):</label>
              {isEditing ? (
                <input
                  type="text"
                  value={editedCc}
                  onChange={(e) => setEditedCc(e.target.value)}
                  className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-lg focus:border-slate-500 focus:ring-2 focus:ring-slate-200 outline-none transition-all"
                  placeholder="cc1@example.com, cc2@example.com"
                />
              ) : (
                cc && cc.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {cc.map((recipient, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center px-3 py-1.5 bg-slate-100 text-slate-800 rounded-lg text-sm font-medium"
                      >
                        {recipient.name && `${recipient.name} `}
                        <span className="text-slate-600">{recipient.email}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-500 italic">
                    No CC recipients
                  </div>
                )
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-semibold text-slate-700">Subject:</label>
                {!isEditing && (
                  <button
                    onClick={handleEdit}
                    className="flex items-center gap-1 text-blue-600 hover:text-blue-700 text-sm font-medium"
                  >
                    <Edit2 className="w-4 h-4" />
                    Edit
                  </button>
                )}
              </div>
              {isEditing ? (
                <input
                  type="text"
                  value={editedSubject}
                  onChange={(e) => setEditedSubject(e.target.value)}
                  className="w-full px-4 py-2.5 border-2 border-blue-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none transition-all"
                  placeholder="Enter subject"
                />
              ) : (
                <div className="px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-800">
                  {editedSubject}
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-semibold text-slate-700">Message:</label>
              </div>
              {isEditing ? (
                <textarea
                  value={editedMessage}
                  onChange={(e) => setEditedMessage(e.target.value)}
                  rows={10}
                  className="w-full px-4 py-3 border-2 border-blue-300 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200 outline-none transition-all resize-none font-mono text-sm"
                  placeholder="Enter message"
                />
              ) : (
                <div className="px-4 py-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 whitespace-pre-wrap min-h-[200px] max-h-[400px] overflow-y-auto">
                  {editedMessage}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="border-t border-slate-200 px-6 py-4 bg-slate-50 flex items-center justify-between">
          {isEditing ? (
            <>
              <button
                onClick={handleCancelEdit}
                className="px-5 py-2.5 text-slate-700 hover:bg-slate-200 rounded-lg font-medium transition-colors"
              >
                Cancel Edit
              </button>
              <button
                onClick={handleSaveEdit}
                className="flex items-center gap-2 px-6 py-2.5 bg-green-600 hover:bg-green-700 text-white rounded-lg font-semibold transition-colors"
              >
                <Check className="w-4 h-4" />
                Save Changes
              </button>
            </>
          ) : (
            <>
              <button
                onClick={onCancel}
                disabled={loading}
                className="px-5 py-2.5 text-slate-700 hover:bg-slate-200 rounded-lg font-medium transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirm}
                disabled={loading}
                className="flex items-center gap-2 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white rounded-lg font-semibold transition-colors shadow-md"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    Confirm & Send
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
