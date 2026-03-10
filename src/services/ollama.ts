import { AppSettings, Tool, Tender, Analysis } from '../types';

const buildPrompt = (tender: Tender, tools: Tool[]): string => {
  const systemPrompt = `You are a business development assistant. Analyze procurement tenders and determine if they are relevant to the company's capabilities.

Our Capabilities/Tools:
${tools.map(t => `- ${t.name}: ${t.description} (Keywords: ${t.capabilities.join(', ')})`).join('\n')}

Analyze the following tender and return ONLY a JSON object with:
1. relevanceScore: number 0-100
2. confidenceLevel: "High", "Medium", or "Low"
3. reasoning: brief explanation (max 3 sentences)
4. matchedTools: list of tool names from our capabilities that match`;

  const userPrompt = `Tender Title: ${tender.title}
Agency: ${tender.agency}
Description: ${tender.description}
Category: ${tender.category}`;

  return `${systemPrompt}\n\n${userPrompt}`;
};

export const analyzeTender = async (
  tender: Tender,
  tools: Tool[],
  settings: AppSettings
): Promise<Analysis> => {
  const prompt = buildPrompt(tender, tools);

  try {
    const response = await fetch('/api/analyze-tender', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        provider: settings.provider,
        prompt,
        ollamaUrl: settings.ollamaUrl,
        ollamaModel: settings.ollamaModel,
        openaiApiKey: settings.openaiApiKey,
        openaiModel: settings.openaiModel,
        claudeApiKey: settings.claudeApiKey,
        claudeModel: settings.claudeModel,
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.detail || response.statusText);
    }

    const data = await response.json();
    const result = JSON.parse(data.result);

    const matchedToolIds = result.matchedTools
      ? tools
          .filter(t =>
            result.matchedTools.some((name: string) =>
              name.toLowerCase().includes(t.name.toLowerCase())
            )
          )
          .map(t => t.id)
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
      reasoning: `Analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
      matchedTools: [],
      timestamp: Date.now(),
    };
  }
};
