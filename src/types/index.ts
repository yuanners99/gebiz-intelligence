export interface Tender {
  id: string;
  referenceNo: string;
  title: string;
  agency: string;
  publishedDate: string;
  closingDate: string;
  description: string;
  category: string;
  link: string;
}

export interface Analysis {
  tenderId: string;
  relevanceScore: number; // 0-100
  confidenceLevel: 'High' | 'Medium' | 'Low';
  reasoning: string;
  matchedTools: string[]; // IDs of tools that fit
  timestamp: number;
}

export interface Tool {
  id: string;
  name: string;
  description: string;
  capabilities: string[]; // AI-extracted keywords
  url?: string;
}

export interface AppSettings {
  ollamaUrl: string;
  ollamaModel: string;
}
