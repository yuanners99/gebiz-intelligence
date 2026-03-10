import React, { useEffect, useState } from 'react';
import { useAppStore } from '../store/useAppStore';
import { fetchTenders } from '../services/dataService';
import { analyzeTender } from '../services/ollama';
import { Play, CheckCircle, AlertTriangle, ExternalLink, Calendar, Loader2, ChevronRight, Copy, Check, ChevronDown, ChevronUp } from 'lucide-react';
import clsx from 'clsx';

// Parse GeBIZ date strings like "19 Mar 2026 01:00 PM" or "19 Mar 2026"
const parseGeBizDate = (dateStr: string): Date | null => {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? null : d;
};

export const Dashboard = () => {
  const { tenders, setTenders, tools, settings, analyses, addAnalysis } = useAppStore();
  const [analyzing, setAnalyzing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [selectedTenderId, setSelectedTenderId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isLowScoreCollapsed, setIsLowScoreCollapsed] = useState(true);
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'month'>('all');

  const handleCopyTitle = (tender: any) => {
    navigator.clipboard.writeText(tender.title);
    setCopiedId(`title-${tender.id}`);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleOpenGeBiz = (tender: any) => {
    window.open(tender.link, "_blank");
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await fetchTenders();
      setTenders(data);
      if (data.length > 0 && !selectedTenderId) {
        setSelectedTenderId(data[0].id);
      }
    } catch (error) {
      console.error("Failed to load tenders", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tenders.length === 0) {
      loadData();
    }
  }, []);

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setProgress(0);
    
    let completed = 0;
    for (const tender of tenders) {
      const result = await analyzeTender(tender, tools, settings);
      addAnalysis(result);
      completed++;
      setProgress((completed / tenders.length) * 100);
    }
    setAnalyzing(false);
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return 'text-green-500';
    if (score >= 50) return 'text-yellow-500';
    return 'text-gray-500';
  };

  // Sort and Filter Tenders
  const sortedTenders = [...tenders]
    .filter(t => {
      if (dateFilter === 'all') return true;
      const date = parseGeBizDate(t.closingDate);
      if (!date) return true;
      const now = new Date();
      const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const endOfToday = new Date(startOfToday.getTime() + 86400000 - 1);
      if (dateFilter === 'today') return date >= startOfToday && date <= endOfToday;
      if (dateFilter === 'week') return date >= startOfToday && date <= new Date(startOfToday.getTime() + 7 * 86400000);
      if (dateFilter === 'month') return date >= startOfToday && date <= new Date(startOfToday.getTime() + 30 * 86400000);
      return true;
    })
    .sort((a, b) => {
      const scoreA = analyses[a.id]?.relevanceScore || 0;
      const scoreB = analyses[b.id]?.relevanceScore || 0;
      return scoreB - scoreA;
    });

  const scoredTenders = sortedTenders.filter(t => (analyses[t.id]?.relevanceScore || 0) > 0);
  const unscoredTenders = sortedTenders.filter(t => (analyses[t.id]?.relevanceScore || 0) === 0);

  const selectedTender = tenders.find(t => t.id === selectedTenderId);
  const selectedAnalysis = selectedTender ? analyses[selectedTender.id] : null;

  const TenderListItem = ({ tender, isSelected }: { tender: any, isSelected: boolean }) => {
    const analysis = analyses[tender.id];
    return (
      <div 
        onClick={() => setSelectedTenderId(tender.id)}
        className={clsx(
          "p-4 rounded-lg cursor-pointer transition-all border group",
          isSelected 
            ? "bg-blue-900/20 border-blue-500/50" 
            : "bg-[#2a2a2a] border-transparent hover:border-gray-700 hover:bg-[#333]"
        )}
      >
        <div className="flex flex-col gap-1">
          <div className="flex justify-between items-start gap-4">
            <h3 className="text-sm font-medium text-white line-clamp-2 leading-relaxed flex-1">
              {tender.title}
            </h3>
            {analysis ? (
              <span className={clsx("text-sm font-bold whitespace-nowrap", getScoreColor(analysis.relevanceScore))}>
                {analysis.relevanceScore}%
              </span>
            ) : (
              <span className="text-xs text-gray-600 whitespace-nowrap">--</span>
            )}
          </div>
          <p className="text-xs text-gray-400 truncate">{tender.agency}</p>
          {tender.category && (
            <p className="text-[11px] text-gray-500 truncate">{tender.category}</p>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="h-[calc(100vh-6rem)] flex flex-col">
      {/* Header */}
      <div className="flex justify-between items-center mb-6 flex-shrink-0">
        <div>
          <h1 className="text-3xl font-bold text-white">Opportunity Pipeline</h1>
          <p className="text-gray-400 mt-1">
            {sortedTenders.length}{dateFilter !== 'all' ? ` of ${tenders.length}` : ''} tenders • {Object.keys(analyses).length} analyzed
          </p>
        </div>
        
        <div className="flex space-x-3">
          <button
            onClick={handleAnalyze}
            disabled={analyzing}
            className={clsx(
              "flex items-center space-x-2 px-4 py-2 rounded-lg text-sm font-medium transition-all",
              analyzing 
                ? "bg-blue-900/50 text-blue-300 cursor-not-allowed" 
                : "bg-blue-600 hover:bg-blue-500 text-white"
            )}
          >
            {analyzing ? (
              <>
                <Loader2 size={16} className="animate-spin" />
                <span>Analyzing ({Math.round(progress)}%)...</span>
              </>
            ) : (
              <>
                <Play size={16} />
                <span>Run AI Analysis</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Content - Two Columns */}
      <div className="flex flex-1 gap-6 min-h-0">
        {/* Left Column: List (Wider) */}
        <div className="w-5/12 flex flex-col min-h-0 bg-[#242424] border border-gray-800 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-gray-800 bg-gray-900/50 space-y-3">
            <h2 className="text-sm font-medium text-gray-400 uppercase tracking-wider">Tender List</h2>
            <div className="flex gap-1.5">
              {(['all', 'today', 'week', 'month'] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setDateFilter(f)}
                  className={clsx(
                    "flex-1 text-xs py-1.5 rounded-md border transition-colors",
                    dateFilter === f
                      ? "bg-blue-600 border-blue-500 text-white"
                      : "bg-gray-800 border-gray-700 text-gray-400 hover:text-white hover:border-gray-500"
                  )}
                >
                  {f === 'all' ? 'All' : f === 'today' ? 'Today' : f === 'week' ? 'This Week' : 'This Month'}
                </button>
              ))}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {/* Scored Items */}
            {scoredTenders.length > 0 && (
              <div className="space-y-2 mb-4">
                {scoredTenders.map(tender => (
                  <TenderListItem 
                    key={tender.id} 
                    tender={tender} 
                    isSelected={selectedTenderId === tender.id} 
                  />
                ))}
              </div>
            )}

            {/* Unscored / Low Score Items */}
            {unscoredTenders.length > 0 && (
              <div className="border-t border-gray-800 pt-2">
                <button 
                  onClick={() => setIsLowScoreCollapsed(!isLowScoreCollapsed)}
                  className="w-full flex items-center justify-between p-2 text-xs text-gray-500 hover:text-gray-300 transition-colors uppercase tracking-wider font-medium"
                >
                  <span>Low Relevance / Not Scored ({unscoredTenders.length})</span>
                  {isLowScoreCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
                </button>
                
                {!isLowScoreCollapsed && (
                  <div className="space-y-2 mt-2">
                    {unscoredTenders.map(tender => (
                      <TenderListItem 
                        key={tender.id} 
                        tender={tender} 
                        isSelected={selectedTenderId === tender.id} 
                      />
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Detail */}
        <div className="flex-1 flex flex-col min-h-0 bg-[#242424] border border-gray-800 rounded-xl overflow-hidden">
          {selectedTender ? (
            <div className="flex flex-col h-full">
              {/* Detail Header */}
              <div className="p-6 border-b border-gray-800 bg-gray-900/50">
                {/* Meta Row */}
                <div className="flex items-center space-x-4 mb-4 text-sm text-gray-400">
                  <span className="flex items-center">
                    <Calendar size={14} className="mr-1.5" />
                    Published: {selectedTender.publishedDate}
                  </span>
                  <span className="flex items-center text-white">
                    <Calendar size={14} className="mr-1.5" />
                    Closing: {selectedTender.closingDate || 'N/A'}
                  </span>
                </div>

                {/* Title Row */}
                <div className="flex justify-between items-start gap-6">
                   <div className="flex-1">
                      <h2 className="text-2xl font-bold text-white mb-2 leading-tight">{selectedTender.title}</h2>
                      <p className="text-blue-400 font-medium text-lg">{selectedTender.agency}</p>
                      {selectedTender.category && (
                        <p className="text-sm text-gray-400 mt-1">{selectedTender.category}</p>
                      )}
                   </div>
                   
                   {/* Action Buttons */}
                   <div className="flex space-x-2 flex-shrink-0">
                      <button 
                        onClick={() => handleCopyTitle(selectedTender)}
                        className="p-2.5 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-lg transition-colors border border-gray-700"
                        title="Copy Listing Name"
                      >
                        {copiedId === `title-${selectedTender.id}` ? <Check size={20} className="text-green-500" /> : <Copy size={20} />}
                      </button>
                      <button
                        onClick={() => handleOpenGeBiz(selectedTender)}
                        className="p-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors shadow-lg shadow-blue-900/20"
                        title="Open on GeBIZ"
                      >
                        <ExternalLink size={20} />
                      </button>
                   </div>
                </div>
              </div>

              {/* Detail Content */}
              <div className="flex-1 overflow-y-auto p-6">
                 {/* Score & Reasoning Section */}
                 <div className="mb-8">
                    {selectedAnalysis ? (
                      <div className="bg-gray-900/30 border border-gray-800 rounded-xl p-8">
                        <div className="flex items-center space-x-6 mb-8">
                          <div className={clsx("text-7xl font-bold tracking-tighter", getScoreColor(selectedAnalysis.relevanceScore))}>
                            {selectedAnalysis.relevanceScore}%
                          </div>
                          <div>
                            <div className="text-lg font-bold text-gray-400 uppercase tracking-wide mb-1">Relevance Score</div>
                            <div className="flex items-center space-x-2">
                              {selectedAnalysis.confidenceLevel === 'High' && <CheckCircle className="text-green-500" size={20} />}
                              {selectedAnalysis.confidenceLevel === 'Medium' && <AlertTriangle className="text-yellow-500" size={20} />}
                              {selectedAnalysis.confidenceLevel === 'Low' && <AlertTriangle className="text-red-500" size={20} />}
                              <span className="text-lg text-white font-medium">{selectedAnalysis.confidenceLevel} Confidence</span>
                            </div>
                          </div>
                        </div>
                        
                        <div className="space-y-8">
                          <div>
                            <h4 className="text-base font-bold text-gray-300 uppercase mb-3">AI Reasoning</h4>
                            <p className="text-gray-300 leading-relaxed text-lg">{selectedAnalysis.reasoning}</p>
                          </div>
                          
                          {selectedAnalysis.matchedTools.length > 0 && (
                            <div>
                              <h4 className="text-base font-bold text-gray-300 uppercase mb-3">Matched Tools</h4>
                              <div className="flex flex-wrap gap-3">
                                {selectedAnalysis.matchedTools.map(toolId => {
                                  const tool = tools.find(t => t.id === toolId);
                                  return tool ? (
                                    <span key={toolId} className="px-4 py-2 bg-blue-900/20 text-blue-400 text-base rounded-lg border border-blue-900/40 flex items-center font-medium">
                                      <span className="mr-2">🔧</span> {tool.name}
                                    </span>
                                  ) : null;
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-gray-900/30 border border-gray-800 rounded-xl p-12 text-center">
                        <p className="text-gray-500 text-lg">Run AI Analysis to generate relevance score.</p>
                      </div>
                    )}
                 </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full text-gray-500">
              <div className="bg-gray-800 p-4 rounded-full mb-4">
                 <ChevronRight size={32} />
              </div>
              <p>Select a tender to view details</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
