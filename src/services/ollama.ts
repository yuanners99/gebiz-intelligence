import { AppSettings, Tool, Tender, Analysis } from '../types';

export const analyzeTender = async (
  tender: Tender,
  tools: Tool[],
  settings: AppSettings
): Promise<Analysis> => {
  const systemPrompt = `You are a business development assistant for a company specializing in Digital Forensics, OSINT, and AI Automation. 
  Your job is to analyze procurement tenders and determine if they are relevant to our company's capabilities.
  
  Our Capabilities/Tools:
  ${tools.map(t => `- ${t.name}: ${t.description} (Keywords: ${t.capabilities.join(', ')})`).join('\n')}
  
  Analyze the following tender and provide a JSON response with:
  1. relevanceScore: A number between 0-100.
  2. confidenceLevel: "High", "Medium", or "Low".
  3. reasoning: A brief explanation (max 3 sentences) of why it is relevant or not.
  4. matchedTools: A list of names of our tools that could be used for this tender.
  
  Return ONLY the JSON object.`;

  const userPrompt = `Tender Title: ${tender.title}
  Agency: ${tender.agency}
  Description: ${tender.description}
  Category: ${tender.category}`;

  try {
    const response = await fetch(`${settings.ollamaUrl}/api/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: settings.ollamaModel,
        prompt: `${systemPrompt}\n\n${userPrompt}`,
        stream: false,
        format: "json"
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama API Error: ${response.statusText}`);
    }

    const data = await response.json();
    const result = JSON.parse(data.response);

    // Map matched tool names back to IDs
    const matchedToolIds = result.matchedTools
      ? tools.filter(t => result.matchedTools.some((name: string) => name.toLowerCase().includes(t.name.toLowerCase()))).map(t => t.id)
      : [];

    return {
      tenderId: tender.id,
      relevanceScore: result.relevanceScore || 0,
      confidenceLevel: result.confidenceLevel || 'Low',
      reasoning: result.reasoning || 'No reasoning provided.',
      matchedTools: matchedToolIds,
      timestamp: Date.now(),
    };
  } catch (error) {
    console.error('Analysis failed:', error);
    return {
      tenderId: tender.id,
      relevanceScore: 0,
      confidenceLevel: 'Low',
      reasoning: 'Analysis failed due to API error. Please check Ollama connection.',
      matchedTools: [],
      timestamp: Date.now(),
    };
  }
};
