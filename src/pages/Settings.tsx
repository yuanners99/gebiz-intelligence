import React, { useState, useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { Save, Server } from 'lucide-react';

export const Settings = () => {
  const { settings, updateSettings } = useAppStore();
  const [localSettings, setLocalSettings] = useState(settings);
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved'>('idle');

  useEffect(() => {
    setLocalSettings(settings);
  }, [settings]);

  const handleSave = () => {
    setStatus('saving');
    updateSettings(localSettings);
    setTimeout(() => setStatus('saved'), 500);
    setTimeout(() => setStatus('idle'), 2000);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">System Settings</h1>
        <p className="text-gray-400 mt-1">
          Configure your local LLM connection and application preferences.
        </p>
      </div>

      <div className="bg-[#242424] border border-gray-800 rounded-xl p-8 space-y-6">
        <div className="flex items-center space-x-3 mb-2 pb-4 border-b border-gray-800">
          <Server className="text-blue-500" />
          <h2 className="text-xl font-semibold text-white">Ollama Configuration</h2>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Ollama API URL
          </label>
          <input
            type="text"
            value={localSettings.ollamaUrl}
            onChange={(e) => setLocalSettings({ ...localSettings, ollamaUrl: e.target.value })}
            className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-blue-500 transition-colors"
            placeholder="http://localhost:11434"
          />
          <p className="mt-2 text-sm text-gray-500">
            The endpoint where your Ollama instance is running. Ensure CORS is enabled if running on a different machine.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Model Name
          </label>
          <input
            type="text"
            value={localSettings.ollamaModel}
            onChange={(e) => setLocalSettings({ ...localSettings, ollamaModel: e.target.value })}
            className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-blue-500 transition-colors"
            placeholder="llama3"
          />
          <p className="mt-2 text-sm text-gray-500">
            The model tag to use for analysis (e.g., 'llama3', 'mistral', 'gemma').
          </p>
        </div>

        <div className="pt-4 flex justify-end">
          <button
            onClick={handleSave}
            className="flex items-center space-x-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 rounded-lg text-white font-medium transition-colors"
          >
            <Save size={20} />
            <span>{status === 'saved' ? 'Settings Saved!' : 'Save Configuration'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
