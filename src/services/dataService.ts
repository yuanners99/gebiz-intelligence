import { Tender, Tool } from '../types';
// Removed mock data fallback

const DATA_URL = '/data/opportunities.json';
const TOOLS_URL = '/data/tools.json';
const TOOLS_SAMPLE_URL = '/data/tools.sample.json';

export const triggerCrawl = async (): Promise<boolean> => {
  try {
    const res = await fetch('/api/crawl', { method: 'POST' });
    return res.ok;
  } catch {
    return false;
  }
};

export const fetchTenders = async (): Promise<Tender[]> => {
  try {
    const response = await fetch(DATA_URL);
    if (!response.ok) {
      throw new Error('Failed to fetch tenders');
    }
    const data = await response.json();
    
    if (Array.isArray(data)) {
      return data as Tender[];
    }
    return [];
  } catch (error) {
    console.error('Error fetching tenders:', error);
    return [];
  }
};

export const waitForTenders = async (timeoutMs = 20000, intervalMs = 1500): Promise<Tender[]> => {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const data = await fetchTenders();
      if (Array.isArray(data) && data.length > 0) {
        return data;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, intervalMs));
  }
  return [];
};

export const fetchTools = async (): Promise<Tool[]> => {
  try {
    // Try to fetch real tools first
    let response = await fetch(TOOLS_URL);
    
    if (!response.ok) {
      console.log('Real tools not found, falling back to sample tools');
      response = await fetch(TOOLS_SAMPLE_URL);
    }
    
    if (!response.ok) {
      throw new Error('Failed to fetch tools');
    }

    const data = await response.json();
    if (Array.isArray(data)) {
      return data as Tool[];
    }
    return [];
  } catch (error) {
    console.error('Error fetching tools:', error);
    return [];
  }
};
