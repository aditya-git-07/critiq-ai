import { ArrowRight, Bookmark, Copy, Plus, Trash2 } from 'lucide-react';
import type { DashboardStats, IdeaSummaryRecord } from '../../types/critiq.ts';
import { CRITIC_PROFILES } from '../../data/sampleReports.ts';

interface DashboardViewProps {
  stats: DashboardStats | null;
  ideas: IdeaSummaryRecord[];
  loading: boolean;
  onNewCritique: () => void;
  onOpenIdea: (ideaId: number) => void;
  onOpenHistory: () => void;
  onDuplicateIdea: (ideaId: number) => void;
  onDeleteIdea: (ideaId: number) => void;
}

export function DashboardView({
  stats,
  ideas,
  loading,
  onNewCritique,
  onOpenIdea,
  onOpenHistory,
  onDuplicateIdea,
  onDeleteIdea,
}: DashboardViewProps) {
  const recentIdeas = ideas.slice(0, 6);
  const savedIdeas = ideas.filter((i) => i.isSaved).slice(0, 4);

  if (loading && !stats) {
    return (
      <div className="space-y-8 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="h-28 bg-[#0D0F15] border border-white/[0.06]" />
          ))}
        </div>
        <div className="h-72 bg-[#0D0F15] border border-white/[0.06]" />
      </div>
    );
  }

  return (
    <div className="space-y-10">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-white tracking-tight">
            Intelligence Dashboard
          </h1>
          <p className="text-sm text-[#A1A8B8] mt-1">
            Track idea strength across iterations, unresolved risks, and recent critiques.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewCritique}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FF2E4C] hover:bg-[#E02641] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Stress Test
        </button>
      </div>

      {/* KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-white/[0.08] border border-white/[0.08]">
        <div className="bg-[#0D0F15] p-6">
          <p className="text-xs text-[#8A92A6]">Total Ideas Analyzed</p>
          <p className="font-mono-tabular text-3xl font-bold text-white mt-2">
            {stats?.totalIdeasAnalyzed ?? 0}
          </p>
          <p className="text-xs text-[#6C7385] mt-1">{savedIdeas.length} saved for follow-up</p>
        </div>

        <div className="bg-[#0D0F15] p-6">
          <p className="text-xs text-[#8A92A6]">Average Idea Strength</p>
          <p className="font-mono-tabular text-3xl font-bold text-white mt-2">
            {stats && stats.totalIdeasAnalyzed > 0 ? `${stats.averageIdeaStrength}` : '—'}
            {stats && stats.totalIdeasAnalyzed > 0 && (
              <span className="text-sm font-normal text-[#6C7385]"> / 100</span>
            )}
          </p>
          <p className="text-xs text-[#6C7385] mt-1">Across latest analyzed versions</p>
        </div>

        <div className="bg-[#0D0F15] p-6">
          <p className="text-xs text-[#8A92A6]">Ideas Refined</p>
          <p className="font-mono-tabular text-3xl font-bold text-[#7C6AF6] mt-2">
            {stats?.ideasRefined ?? 0}
          </p>
          <p className="text-xs text-[#6C7385] mt-1">Moved past Version 1</p>
        </div>

        <div className="bg-[#0D0F15] p-6">
          <p className="text-xs text-[#8A92A6]">Biggest Improvement</p>
          {stats?.biggestImprovement ? (
            <>
              <p className="font-mono-tabular text-3xl font-bold text-[#3B82F6] mt-2">
                +{stats.biggestImprovement.delta}
              </p>
              <button
                type="button"
                onClick={() => onOpenIdea(stats.biggestImprovement!.ideaId)}
                className="text-xs text-[#A1A8B8] hover:text-white mt-1 truncate block max-w-full cursor-pointer"
              >
                {stats.biggestImprovement.title} ({stats.biggestImprovement.fromScore} →{' '}
                {stats.biggestImprovement.toScore})
              </button>
            </>
          ) : (
            <>
              <p className="font-mono-tabular text-3xl font-bold text-[#6C7385] mt-2">—</p>
              <p className="text-xs text-[#6C7385] mt-1">Refine an idea to track deltas</p>
            </>
          )}
        </div>
      </section>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Recent Analyses */}
        <section className="lg:col-span-8 border border-white/[0.08] bg-[#0D0F15]">
          <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-white">Recent Analyses</h2>
            {ideas.length > 0 && (
              <button
                type="button"
                onClick={onOpenHistory}
                className="text-xs text-[#A1A8B8] hover:text-white inline-flex items-center gap-1 cursor-pointer"
              >
                View all ({ideas.length})
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {recentIdeas.length === 0 ? (
            <div className="p-10 text-center space-y-4">
              <p className="font-display text-lg font-semibold text-white">
                No ideas stress-tested yet.
              </p>
              <p className="text-sm text-[#A1A8B8] max-w-md mx-auto">
                Submit a startup concept, product feature, research thesis, or strategic decision to expose its blind spots and generate your first dossier.
              </p>
              <button
                type="button"
                onClick={onNewCritique}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FF2E4C] hover:bg-[#E02641] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Submit First Idea
              </button>
            </div>
          ) : (
            <div className="divide-y divide-white/[0.07]">
              {recentIdeas.map((idea) => {
                const critic = idea.latestCriticMode ? CRITIC_PROFILES[idea.latestCriticMode] : null;
                const score = idea.latestScore;
                const scoreColor =
                  score === null
                    ? '#6C7385'
                    : score >= 75
                    ? '#3B82F6'
                    : score >= 58
                    ? '#7C6AF6'
                    : '#FF2E4C';

                return (
                  <div
                    key={idea.id}
                    className="px-6 py-4 flex items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenIdea(idea.id)}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-sm font-semibold text-[#F4F6FA] truncate">
                          {idea.title}
                        </span>
                        {idea.isSaved && (
                          <Bookmark className="w-3.5 h-3.5 text-[#3B82F6] shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-[#8A92A6] mt-1 truncate">
                        {idea.category} · v{idea.currentVersion}
                        {critic ? ` · ${critic.name}` : ''}
                        {idea.latestSavageMode ? ' · Savage' : ''} ·{' '}
                        {new Date(idea.updatedAt).toLocaleDateString()}
                      </p>
                    </button>

                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right font-mono-tabular">
                        <p className="text-lg font-bold leading-none" style={{ color: scoreColor }}>
                          {score ?? '—'}
                        </p>
                        {idea.initialScore !== null &&
                          score !== null &&
                          idea.currentVersion > 1 &&
                          score !== idea.initialScore && (
                            <p
                              className={`text-[11px] mt-0.5 ${
                                score > idea.initialScore ? 'text-[#60A5FA]' : 'text-[#FF2E4C]'
                              }`}
                            >
                              {score > idea.initialScore ? `+${score - idea.initialScore}` : score - idea.initialScore}
                            </p>
                          )}
                      </div>

                      <div className="hidden sm:flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Duplicate ${idea.title}`}
                          onClick={() => onDuplicateIdea(idea.id)}
                          className="p-1.5 text-[#6C7385] hover:text-white transition-colors cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${idea.title}`}
                          onClick={() => onDeleteIdea(idea.id)}
                          className="p-1.5 text-[#6C7385] hover:text-[#FF2E4C] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Activity Timeline & Saved Ideas */}
        <aside className="lg:col-span-4 space-y-6">
          <div className="border border-white/[0.08] bg-[#0D0F15] p-6">
            <h2 className="font-display text-base font-semibold text-white mb-4">
              Activity Timeline
            </h2>
            {!stats || stats.activityTimeline.length === 0 ? (
              <p className="text-xs text-[#6C7385] leading-relaxed">
                Your critique runs, version re-tests, and comparisons will appear here chronologically.
              </p>
            ) : (
              <ol className="space-y-4 border-l border-white/[0.1] pl-4">
                {stats.activityTimeline.slice(0, 7).map((event) => (
                  <li key={event.id} className="relative">
                    <span
                      className={`absolute -left-[20.5px] top-1.5 w-2 h-2 rounded-full ${
                        event.type === 'retest'
                          ? 'bg-[#3B82F6]'
                          : event.type === 'comparison'
                          ? 'bg-[#7C6AF6]'
                          : 'bg-[#FF2E4C]'
                      }`}
                    />
                    <div className="space-y-0.5">
                      {event.ideaId ? (
                        <button
                          type="button"
                          onClick={() => onOpenIdea(event.ideaId!)}
                          className="text-xs font-medium text-[#F4F6FA] hover:text-white text-left leading-snug cursor-pointer"
                        >
                          {event.title}
                        </button>
                      ) : (
                        <p className="text-xs font-medium text-[#F4F6FA] leading-snug">
                          {event.title}
                        </p>
                      )}
                      <p className="text-[11px] text-[#8A92A6] font-mono-tabular">
                        {event.subtitle}
                        {typeof event.score === 'number' ? ` · ${event.score}/100` : ''}
                        {typeof event.delta === 'number' && event.delta !== 0
                          ? ` (${event.delta > 0 ? `+${event.delta}` : event.delta})`
                          : ''}
                      </p>
                      <p className="text-[10px] text-[#6C7385]">
                        {new Date(event.timestamp).toLocaleString()}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {savedIdeas.length > 0 && (
            <div className="border border-white/[0.08] bg-[#0D0F15] p-6">
              <h2 className="font-display text-base font-semibold text-white mb-3">Saved Ideas</h2>
              <div className="divide-y divide-white/[0.06]">
                {savedIdeas.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onOpenIdea(item.id)}
                    className="w-full py-2.5 flex items-baseline justify-between gap-2 text-left hover:text-white transition-colors cursor-pointer"
                  >
                    <span className="text-xs text-[#E5E9F0] truncate">{item.title}</span>
                    <span className="font-mono-tabular text-xs text-[#A1A8B8] shrink-0">
                      {item.latestScore ?? '—'}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
