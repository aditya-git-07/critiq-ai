import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Flame, Search } from 'lucide-react';
import type { CriticMode, LeaderboardEntry } from '../types/critiq.ts';
import { CRITIC_PROFILES, SAMPLE_LEADERBOARD_ENTRIES } from '../data/sampleReports.ts';
import { filterAndSortLeaderboard, type LeaderboardSort } from '../utils/scoring.ts';

interface LeaderboardPageProps {
  onBackHome: () => void;
  onLaunchStudio: () => void;
}

const MODE_OPTIONS: Array<{ value: CriticMode | 'all'; label: string }> = [
  { value: 'all', label: 'All Modes' },
  { value: 'investor', label: 'Investor' },
  { value: 'competitor', label: 'Competitor' },
  { value: 'user', label: 'User' },
  { value: 'default', label: 'Analyst' },
];

export function LeaderboardPage({ onBackHome, onLaunchStudio }: LeaderboardPageProps) {
  const [liveEntries, setLiveEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [criticMode, setCriticMode] = useState<CriticMode | 'all'>('all');
  const [sortBy, setSortBy] = useState<LeaderboardSort>('worst');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch('/api/leaderboard');
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load leaderboard.');
        if (active) setLiveEntries(Array.isArray(data.entries) ? data.entries : []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to reach leaderboard.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, []);

  const combinedEntries = useMemo(() => {
    return [...liveEntries, ...SAMPLE_LEADERBOARD_ENTRIES];
  }, [liveEntries]);

  const filtered = useMemo(
    () =>
      filterAndSortLeaderboard(combinedEntries, {
        criticMode,
        sortBy,
        search,
      }),
    [combinedEntries, criticMode, sortBy, search],
  );

  return (
    <div className="min-h-screen bg-[#0D0E12] text-[#F4F6FA] flex flex-col">
      <header className="sticky top-0 z-40 h-16 border-b border-white/[0.08] bg-[#0D0E12]/90 backdrop-blur-md">
        <div className="max-w-[1280px] mx-auto h-full px-6 flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={onBackHome}
            className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
          >
            CRITIQ<span className="text-[#FF2851]">.</span>AI
          </button>

          <button
            type="button"
            onClick={onBackHome}
            className="hidden sm:inline-flex items-center gap-1.5 text-sm text-[#A1A8B8] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </button>

          <button
            type="button"
            onClick={onLaunchStudio}
            className="px-4 py-2 bg-[#FF2851] hover:bg-[#E02046] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Submit Your Idea
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 py-12 space-y-10">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs font-mono-tabular text-[#FF2851] uppercase tracking-wider">
            Opt-In Public Archive · Hall of Shame
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-white text-balance">
            Ideas that stepped into the arena and took the hit.
          </h1>
          <p className="text-sm sm:text-base text-[#A1A8B8] leading-relaxed">
            Every live entry below was explicitly opted in by its author using the{' '}
            <span className="text-white font-medium">Publish to Hall of Shame</span> switch. No private drafts or emails are ever exposed.
          </p>
        </div>

        {/* Filters */}
        <section className="border border-white/[0.08] bg-[#08090D] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center gap-4 justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {MODE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setCriticMode(opt.value)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  criticMode === opt.value
                    ? 'bg-[#FF2851] text-white'
                    : 'bg-[#12141C] text-[#A1A8B8] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6C7385] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, category, or quote..."
                className="w-full sm:w-64 pl-9 pr-3 py-2 bg-[#12141C] border border-white/[0.1] focus:border-[#FF2851] focus:outline-none text-xs text-white placeholder:text-[#5B6275]"
              />
            </div>

            <select
              aria-label="Sort leaderboard"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as LeaderboardSort)}
              className="px-3 py-2 bg-[#12141C] border border-white/[0.1] focus:border-[#FF2851] focus:outline-none text-xs text-white cursor-pointer"
            >
              <option value="worst">Worst Score First</option>
              <option value="highest">Highest Score First</option>
              <option value="newest">Most Recent</option>
            </select>
          </div>
        </section>

        {error && (
          <div className="border border-[#FF2851]/40 bg-[#FF2851]/10 px-4 py-3 text-xs text-[#FFD1D8]">
            {error} Showing illustrative sample roasts only.
          </div>
        )}

        {loading ? (
          <div className="border border-white/[0.08] bg-[#08090D] p-12 text-center text-sm text-[#8A92A6]">
            Loading Hall of Shame entries...
          </div>
        ) : filtered.length === 0 ? (
          <div className="border border-white/[0.08] bg-[#08090D] p-12 text-center space-y-4">
            <p className="text-sm text-[#A1A8B8]">No roasts match your current filters.</p>
            <button
              type="button"
              onClick={() => {
                setCriticMode('all');
                setSearch('');
              }}
              className="px-4 py-2 border border-white/[0.14] text-xs text-white hover:bg-white/[0.06] cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <section className="divide-y divide-white/[0.08] border border-white/[0.08] bg-[#08090D]">
            {filtered.map((entry, idx) => {
              const profile = CRITIC_PROFILES[entry.criticMode] ?? CRITIC_PROFILES.default;
              const scoreColor =
                entry.overallScore >= 70
                  ? '#3B82F6'
                  : entry.overallScore >= 50
                  ? '#8B7BFF'
                  : '#FF2851';

              return (
                <article
                  key={`${entry.isSample ? 'sample' : 'live'}-${entry.analysisId}`}
                  className="p-6 md:p-7 flex flex-col md:flex-row md:items-center justify-between gap-6 hover:bg-white/[0.015] transition-colors"
                >
                  <div className="space-y-2.5 max-w-3xl min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#8A92A6]">
                      <span className="font-mono-tabular text-[#6C7385]">#{idx + 1}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[#C7CDD9]">{profile.name}</span>
                      {entry.savageMode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#FF2851] font-medium inline-flex items-center gap-1">
                            <Flame className="w-3 h-3" />
                            Savage
                          </span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{entry.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{new Date(entry.publishedAt).toLocaleDateString()}</span>
                      {entry.isSample && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#6C7385] italic">Sample roast</span>
                        </>
                      )}
                    </div>

                    <h2 className="font-display text-xl font-bold text-white leading-snug">
                      {entry.ideaTitle}
                    </h2>

                    <p className="text-sm text-[#D6DBE5] border-l-2 border-[#FF2851] pl-3.5 leading-relaxed">
                      &ldquo;{entry.brutalOpeningLine}&rdquo;
                    </p>
                  </div>

                  <div className="shrink-0 md:text-right border-t md:border-t-0 pt-4 md:pt-0 border-white/[0.06] min-w-[140px]">
                    <div className="flex md:justify-end items-baseline gap-1.5">
                      <span
                        className="font-mono-tabular text-4xl font-bold"
                        style={{ color: scoreColor }}
                      >
                        {entry.overallScore}
                      </span>
                      <span className="font-mono-tabular text-xs text-[#6C7385]">/ 100</span>
                    </div>
                    <p className="text-xs font-medium text-[#A1A8B8] mt-1">{entry.verdictTag}</p>
                  </div>
                </article>
              );
            })}
          </section>
        )}

        {/* Bottom CTA */}
        <section className="border border-white/[0.08] bg-[#08090D] p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-white">
              Think your pitch can survive Savage Mode?
            </h2>
            <p className="text-sm text-[#A1A8B8]">
              Don&apos;t Just Validate Your Ideas. Put Them Through Hell.
            </p>
          </div>
          <button
            type="button"
            onClick={onLaunchStudio}
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 bg-[#FF2851] hover:bg-[#E02046] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Stress Test Your Idea
            <ArrowRight className="w-4 h-4" />
          </button>
        </section>
      </main>
    </div>
  );
}
