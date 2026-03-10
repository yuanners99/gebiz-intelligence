import React, { useState, useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { Save, Server } from 'lucide-react';
import { AIProvider } from '../types';
import clsx from 'clsx';

const PROVIDERS: { id: AIProvider; label: string }[] = [
  { id: 'ollama', label: 'Ollama' },
  { id: 'openai', label: 'OpenAI' },
  { id: 'claude', label: 'Claude' },
];

export const Settings = () => {
  const { settings, updateSettings } = useAppStore();
  const [localSettings, setLocalSettings] = useState(settings);
  const [status, setStatus] = useState<'idle' | 'saved'>('idle');

  useEffect(() => { setLocalSettings(settings); }, [settings]);

  const handleSave = () => {
    updateSettings(localSettings);
    setStatus('saved');
    setTimeout(() => setStatus('idle'), 2000);
  };

  const set = (key: string, value: string) =>
    setLocalSettings(prev => ({ ...prev, [key]: value }));

  return (
    <div className="max-w-2xl space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white">Settings</h1>
        <p className="text-gray-400 mt-1">Configure the AI provider used to score tenders.</p>
      </div>

      <div className="bg-[#242424] border border-gray-800 rounded-xl p-8 space-y-6">
        <div className="flex items-center space-x-3 pb-4 border-b border-gray-800">
          <Server className="text-blue-500" />
          <h2 className="text-xl font-semibold text-white">AI Provider</h2>
        </div>

        {/* Provider selector */}
        <div className="grid grid-cols-3 gap-3">
          {PROVIDERS.map(p => (
            <button
              key={p.id}
              onClick={() => set('provider', p.id)}
              className={clsx(
                "p-4 rounded-lg border text-left transition-all",
                localSettings.provider === p.id
                  ? "border-blue-500 bg-blue-900/20"
                  : "border-gray-700 bg-[#1a1a1a] hover:border-gray-500"
              )}
            >
              <div className="font-semibold text-white text-sm">{p.label}</div>
            </button>
          ))}
        </div>

        {/* Ollama config */}
        {localSettings.provider === 'ollama' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Ollama URL</label>
              <input
                type="text"
                value={localSettings.ollamaUrl}
                onChange={e => set('ollamaUrl', e.target.value)}
                className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-blue-500"
                placeholder=""
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Model</label>
              <input
                type="text"
                value={localSettings.ollamaModel}
                onChange={e => set('ollamaModel', e.target.value)}
                className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        )}

        {/* OpenAI config */}
        {localSettings.provider === 'openai' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">API Key</label>
              <input
                type="password"
                value={localSettings.openaiApiKey}
                onChange={e => set('openaiApiKey', e.target.value)}
                className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-blue-500"
                placeholder="sk-..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Model</label>
              <input
                type="text"
                value={localSettings.openaiModel}
                onChange={e => set('openaiModel', e.target.value)}
                className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        )}

        {/* Claude config */}
        {localSettings.provider === 'claude' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">API Key</label>
              <input
                type="password"
                value={localSettings.claudeApiKey}
                onChange={e => set('claudeApiKey', e.target.value)}
                className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-blue-500"
                placeholder="sk-ant-..."
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-2">Model</label>
              <input
                type="text"
                value={localSettings.claudeModel}
                onChange={e => set('claudeModel', e.target.value)}
                className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg px-4 py-3 text-white focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        )}

        <div className="pt-2 flex justify-end">
          <button
            onClick={handleSave}
            className="flex items-center space-x-2 px-6 py-3 bg-blue-600 hover:bg-blue-500 rounded-lg text-white font-medium transition-colors"
          >
            <Save size={20} />
            <span>{status === 'saved' ? 'Saved!' : 'Save Settings'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
