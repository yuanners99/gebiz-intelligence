import React, { useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { Plus, Trash2, PenTool, Globe, Loader2, Link as LinkIcon, AlertCircle, X } from 'lucide-react';
import { Tool } from '../types';
import { v4 as uuidv4 } from 'uuid';
import clsx from 'clsx';

export const Tools = () => {
  const { tools, addTool, removeTool, settings } = useAppStore();
  const [isAdding, setIsAdding] = useState(false);
  const [importMode, setImportMode] = useState<'manual' | 'url'>('manual');
  const [urlInput, setUrlInput] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [newTool, setNewTool] = useState<Partial<Tool>>({
    name: '',
    description: '',
    capabilities: [],
  });
  const [capabilityInput, setCapabilityInput] = useState('');

  const API_BASE = '';

  const handleAnalyzeUrl = async () => {
    if (!urlInput.trim()) return;
    
    setAnalyzing(true);
    setError(null);
    
    try {
      const response = await fetch(`${API_BASE}/api/analyze-url`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: urlInput,
          ollama_url: settings.ollamaUrl,
          model: settings.ollamaModel
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ detail: response.statusText }));
        throw new Error(errorData.detail || 'Failed to analyze URL');
      }

      const data = await response.json();
      setNewTool({
        name: data.name,
        description: data.description,
        capabilities: data.capabilities,
        url: urlInput
      });
      setImportMode('manual'); // Switch to manual to review
    } catch (err: any) {
      setError(err.message || 'Failed to analyze URL. Please ensure the backend server is running and your AI provider is configured in Settings.');
      console.error(err);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAddTool = async () => {
    if (newTool.name && newTool.description) {
      const toolData: Tool = {
        id: uuidv4(),
        name: newTool.name,
        description: newTool.description,
        capabilities: newTool.capabilities || [],
        url: newTool.url,
      };

      // Optimistic update
      addTool(toolData);

      // Persist to backend
      try {
        await fetch(`${API_BASE}/api/tools`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(toolData)
        });
      } catch (err) {
        console.error("Failed to persist tool to backend", err);
        // Optional: Show error toast
      }

      setNewTool({ name: '', description: '', capabilities: [] });
      setIsAdding(false);
      setUrlInput('');
      setImportMode('manual');
    }
  };

  const handleDeleteTool = async (id: string) => {
    removeTool(id);
    try {
      await fetch(`${API_BASE}/api/tools/${id}`, { method: 'DELETE' });
    } catch (err) {
      console.error("Failed to delete tool from backend", err);
    }
  };

  const handleAddCapability = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && capabilityInput.trim()) {
      e.preventDefault();
      setNewTool(prev => ({
        ...prev,
        capabilities: [...(prev.capabilities || []), capabilityInput.trim()]
      }));
      setCapabilityInput('');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white">Company Tools</h1>
          <p className="text-gray-400 mt-1">
            Manage your product portfolio and capabilities for AI matching.
          </p>
        </div>
        <button
          onClick={() => setIsAdding(true)}
          className="flex items-center space-x-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-white font-medium"
        >
          <Plus size={18} />
          <span>Add Tool</span>
        </button>
      </div>

      {isAdding && (
        <div className="bg-[#242424] border border-gray-700 rounded-xl p-6 animate-in fade-in slide-in-from-top-4">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-lg font-semibold text-white">Add New Tool</h2>
            
            <div className="flex bg-[#1a1a1a] p-1 rounded-lg">
              <button
                onClick={() => setImportMode('manual')}
                className={clsx(
                  "px-3 py-1.5 text-sm font-medium rounded-md transition-all",
                  importMode === 'manual' ? "bg-gray-700 text-white shadow" : "text-gray-400 hover:text-white"
                )}
              >
                Manual Entry
              </button>
              <button
                onClick={() => setImportMode('url')}
                className={clsx(
                  "px-3 py-1.5 text-sm font-medium rounded-md transition-all flex items-center space-x-2",
                  importMode === 'url' ? "bg-gray-700 text-white shadow" : "text-gray-400 hover:text-white"
                )}
              >
                <Globe size={14} />
                <span>Import from URL</span>
              </button>
            </div>
          </div>

          {importMode === 'url' ? (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">Product Page URL</label>
                <div className="flex space-x-2">
                  <div className="relative flex-1">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                      <LinkIcon size={16} className="text-gray-500" />
                    </div>
                    <input
                      type="url"
                      value={urlInput}
                      onChange={(e) => setUrlInput(e.target.value)}
                      className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg pl-10 pr-4 py-2 text-white focus:outline-none focus:border-blue-500"
                      placeholder="https://your-company.com/products/cyber-sentinel"
                    />
                  </div>
                  <button
                    onClick={handleAnalyzeUrl}
                    disabled={analyzing || !urlInput}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg text-white font-medium flex items-center space-x-2"
                  >
                    {analyzing ? <Loader2 size={18} className="animate-spin" /> : <Globe size={18} />}
                    <span>Analyze</span>
                  </button>
                </div>
                <p className="text-xs text-gray-500 mt-2">
                  We'll scrape this page and use AI to extract the tool name, description, and capabilities.
                </p>
              </div>
              
              {error && (
                <div className="bg-red-900/20 border border-red-900/50 text-red-400 p-3 rounded-lg flex items-center space-x-2 text-sm">
                  <AlertCircle size={16} />
                  <span>{error}</span>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">Tool Name</label>
                <input
                  type="text"
                  value={newTool.name}
                  onChange={(e) => setNewTool({ ...newTool, name: e.target.value })}
                  className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-blue-500"
                  placeholder="e.g. CyberSentinel Pro"
                />
              </div>
              
              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">Description</label>
                <textarea
                  value={newTool.description}
                  onChange={(e) => setNewTool({ ...newTool, description: e.target.value })}
                  className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-blue-500 min-h-[100px]"
                  placeholder="Describe what the tool does and its primary use cases..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-400 mb-1">Capabilities (Keywords)</label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {newTool.capabilities?.map((cap, idx) => (
                    <span key={idx} className="bg-blue-900/30 text-blue-400 px-2 py-1 rounded text-sm border border-blue-900/50 flex items-center">
                      {cap}
                      <button 
                        onClick={() => setNewTool(prev => ({ ...prev, capabilities: prev.capabilities?.filter((_, i) => i !== idx) }))}
                        className="ml-2 hover:text-blue-200"
                      >
                        <X size={14} />
                      </button>
                    </span>
                  ))}
                </div>
                <input
                  type="text"
                  value={capabilityInput}
                  onChange={(e) => setCapabilityInput(e.target.value)}
                  onKeyDown={handleAddCapability}
                  className="w-full bg-[#1a1a1a] border border-gray-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-blue-500"
                  placeholder="Type a capability and press Enter (e.g. 'mobile forensics')"
                />
              </div>

              <div className="flex justify-end space-x-3 mt-4">
                <button
                  onClick={() => setIsAdding(false)}
                  className="px-4 py-2 text-gray-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  onClick={handleAddTool}
                  className="px-6 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg text-white font-medium"
                >
                  Save Tool
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {tools.map((tool) => (
          <div key={tool.id} className="bg-[#242424] border border-gray-800 rounded-xl p-6 hover:border-gray-700 transition-colors group">
            <div className="flex justify-between items-start mb-4">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-blue-900/20 rounded-lg text-blue-500">
                  <PenTool size={24} />
                </div>
                <h3 className="text-xl font-semibold text-white">{tool.name}</h3>
              </div>
              <button
                onClick={() => handleDeleteTool(tool.id)}
                className="text-gray-600 hover:text-red-500 transition-colors opacity-0 group-hover:opacity-100"
              >
                <Trash2 size={20} />
              </button>
            </div>
            
            <p className="text-gray-400 mb-4 h-12 line-clamp-2">
              {tool.description}
            </p>
            
            <div className="flex flex-wrap gap-2">
              {tool.capabilities.map((cap, idx) => (
                <span key={idx} className="text-xs bg-gray-800 text-gray-300 px-2 py-1 rounded">
                  {cap}
                </span>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
