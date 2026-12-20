import { useState, useEffect, useCallback } from 'react';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Bookmark,
  Copy,
  GitCompare,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  PlusSquare,
  Search,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { authFetch, logOut } from '../../lib/firebase.ts';
import type {
  ComparisonHistoryRecord,
  CriticMode,
  DashboardStats,
  IdeaDetailRecord,
  IdeaSummaryRecord,
  MultiCriticPanelResult,
  RefinementProposal,
  RefinementSuggestion,
} from '../../types/critiq.ts';
import { CRITIC_PROFILES } from '../../data/sampleReports.ts';
import { formatApiErrorMessage } from '../../utils/scoring.ts';
import { DashboardView } from './DashboardView.tsx';
import { NewCritiqueView } from './NewCritiqueView.tsx';
import { CritiqueReportView } from '../CritiqueReportView.tsx';
import { RefinementLabView } from './RefinementLabView.tsx';
import { MultiCriticPanelView } from './MultiCriticPanelView.tsx';
import { DevilsAdvocateView } from './DevilsAdvocateView.tsx';
import { CompareIdeasView } from './CompareIdeasView.tsx';

type StudioRoute = 'dashboard' | 'new' | 'history' | 'compare' | 'idea';
type IdeaTab = 'report' | 'refine' | 'panel' | 'challenge';

interface StudioShellProps {
  user: User;
  onGoLanding: () => void;
  onOpenLeaderboard: () => void;
}

export function StudioShell({ user, onGoLanding, onOpenLeaderboard }: StudioShellProps) {
  const [route, setRoute] = useState<StudioRoute>('dashboard');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [ideas, setIdeas] = useState<IdeaSummaryRecord[]>([]);
  const [loadingDashboard, setLoadingDashboard] = useState(true);
  const [globalError, setGlobalError] = useState<string | null>(null);

  // History filter
  const [historySearch, setHistorySearch] = useState('');
  const [historyFilter, setHistoryFilter] = useState<'all' | 'saved' | 'refined'>('all');

  // New critique submission
  const [submittingCritique, setSubmittingCritique] = useState(false);
  const [critiqueError, setCritiqueError] = useState<string | null>(null);

  // Active idea detail
  const [activeIdea, setActiveIdea] = useState<IdeaDetailRecord | null>(null);
  const [activeAnalysisId, setActiveAnalysisId] = useState<number | null>(null);
  const [ideaTab, setIdeaTab] = useState<IdeaTab>('report');
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // Refinement / Panel / DA state scoped to current idea
  const [proposal, setProposal] = useState<RefinementProposal | null>(null);
  const [retestError, setRetestError] = useState<string | null>(null);
  const [panelResult, setPanelResult] = useState<MultiCriticPanelResult | null>(null);

  // Comparisons
  const [comparisons, setComparisons] = useState<ComparisonHistoryRecord[]>([]);
  const [activeComparison, setActiveComparison] = useState<ComparisonHistoryRecord | null>(null);
  const [comparingIdeas, setComparingIdeas] = useState(false);
  const [compareError, setCompareError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoadingDashboard(true);
    setGlobalError(null);
    try {
      const res = await authFetch('/api/dashboard');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load dashboard.');
      setStats(data.stats);
      setIdeas(data.ideas);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Unable to reach the server.');
    } finally {
      setLoadingDashboard(false);
    }
  }, []);

  const loadComparisons = useCallback(async () => {
    try {
      const res = await authFetch('/api/comparisons');
      const data = await res.json();
      if (res.ok) {
        setComparisons(data.comparisons ?? []);
        if (!activeComparison && data.comparisons?.length > 0) {
          setActiveComparison(data.comparisons[0]);
        }
      }
    } catch {
      // Non-fatal
    }
  }, [activeComparison]);

  useEffect(() => {
    loadDashboard();
    loadComparisons();
  }, []);

  const openIdea = async (ideaId: number, tab: IdeaTab = 'report', targetAnalysisId?: number) => {
    setGlobalError(null);
    setRetestError(null);
    setProposal(null);
    setPanelResult(null);
    setIdeaTab(tab);
    setRoute('idea');
    setMobileNavOpen(false);
    try {
      const res = await authFetch(`/api/ideas/${ideaId}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load idea dossier.');
      const detail: IdeaDetailRecord = data.idea;
      setActiveIdea(detail);
      setActiveAnalysisId(targetAnalysisId ?? detail.analyses[0]?.id ?? null);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Failed to load idea.');
    }
  };

  const handleAnalyzeSubmit = async (payload: {
    title: string;
    description: string;
    category: string;
    targetAudience: string;
    budgetConstraints: string;
    supportingContext: string;
    criticMode: CriticMode;
    savageMode: boolean;
  }) => {
    setSubmittingCritique(true);
    setCritiqueError(null);
    try {
      const res = await authFetch('/api/ideas/analyze', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(formatApiErrorMessage(data));
      setActiveIdea(data.idea);
      setActiveAnalysisId(data.analysisId);
      setProposal(null);
      setPanelResult(null);
      setIdeaTab('report');
      setRoute('idea');
      loadDashboard();
    } catch (err) {
      setCritiqueError(err instanceof Error ? err.message : 'Analysis failed.');
    } finally {
      setSubmittingCritique(false);
    }
  };

  const handleToggleSave = async () => {
    if (!activeIdea) return;
    const next = !activeIdea.isSaved;
    try {
      const res = await authFetch(`/api/ideas/${activeIdea.id}/save`, {
        method: 'PATCH',
        body: JSON.stringify({ isSaved: next }),
      });
      if (res.ok) {
        setActiveIdea({ ...activeIdea, isSaved: next });
        setIdeas((prev) => prev.map((i) => (i.id === activeIdea.id ? { ...i, isSaved: next } : i)));
      }
    } catch {
      setGlobalError('Could not update saved state.');
    }
  };

  const handleTogglePublish = async (analysisId: number, nextIsPublic: boolean) => {
    if (!activeIdea) return;
    setGlobalError(null);
    try {
      const res = await authFetch(`/api/analyses/${analysisId}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ isPublic: nextIsPublic }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(formatApiErrorMessage(data));
      setActiveIdea({
        ...activeIdea,
        analyses: activeIdea.analyses.map((a) =>
          a.id === analysisId
            ? { ...a, isPublic: data.isPublic, publishedAt: data.publishedAt }
            : a,
        ),
      });
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Failed to update Hall of Shame status.');
    }
  };

  const handleDuplicateIdea = async (ideaId: number) => {
    try {
      const res = await authFetch(`/api/ideas/${ideaId}/duplicate`, { method: 'POST' });
      if (res.ok) {
        await loadDashboard();
      }
    } catch {
      setGlobalError('Failed to duplicate idea.');
    }
  };

  const handleDeleteIdea = async (ideaId: number) => {
    try {
      const res = await authFetch(`/api/ideas/${ideaId}`, { method: 'DELETE' });
      if (res.ok) {
        if (activeIdea?.id === ideaId) {
          setActiveIdea(null);
          setRoute('dashboard');
        }
        await loadDashboard();
      }
    } catch {
      setGlobalError('Failed to delete idea.');
    }
  };

  const handleGenerateProposal = async () => {
    if (!activeIdea || !activeAnalysisId) return;
    const active = activeIdea.analyses.find((a) => a.id === activeAnalysisId);
    setActionLoading('refine');
    setGlobalError(null);
    setIdeaTab('refine');
    try {
      const res = await authFetch(`/api/ideas/${activeIdea.id}/refine`, {
        method: 'POST',
        body: JSON.stringify({
          analysisId: activeAnalysisId,
          savageMode: active?.savageMode ?? false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to build refinement proposal.');
      setProposal(data.proposal);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Refinement failed.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRetest = async (params: {
    parentAnalysisId: number;
    title: string;
    description: string;
    targetAudience: string;
    changeSummary: string;
    appliedSuggestions: RefinementSuggestion[];
  }) => {
    if (!activeIdea) return;
    setActionLoading('retest');
    setRetestError(null);
    setGlobalError(null);
    try {
      const res = await authFetch(`/api/ideas/${activeIdea.id}/retest`, {
        method: 'POST',
        body: JSON.stringify(params),
      });
      const data = await res.json();
      if (!res.ok) {
        const message = formatApiErrorMessage(data);
        setRetestError(message);
        setGlobalError(message);
        return;
      }
      setActiveIdea(data.idea);
      setActiveAnalysisId(data.analysisId);
      setProposal(null);
      setRetestError(null);
      loadDashboard();
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Re-test failed.';
      setRetestError(message);
      setGlobalError(message);
    } finally {
      setActionLoading(null);
    }
  };

  const handleRunMultiCritic = async () => {
    if (!activeIdea) return;
    const active = activeIdea.analyses.find((a) => a.id === activeAnalysisId);
    setActionLoading('panel');
    setGlobalError(null);
    setIdeaTab('panel');
    try {
      const res = await authFetch(`/api/ideas/${activeIdea.id}/multi-critic`, {
        method: 'POST',
        body: JSON.stringify({
          versionId: active?.versionId,
          savageMode: active?.savageMode ?? false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to run Multi-Critic committee.');
      setPanelResult(data.panel);
      setActiveIdea(data.idea);
      loadDashboard();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Multi-Critic panel failed.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleGenerateDevilsAdvocate = async () => {
    if (!activeIdea) return;
    const active = activeIdea.analyses.find((a) => a.id === activeAnalysisId);
    setActionLoading('da');
    setGlobalError(null);
    setIdeaTab('challenge');
    try {
      const res = await authFetch(`/api/ideas/${activeIdea.id}/devils-advocate`, {
        method: 'POST',
        body: JSON.stringify({
          analysisId: active?.id,
          savageMode: active?.savageMode ?? false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to start Devil\'s Advocate.');
      setActiveIdea({
        ...activeIdea,
        devilsAdvocateSessions: [data.session, ...activeIdea.devilsAdvocateSessions],
      });
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Devil\'s Advocate failed.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleEvaluateDa = async (sessionId: number, answers: Record<string, string>) => {
    if (!activeIdea) return;
    const active = activeIdea.analyses.find((a) => a.id === activeAnalysisId);
    setActionLoading('da-eval');
    setGlobalError(null);
    try {
      const res = await authFetch(
        `/api/ideas/${activeIdea.id}/devils-advocate/${sessionId}/evaluate`,
        {
          method: 'POST',
          body: JSON.stringify({
            answers,
            savageMode: active?.savageMode ?? false,
          }),
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to evaluate defense.');
      setActiveIdea({
        ...activeIdea,
        devilsAdvocateSessions: activeIdea.devilsAdvocateSessions.map((s) =>
          s.id === sessionId ? data.session : s,
        ),
      });
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Evaluation failed.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRealityFollowup = async (answers: Record<string, string>) => {
    if (!activeIdea || !activeAnalysisId) return;
    const active = activeIdea.analyses.find((a) => a.id === activeAnalysisId);
    setActionLoading('reality');
    setGlobalError(null);
    try {
      const res = await authFetch(`/api/ideas/${activeIdea.id}/reality-followup`, {
        method: 'POST',
        body: JSON.stringify({
          analysisId: activeAnalysisId,
          answers,
          savageMode: active?.savageMode ?? false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to re-evaluate with context.');
      setActiveIdea(data.idea);
      setActiveAnalysisId(data.analysisId);
      setIdeaTab('report');
      loadDashboard();
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Follow-up evaluation failed.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCompareSubmit = async (payload: {
    ideaATitle: string;
    ideaADescription: string;
    ideaBTitle: string;
    ideaBDescription: string;
    savageMode: boolean;
  }) => {
    setComparingIdeas(true);
    setCompareError(null);
    try {
      const res = await authFetch('/api/comparisons', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Comparison failed.');
      setActiveComparison(data.comparison);
      setComparisons((prev) => [data.comparison, ...prev]);
      loadDashboard();
    } catch (err) {
      setCompareError(err instanceof Error ? err.message : 'Comparison failed.');
    } finally {
      setComparingIdeas(false);
    }
  };

  const navItems: { id: StudioRoute; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'new', label: 'New Critique', icon: PlusSquare },
    { id: 'compare', label: 'Compare Ideas', icon: GitCompare },
    { id: 'history', label: 'History', icon: History },
  ];

  const activeAnalysis =
    activeIdea?.analyses.find((a) => a.id === activeAnalysisId) ?? activeIdea?.analyses[0] ?? null;

  const filteredHistory = ideas.filter((item) => {
    if (historyFilter === 'saved' && !item.isSaved) return false;
    if (historyFilter === 'refined' && item.currentVersion <= 1) return false;
    if (
      historySearch.trim() &&
      !item.title.toLowerCase().includes(historySearch.toLowerCase()) &&
      !item.category.toLowerCase().includes(historySearch.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const handleSignOut = async () => {
    await logOut();
    onGoLanding();
  };

  const sidebarContent = (
    <div className="h-full flex flex-col justify-between bg-[#0B0D12] border-r border-white/[0.08]">
      <div>
        <div className="h-16 px-5 border-b border-white/[0.08] flex items-center justify-between">
          <button
            type="button"
            onClick={onGoLanding}
            className="font-display text-lg font-extrabold tracking-tight text-white cursor-pointer"
          >
            CRITIQ<span className="text-[#FF2E4C]">.</span>AI
          </button>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileNavOpen(false)}
            className="lg:hidden p-1 text-[#A1A8B8] hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="p-3 space-y-1" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setRoute(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#141824] text-white'
                    : 'text-[#8A92A6] hover:text-white hover:bg-white/[0.03]'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#FF2E4C]' : 'text-[#6C7385]'}`} />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}

          <div className="pt-2 mt-2 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={() => {
                setMobileNavOpen(false);
                onOpenLeaderboard();
              }}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium text-[#8A92A6] hover:text-[#FF2851] hover:bg-white/[0.03] transition-colors cursor-pointer"
            >
              <Trophy className="w-4 h-4 text-[#FF2851]" />
              <span className="whitespace-nowrap">Hall of Shame</span>
            </button>
          </div>
        </nav>
      </div>

      <div className="p-4 border-t border-white/[0.08] space-y-3">
        <div className="flex items-center gap-3 min-w-0">
          {user.photoURL ? (
            <img
              src={user.photoURL}
              alt=""
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover shrink-0 border border-white/10"
            />
          ) : (
            <div className="w-8 h-8 rounded-full bg-[#1C202E] flex items-center justify-center text-xs font-bold text-white shrink-0">
              {(user.displayName || user.email || 'U').charAt(0).toUpperCase()}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-xs font-medium text-white truncate">
              {user.displayName || 'Strategist'}
            </p>
            <p className="text-[11px] text-[#6C7385] truncate">{user.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="w-full flex items-center gap-2 px-3 py-2 text-xs text-[#8A92A6] hover:text-white border border-white/[0.08] hover:border-white/[0.16] transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#08090D] text-[#F4F6FA] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Close overlay"
            className="flex-1 bg-black/70"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 border-b border-white/[0.08] bg-[#08090D]/90 backdrop-blur-md px-5 lg:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 text-[#A1A8B8] hover:text-white"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-xs text-[#8A92A6] min-w-0">
              <button
                type="button"
                onClick={() => setRoute('dashboard')}
                className="hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                Workspace
              </button>
              <span aria-hidden="true">/</span>
              <span className="text-[#F4F6FA] font-medium truncate">
                {route === 'dashboard' && 'Dashboard'}
                {route === 'new' && 'New Critique'}
                {route === 'compare' && 'Idea Comparison'}
                {route === 'history' && 'Analysis History'}
                {route === 'idea' && (activeIdea?.title || 'Dossier')}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setRoute('new')}
            className="px-4 py-2 bg-[#FF2E4C] hover:bg-[#E02641] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            New Stress Test
          </button>
        </header>

        <main className="flex-1 px-5 lg:px-10 py-8 max-w-[1320px] w-full mx-auto">
          {globalError && (
            <div className="mb-6 border border-[#FF2E4C]/45 bg-[#FF2E4C]/10 px-4 py-3 text-xs text-[#FFD1D8] flex items-center justify-between gap-4">
              <span>{globalError}</span>
              <button
                type="button"
                onClick={() => setGlobalError(null)}
                className="text-white hover:underline shrink-0 cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {route === 'dashboard' && (
            <DashboardView
              stats={stats}
              ideas={ideas}
              loading={loadingDashboard}
              onNewCritique={() => setRoute('new')}
              onOpenIdea={(id) => openIdea(id)}
              onOpenHistory={() => setRoute('history')}
              onDuplicateIdea={handleDuplicateIdea}
              onDeleteIdea={handleDeleteIdea}
            />
          )}

          {route === 'new' && (
            <NewCritiqueView
              onSubmit={handleAnalyzeSubmit}
              submitting={submittingCritique}
              error={critiqueError}
            />
          )}

          {route === 'compare' && (
            <CompareIdeasView
              history={comparisons}
              activeComparison={activeComparison}
              submitting={comparingIdeas}
              error={compareError}
              onCompare={handleCompareSubmit}
              onSelectHistory={(c) => setActiveComparison(c)}
            />
          )}

          {route === 'history' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl md:text-3xl font-bold text-white">
                    Analysis History
                  </h1>
                  <p className="text-sm text-[#A1A8B8] mt-1">
                    Revisit, duplicate, filter, and continue refining any past concept.
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 bg-[#0D0F15] border border-white/[0.08]">
                  {(['all', 'saved', 'refined'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setHistoryFilter(f)}
                      className={`px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                        historyFilter === f
                          ? 'bg-[#191D2B] text-white'
                          : 'text-[#8A92A6] hover:text-white'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#6C7385] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  placeholder="Search by idea title or category..."
                  className="w-full pl-11 pr-4 py-3 bg-[#0D0F15] border border-white/[0.08] focus:border-[#FF2E4C] focus:outline-none text-sm text-white placeholder:text-[#5B6275]"
                />
              </div>

              <div className="border border-white/[0.08] bg-[#0D0F15] divide-y divide-white/[0.07]">
                {filteredHistory.length === 0 ? (
                  <p className="p-10 text-center text-sm text-[#8A92A6]">
                    No matching ideas found.
                  </p>
                ) : (
                  filteredHistory.map((item) => {
                    const critic = item.latestCriticMode
                      ? CRITIC_PROFILES[item.latestCriticMode]
                      : null;
                    return (
                      <div
                        key={item.id}
                        className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-white/[0.02]"
                      >
                        <button
                          type="button"
                          onClick={() => openIdea(item.id)}
                          className="text-left flex-1 min-w-0 cursor-pointer"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-sm font-semibold text-white truncate">
                              {item.title}
                            </span>
                            {item.isSaved && (
                              <Bookmark className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" />
                            )}
                          </div>
                          <p className="text-xs text-[#8A92A6] mt-1">
                            {item.category} · v{item.currentVersion} · {item.analysisCount}{' '}
                            {item.analysisCount === 1 ? 'report' : 'reports'}
                            {critic ? ` · ${critic.name}` : ''} ·{' '}
                            {new Date(item.updatedAt).toLocaleDateString()}
                          </p>
                        </button>

                        <div className="flex items-center gap-4 shrink-0">
                          <span className="font-mono-tabular text-lg font-bold text-white">
                            {item.latestScore ?? '—'}
                          </span>
                          <button
                            type="button"
                            aria-label={`Duplicate ${item.title}`}
                            onClick={() => handleDuplicateIdea(item.id)}
                            className="p-1.5 text-[#6C7385] hover:text-white cursor-pointer"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${item.title}`}
                            onClick={() => handleDeleteIdea(item.id)}
                            className="p-1.5 text-[#6C7385] hover:text-[#FF2E4C] cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {route === 'idea' && (
            <div className="space-y-6">
              {!activeIdea || !activeAnalysis ? (
                <div className="p-12 border border-white/[0.08] bg-[#0D0F15] text-center space-y-4">
                  <p className="text-sm text-[#A1A8B8]">Loading dossier...</p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <button
                      type="button"
                      onClick={() => setRoute('dashboard')}
                      className="inline-flex items-center gap-1.5 text-xs text-[#A1A8B8] hover:text-white cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Back to Dashboard
                    </button>

                    {/* Workspace Tabs */}
                    <div
                      role="tablist"
                      aria-label="Idea dossier sections"
                      className="flex items-center gap-1 p-1 bg-[#0D0F15] border border-white/[0.08] overflow-x-auto max-w-full"
                    >
                      {(
                        [
                          { id: 'report', label: 'Critique Report' },
                          { id: 'refine', label: `Refinement (v${activeIdea.currentVersion})` },
                          { id: 'panel', label: 'Multi-Critic' },
                          { id: 'challenge', label: "Devil's Advocate" },
                        ] as const
                      ).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={ideaTab === tab.id}
                          onClick={() => setIdeaTab(tab.id)}
                          className={`px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                            ideaTab === tab.id
                              ? 'bg-[#1A1F2E] text-white'
                              : 'text-[#8A92A6] hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {ideaTab === 'report' && (
                    <CritiqueReportView
                      title={
                        activeIdea.versions.find((v) => v.id === activeAnalysis.versionId)?.title ??
                        activeIdea.title
                      }
                      category={activeIdea.category}
                      versionNumber={activeAnalysis.versionNumber}
                      criticMode={activeAnalysis.criticMode}
                      savageMode={activeAnalysis.savageMode}
                      report={activeAnalysis.report}
                      createdAt={activeAnalysis.createdAt}
                      analysisId={activeAnalysis.id}
                      isSaved={activeIdea.isSaved}
                      isPublic={Boolean(activeAnalysis.isPublic)}
                      onRefine={handleGenerateProposal}
                      onRunMultiCritic={handleRunMultiCritic}
                      onRunDevilsAdvocate={handleGenerateDevilsAdvocate}
                      onToggleSave={handleToggleSave}
                      onTogglePublish={handleTogglePublish}
                      onStartRealityCheck={() => setIdeaTab('challenge')}
                      actionLoading={actionLoading}
                    />
                  )}

                  {ideaTab === 'refine' && (
                    <RefinementLabView
                      idea={activeIdea}
                      activeAnalysis={activeAnalysis}
                      proposal={proposal}
                      loadingProposal={actionLoading === 'refine'}
                      retesting={actionLoading === 'retest'}
                      retestError={retestError}
                      onGenerateProposal={handleGenerateProposal}
                      onRetest={handleRetest}
                      onSelectVersion={(id) => setActiveAnalysisId(id)}
                    />
                  )}

                  {ideaTab === 'panel' && (
                    <MultiCriticPanelView
                      panelResult={panelResult}
                      existingAnalyses={activeIdea.analyses}
                      running={actionLoading === 'panel'}
                      onRunPanel={handleRunMultiCritic}
                      onInspectAnalysis={(id) => {
                        setActiveAnalysisId(id);
                        setIdeaTab('report');
                      }}
                    />
                  )}

                  {ideaTab === 'challenge' && (
                    <DevilsAdvocateView
                      activeAnalysis={activeAnalysis}
                      session={activeIdea.devilsAdvocateSessions[0] ?? null}
                      generating={actionLoading === 'da'}
                      evaluating={actionLoading === 'da-eval'}
                      submittingReality={actionLoading === 'reality'}
                      onGenerateChallenge={handleGenerateDevilsAdvocate}
                      onEvaluateAnswers={handleEvaluateDa}
                      onSubmitRealityAnswers={handleRealityFollowup}
                    />
                  )}
                </>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
