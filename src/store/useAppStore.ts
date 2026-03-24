import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { Tender, Tool, AppSettings, Analysis } from '../types';

interface AppState {
  tenders: Tender[];
  tools: Tool[];
  analyses: Record<string, Analysis>; // key is tenderId
  settings: AppSettings;
  
  setTenders: (tenders: Tender[]) => void;
  setTools: (tools: Tool[]) => void;
  addTool: (tool: Tool) => void;
  removeTool: (id: string) => void;
  updateTool: (tool: Tool) => void;
  addAnalysis: (analysis: Analysis) => void;
  updateSettings: (settings: Partial<AppSettings>) => void;
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      tenders: [],
      tools: [], // Initialize empty, will be loaded from file or persistence
      analyses: {},
      settings: {
        provider: 'ollama',
        ollamaUrl: 'http://10.9.12.11:11434',
        ollamaModel: 'llama3.1:8b',
        openaiApiKey: '',
        openaiModel: 'gpt-4o-mini',
        claudeApiKey: '',
        claudeModel: 'claude-haiku-4-5-20251001',
      },

      setTenders: (tenders) => set({ tenders }),
      setTools: (tools) => set({ tools }),
      addTool: (tool) => set((state) => ({ tools: [...state.tools, tool] })),
      removeTool: (id) => set((state) => ({ tools: state.tools.filter((t) => t.id !== id) })),
      updateTool: (tool) => set((state) => ({ tools: state.tools.map((t) => (t.id === tool.id ? tool : t)) })),
      addAnalysis: (analysis) => set((state) => ({ 
        analyses: { ...state.analyses, [analysis.tenderId]: analysis } 
      })),
      updateSettings: (newSettings) => set((state) => ({ 
        settings: { ...state.settings, ...newSettings } 
      })),
    }),
    {
      name: 'gebiz-intelligence-storage',
    }
  )
);
