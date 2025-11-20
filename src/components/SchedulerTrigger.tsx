import { useState } from 'react';
import { Play, Loader2, CheckCircle2, XCircle, RefreshCw } from 'lucide-react';

interface SchedulerTriggerProps {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export default function SchedulerTrigger({ supabaseUrl, supabaseAnonKey }: SchedulerTriggerProps) {
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState('');

  const triggerScheduler = async () => {
    setRunning(true);
    setError('');
    setResult(null);

    try {
      const response = await fetch(`${supabaseUrl}/functions/v1/email-scheduler-worker`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${supabaseAnonKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({})
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Failed to trigger scheduler');
      }

      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to trigger scheduler');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="bg-gradient-to-br from-gray-900 to-gray-800 rounded-xl border border-gray-700 p-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-lg font-semibold text-white mb-1">Scheduler Trigger</h3>
          <p className="text-sm text-gray-400">Manually process scheduled emails</p>
        </div>
        <button
          onClick={triggerScheduler}
          disabled={running}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-700 text-white rounded-lg font-medium transition-colors"
        >
          {running ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              Run Now
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-4 mb-4">
          <div className="flex items-start gap-2">
            <XCircle className="w-5 h-5 text-red-400 flex-shrink-0 mt-0.5" />
            <p className="text-red-400 text-sm">{error}</p>
          </div>
        </div>
      )}

      {result && (
        <div className="bg-green-500/10 border border-green-500/20 rounded-lg p-4">
          <div className="flex items-start gap-2 mb-3">
            <CheckCircle2 className="w-5 h-5 text-green-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-green-400 font-medium">{result.message}</p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3 mt-3">
            <div className="bg-gray-800/50 rounded-lg p-3">
              <p className="text-xs text-gray-400 mb-1">Processed</p>
              <p className="text-2xl font-bold text-white">{result.total || 0}</p>
            </div>
            <div className="bg-gray-800/50 rounded-lg p-3">
              <p className="text-xs text-gray-400 mb-1">Sent</p>
              <p className="text-2xl font-bold text-green-400">{result.sent || 0}</p>
            </div>
            <div className="bg-gray-800/50 rounded-lg p-3">
              <p className="text-xs text-gray-400 mb-1">Failed</p>
              <p className="text-2xl font-bold text-red-400">{result.failed || 0}</p>
            </div>
          </div>
        </div>
      )}

      <div className="mt-4 p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg">
        <p className="text-sm text-blue-400 mb-2">
          <strong>Note:</strong> This manually triggers the scheduler. In production, set up a cron job to run this automatically every minute.
        </p>
        <p className="text-xs text-gray-400">
          Click "Run Now" to process any emails that are due to be sent.
        </p>
      </div>
    </div>
  );
}
