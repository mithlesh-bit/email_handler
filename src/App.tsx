import { useState } from 'react';
import { Mail, Menu, X } from 'lucide-react';
import ChatInterface from './components/ChatInterface';
import EmailPanel from './components/EmailPanel';

function App() {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  const [showEmailPanel, setShowEmailPanel] = useState(false);

  return (
    <div className="flex h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950">
      {/* Main Content Area */}
      <div className="flex-1 flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-gray-900/95 to-gray-800/95 backdrop-blur-xl border-b border-gray-700/50 px-4 sm:px-6 py-4 flex items-center justify-between shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Mail className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">
              AI Email Assistant
            </h1>
          </div>
          <button
            onClick={() => setShowEmailPanel(true)}
            className="px-4 py-2 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white rounded-lg font-medium transition-all duration-300 flex items-center gap-2 shadow-lg shadow-blue-500/30 hover:shadow-blue-500/50 hover:scale-105"
          >
            <Mail className="w-4 h-4 sm:w-5 sm:h-5" />
            <span className="hidden sm:inline">Email Manager</span>
            <span className="sm:hidden">Emails</span>
          </button>
        </div>

        {/* Chat Interface */}
        <div className="flex-1 overflow-hidden">
          <ChatInterface supabaseUrl={supabaseUrl} supabaseAnonKey={supabaseAnonKey} />
        </div>
      </div>

      {/* Email Panel Modal */}
      {showEmailPanel && (
        <EmailPanel
          isOpen={showEmailPanel}
          onClose={() => setShowEmailPanel(false)}
          supabaseUrl={supabaseUrl}
          supabaseAnonKey={supabaseAnonKey}
        />
      )}
    </div>
  );
}

export default App;
