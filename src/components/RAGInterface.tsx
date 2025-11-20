import { useState, useRef } from 'react';
import { Upload, Send, FileText, Loader2, CheckCircle2, AlertCircle, File } from 'lucide-react';

interface RAGInterfaceProps {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export default function RAGInterface({ supabaseUrl, supabaseAnonKey }: RAGInterfaceProps) {
  const [uploadText, setUploadText] = useState('');
  const [csvData, setCsvData] = useState('');
  const [loading, setLoading] = useState(false);
  const [metadata, setMetadata] = useState({ company: '', product: '' });
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [uploadMode, setUploadMode] = useState<'text' | 'csv' | 'docx'>('text');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUploadText = async () => {
    if (!uploadText.trim()) {
      setError('Please enter some text');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/rag-engine`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'upload',
          data: {
            text: uploadText,
            type: 'manual',
            metadata: {
              company: metadata.company || undefined,
              product: metadata.product || undefined,
              source: 'manual'
            }
          }
        }),
      });

      const data = await response.json();

      if (data.success) {
        setSuccess(`✓ ${data.chunksCreated} chunks created!`);
        setUploadText('');
        setMetadata({ company: '', product: '' });
        setTimeout(() => setSuccess(''), 3000);
      } else {
        setError(data.error || 'Upload failed');
      }
    } catch (error) {
      setError('Failed to upload');
    } finally {
      setLoading(false);
    }
  };

  const handleUploadCSV = async () => {
    if (!csvData.trim()) {
      setError('Please paste CSV data');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const parseResponse = await fetch(`${supabaseUrl}/functions/v1/rag-csv-parser`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ csv_data: csvData }),
      });

      const parseData = await parseResponse.json();

      if (!parseData.success) {
        setError(parseData.error || 'Failed to parse CSV');
        return;
      }

      let totalChunks = 0;
      for (const doc of parseData.documents) {
        const uploadResponse = await fetch(`${supabaseUrl}/functions/v1/rag-engine`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${supabaseAnonKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            action: 'upload',
            data: {
              text: doc.text,
              type: doc.type,
              metadata: doc.metadata
            }
          }),
        });

        const uploadData = await uploadResponse.json();
        if (uploadData.success) {
          totalChunks += uploadData.chunksCreated;
        }
      }

      setSuccess(`✓ ${parseData.documents.length} docs, ${totalChunks} chunks!`);
      setCsvData('');
      setTimeout(() => setSuccess(''), 5000);
    } catch (error) {
      setError('Failed to upload CSV');
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64 = e.target?.result as string;

        try {
          const parseResponse = await fetch(`${supabaseUrl}/functions/v1/parse-docx`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${supabaseAnonKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              file_data: base64,
              file_name: file.name
            }),
          });

          const parseData = await parseResponse.json();

          if (!parseData.success) {
            setError(parseData.error || 'Failed to parse document');
            setLoading(false);
            return;
          }

          const uploadResponse = await fetch(`${supabaseUrl}/functions/v1/rag-engine`, {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${supabaseAnonKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              action: 'upload',
              data: {
                text: parseData.text,
                type: 'document',
                metadata: {
                  source: 'docx',
                  filename: file.name
                }
              }
            }),
          });

          const uploadData = await uploadResponse.json();

          if (uploadData.success) {
            setSuccess(`✓ ${uploadData.chunksCreated} chunks from ${file.name}!`);
            setTimeout(() => setSuccess(''), 5000);
          } else {
            setError('Upload failed');
          }
        } catch (err) {
          setError('Processing failed');
        } finally {
          setLoading(false);
        }
      };

      reader.readAsDataURL(file);
    } catch (error) {
      setError('File read failed');
      setLoading(false);
    }
  };

  return (
    <div className="p-4 space-y-4">
      {/* Upload Mode Tabs */}
      <div className="flex gap-1 bg-gray-800 p-1 rounded-lg">
        <button
          onClick={() => setUploadMode('text')}
          className={`flex-1 px-2 py-1.5 rounded text-xs font-medium transition-colors ${
            uploadMode === 'text'
              ? 'bg-purple-600 text-white'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          <FileText className="w-3 h-3 inline mr-1" />
          Text
        </button>
        <button
          onClick={() => setUploadMode('csv')}
          className={`flex-1 px-2 py-1.5 rounded text-xs font-medium transition-colors ${
            uploadMode === 'csv'
              ? 'bg-purple-600 text-white'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          <FileText className="w-3 h-3 inline mr-1" />
          CSV
        </button>
        <button
          onClick={() => setUploadMode('docx')}
          className={`flex-1 px-2 py-1.5 rounded text-xs font-medium transition-colors ${
            uploadMode === 'docx'
              ? 'bg-purple-600 text-white'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          <File className="w-3 h-3 inline mr-1" />
          DOCX
        </button>
      </div>

      {/* Status Messages */}
      {(error || success) && (
        <div className={`rounded-lg p-2 text-xs ${
          error ? 'bg-red-900/30 border border-red-700/50 text-red-300' :
          'bg-green-900/30 border border-green-700/50 text-green-300'
        }`}>
          <div className="flex items-center gap-2">
            {error ? <AlertCircle className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
            <p>{error || success}</p>
          </div>
        </div>
      )}

      {/* Text Upload */}
      {uploadMode === 'text' && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={metadata.company}
              onChange={(e) => setMetadata({ ...metadata, company: e.target.value })}
              placeholder="Company (optional)"
              className="px-2 py-1.5 bg-gray-700 text-white rounded text-xs outline-none focus:ring-1 focus:ring-purple-500"
            />
            <input
              type="text"
              value={metadata.product}
              onChange={(e) => setMetadata({ ...metadata, product: e.target.value })}
              placeholder="Product (optional)"
              className="px-2 py-1.5 bg-gray-700 text-white rounded text-xs outline-none focus:ring-1 focus:ring-purple-500"
            />
          </div>

          <textarea
            value={uploadText}
            onChange={(e) => setUploadText(e.target.value)}
            placeholder="Paste text here... Auto-chunks and embeds with Gemini."
            rows={6}
            className="w-full px-3 py-2 bg-gray-700 text-white rounded-lg text-xs outline-none focus:ring-2 focus:ring-purple-500 resize-none"
          />

          <button
            onClick={handleUploadText}
            disabled={loading || !uploadText.trim()}
            className="w-full px-3 py-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 disabled:from-gray-600 disabled:to-gray-700 text-white rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Upload className="w-3 h-3" />
                Upload & Embed
              </>
            )}
          </button>
        </div>
      )}

      {/* CSV Upload */}
      {uploadMode === 'csv' && (
        <div className="space-y-2">
          <div className="bg-blue-900/20 border border-blue-700 rounded p-2 text-xs text-blue-300">
            <p className="font-semibold">Format:</p>
            <p className="text-[10px]">company,product,description,price</p>
          </div>

          <textarea
            value={csvData}
            onChange={(e) => setCsvData(e.target.value)}
            placeholder="Paste CSV data..."
            rows={6}
            className="w-full px-3 py-2 bg-gray-700 text-white rounded-lg text-xs outline-none focus:ring-2 focus:ring-purple-500 resize-none font-mono"
          />

          <button
            onClick={handleUploadCSV}
            disabled={loading || !csvData.trim()}
            className="w-full px-3 py-2 bg-gradient-to-r from-green-600 to-teal-600 hover:from-green-700 hover:to-teal-700 disabled:from-gray-600 disabled:to-gray-700 text-white rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-3 h-3 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Upload className="w-3 h-3" />
                Upload CSV
              </>
            )}
          </button>
        </div>
      )}

      {/* DOCX Upload */}
      {uploadMode === 'docx' && (
        <div className="space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept=".docx"
            onChange={handleFileUpload}
            className="hidden"
          />

          <div className="bg-purple-900/20 border border-purple-700 rounded p-3 text-center">
            <File className="w-8 h-8 mx-auto mb-2 text-purple-400" />
            <p className="text-xs text-purple-300 mb-2">Upload .docx files</p>
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={loading}
              className="w-full px-3 py-2 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:from-gray-600 disabled:to-gray-700 text-white rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-3 h-3 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Upload className="w-3 h-3" />
                  Choose DOCX File
                </>
              )}
            </button>
          </div>

          <div className="bg-gray-800 rounded p-2 text-xs text-gray-400">
            <p className="font-semibold text-gray-300 mb-1">How it works:</p>
            <ul className="list-disc list-inside space-y-1 text-[10px]">
              <li>Upload .docx document</li>
              <li>Text extracted automatically</li>
              <li>Chunked & embedded with Gemini</li>
              <li>Stored in MongoDB vector DB</li>
            </ul>
          </div>
        </div>
      )}

      {/* Info */}
      <div className="bg-gray-800 rounded-lg p-3 border border-gray-700">
        <p className="text-[10px] text-gray-400 leading-relaxed">
          <strong className="text-gray-300">RAG Pipeline:</strong> Uploads → Gemini Embeddings (768d) → MongoDB Atlas Vector Search → Claude/Gemini Answers
        </p>
      </div>
    </div>
  );
}
