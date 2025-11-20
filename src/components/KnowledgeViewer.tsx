import { useState, useEffect } from 'react';
import { Database, Trash2, Loader2, RefreshCw, Upload, Sparkles } from 'lucide-react';

interface KnowledgeChunk {
  id: string;
  content: string;
  metadata: any;
  created_at: string;
}

interface KnowledgeViewerProps {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export default function KnowledgeViewer({ supabaseUrl, supabaseAnonKey }: KnowledgeViewerProps) {
  const [chunks, setChunks] = useState<KnowledgeChunk[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploadText, setUploadText] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadSuccess, setUploadSuccess] = useState('');

  useEffect(() => {
    fetchChunks();
  }, []);

  const fetchChunks = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/rag-engine`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'list' }),
      });
      const data = await response.json();
      if (data.success) {
        setChunks(data.documents || []);
      }
    } catch (error) {
      console.error('Failed to fetch chunks:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSmartUpload = async () => {
    if (!uploadText.trim()) return;

    setUploading(true);
    setUploadSuccess('');

    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/smart-knowledge-extractor`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: uploadText,
          file_type: 'text',
          file_name: 'manual_upload'
        }),
      });

      const data = await response.json();

      if (data.success) {
        setUploadSuccess(`✓ ${data.chunksCreated} chunks created with AI extraction!`);
        setUploadText('');
        setTimeout(() => {
          setUploadSuccess('');
          fetchChunks();
        }, 2000);
      }
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await fetch(`${supabaseUrl}/functions/v1/rag-engine`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'delete', id }),
      });
      fetchChunks();
    } catch (error) {
      console.error('Delete failed:', error);
    }
  };

  const handleClearAll = async () => {
    if (!confirm('Clear all knowledge? This cannot be undone!')) return;

    try {
      await fetch(`${supabaseUrl}/functions/v1/rag-engine`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ action: 'clear' }),
      });
      fetchChunks();
    } catch (error) {
      console.error('Clear failed:', error);
    }
  };

  return (
    <div className="h-full flex flex-col bg-gray-900">
      <div className="bg-gray-800 border-b border-gray-700 p-4">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <Database className="w-5 h-5" />
              Knowledge Base
            </h2>
            <p className="text-xs text-gray-400 mt-1">{chunks.length} chunks stored</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={fetchChunks}
              disabled={loading}
              className="px-3 py-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg text-sm transition-colors"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={handleClearAll}
              disabled={chunks.length === 0}
              className="px-3 py-2 bg-red-600 hover:bg-red-700 disabled:bg-gray-700 text-white rounded-lg text-sm transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="space-y-3">
          <textarea
            value={uploadText}
            onChange={(e) => setUploadText(e.target.value)}
            placeholder="Paste text, CSV, or any data here. AI will extract key information automatically..."
            rows={4}
            className="w-full px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-white text-sm focus:outline-none focus:border-purple-500"
          />
          <button
            onClick={handleSmartUpload}
            disabled={uploading || !uploadText.trim()}
            className="w-full px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 disabled:from-gray-600 disabled:to-gray-700 text-white rounded-lg text-sm font-medium transition-all flex items-center justify-center gap-2"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                AI Extracting & Storing...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Smart Upload with AI
              </>
            )}
          </button>
          {uploadSuccess && (
            <div className="bg-green-900/30 border border-green-700 rounded-lg p-2 text-xs text-green-300">
              {uploadSuccess}
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {loading ? (
          <div className="flex items-center justify-center h-32">
            <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
          </div>
        ) : chunks.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            <Database className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>No knowledge uploaded yet</p>
            <p className="text-xs mt-1">Upload text above to get started</p>
          </div>
        ) : (
          chunks.map((chunk) => (
            <div key={chunk.id} className="bg-gray-800 rounded-lg p-4 border border-gray-700 hover:border-purple-500 transition-colors">
              <div className="flex items-start justify-between mb-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {chunk.metadata?.source === 'smart_extraction' && (
                      <span className="px-2 py-0.5 bg-purple-900/50 border border-purple-700 rounded text-xs text-purple-300">
                        <Sparkles className="w-3 h-3 inline mr-1" />
                        AI Extracted
                      </span>
                    )}
                    {chunk.metadata?.filename && (
                      <span className="text-xs text-gray-500">{chunk.metadata.filename}</span>
                    )}
                  </div>
                  {chunk.metadata?.extraction_summary && (
                    <p className="text-xs text-blue-400 mb-2">{chunk.metadata.extraction_summary}</p>
                  )}
                </div>
                <button
                  onClick={() => handleDelete(chunk.id)}
                  className="text-gray-500 hover:text-red-400 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              <p className="text-gray-300 text-sm line-clamp-3">{chunk.content}</p>

              {chunk.metadata?.categories && chunk.metadata.categories.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {chunk.metadata.categories.map((cat: string, idx: number) => (
                    <span key={idx} className="px-2 py-0.5 bg-gray-700 rounded text-xs text-gray-400">
                      {cat}
                    </span>
                  ))}
                </div>
              )}

              <p className="text-xs text-gray-500 mt-2">
                {new Date(chunk.created_at).toLocaleString()}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
