import { Users } from 'lucide-react';
import type { AnalysisRecord, CriticMode, MultiCriticPanelResult } from '../../types/critiq.ts';
import { CRITIC_PROFILES } from '../../data/sampleReports.ts';
import { computeScoreSpread } from '../../utils/scoring.ts';

interface MultiCriticPanelViewProps {
  panelResult: MultiCriticPanelResult | null;
  existingAnalyses: AnalysisRecord[];
  running: boolean;
  onRunPanel: () => void;
  onInspectAnalysis: (analysisId: number) => void;
}

const MODES: CriticMode[] = ['investor', 'competitor', 'user', 'default'];

export function MultiCriticPanelView({
  panelResult,
  existingAnalyses,
  running,
  onRunPanel,
  onInspectAnalysis,
}: MultiCriticPanelViewProps) {
  // Derive latest analysis per critic mode even if user ran them individually before
  const latestByMode = new Map<CriticMode, AnalysisRecord>();
  if (panelResult) {
    for (const a of panelResult.analyses) {
      latestByMode.set(a.criticMode, a);
    }
  } else {
    for (const a of existingAnalyses) {
      if (!latestByMode.has(a.criticMode)) {
        latestByMode.set(a.criticMode, a);
      }
    }
  }

  const available = MODES.map((m) => latestByMode.get(m)).filter(Boolean) as AnalysisRecord[];
  const stats = computeScoreSpread(available.map((a) => a.overallScore));

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-xl md:text-2xl font-bold text-white">
            Multi-Critic Committee
          </h2>
          <p className="text-sm text-[#A1A8B8] mt-1">
            Convene Investor, Competitor, User, and Analyst critics simultaneously to expose consensus flaws and clashing incentives.
          </p>
        </div>

        <button
          type="button"
          onClick={onRunPanel}
          disabled={running}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FF2E4C] hover:bg-[#E02641] disabled:opacity-50 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Users className="w-4 h-4" />
          {running ? 'Convening 4 Critics...' : 'Run All 4 Critics'}
        </button>
      </div>

      {running && (
        <div className="border border-white/[0.1] bg-[#0D0F15] p-6 space-y-2">
          <p className="text-sm font-semibold text-white">
            Running 4 independent evaluations in parallel...
          </p>
          <p className="text-xs text-[#8A92A6]">
            Each personality scores your latest version independently before the Chairperson synthesizes consensus and disagreements.
          </p>
        </div>
      )}

      {available.length > 0 && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-px bg-white/[0.08] border border-white/[0.08]">
          <div className="bg-[#0D0F15] p-5">
            <p className="text-xs text-[#8A92A6]">Committee Average</p>
            <p className="font-mono-tabular text-3xl font-bold text-white mt-1">
              {panelResult?.synthesis.averageScore ?? stats.average}
              <span className="text-sm text-[#6C7385] font-normal"> / 100</span>
            </p>
          </div>
          <div className="bg-[#0D0F15] p-5">
            <p className="text-xs text-[#8A92A6]">Score Spread (Disagreement)</p>
            <p className="font-mono-tabular text-3xl font-bold text-[#7C6AF6] mt-1">
              {panelResult?.synthesis.scoreSpread ?? stats.spread}
              <span className="text-sm text-[#6C7385] font-normal"> pts</span>
            </p>
          </div>
          <div className="bg-[#0D0F15] p-5">
            <p className="text-xs text-[#8A92A6]">Critics Represented</p>
            <p className="font-mono-tabular text-3xl font-bold text-[#3B82F6] mt-1">
              {available.length} / 4
            </p>
          </div>
        </section>
      )}

      {panelResult?.synthesis && (
        <section className="border border-white/[0.1] bg-[#0D0F15] p-6 space-y-6">
          <div>
            <p className="text-xs font-mono-tabular text-[#FF2E4C] mb-1">
              Committee Chairperson Recommendation
            </p>
            <p className="text-[15px] text-white leading-relaxed">
              {panelResult.synthesis.unifiedRecommendation}
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-5 border-t border-white/[0.08]">
            <div>
              <h3 className="text-xs font-semibold text-[#C7CDD9] mb-2">
                Where Critics Agree (Consensus Weaknesses)
              </h3>
              <ul className="space-y-2 text-xs text-[#A1A8B8] leading-relaxed">
                {panelResult.synthesis.consensusWeaknesses.map((w, idx) => (
                  <li key={idx}>• {w}</li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-[#C7CDD9] mb-2">
                Where Critics Disagree
              </h3>
              <div className="space-y-3 text-xs text-[#A1A8B8] leading-relaxed">
                {panelResult.synthesis.keyDisagreements.map((d, idx) => (
                  <div key={idx}>
                    <p className="text-white font-medium">{d.topic}</p>
                    <p className="mt-0.5">{d.positions}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Side-by-side 4 critic verdicts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {MODES.map((mode) => {
          const profile = CRITIC_PROFILES[mode];
          const record = latestByMode.get(mode);
          return (
            <div
              key={mode}
              className="border border-white/[0.08] bg-[#0D0F15] p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-base font-bold text-white">{profile.name}</h3>
                    <p className="text-xs" style={{ color: profile.accentColor }}>
                      {profile.role}
                    </p>
                  </div>
                  <span
                    className="font-mono-tabular text-2xl font-bold"
                    style={{ color: record ? profile.accentColor : '#5B6275' }}
                  >
                    {record ? record.overallScore : '—'}
                  </span>
                </div>

                {record ? (
                  <>
                    <p className="text-xs font-semibold text-[#E5E9F0]">
                      {record.report.verdictTag}
                    </p>
                    <p className="text-xs text-[#A1A8B8] leading-relaxed">
                      {record.report.executiveVerdict}
                    </p>
                    <div className="pt-3 border-t border-white/[0.06]">
                      <p className="text-[11px] text-[#FF2E4C] font-medium">Primary fatal risk</p>
                      <p className="text-xs text-white mt-0.5">
                        {record.report.biggestFailureReason.headline}
                      </p>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-[#6C7385] py-6">
                    Not yet evaluated under {profile.name}. Run all 4 critics above to generate this perspective.
                  </p>
                )}
              </div>

              {record && (
                <button
                  type="button"
                  onClick={() => onInspectAnalysis(record.id)}
                  className="text-xs font-medium text-[#60A5FA] hover:text-white text-left cursor-pointer"
                >
                  Open full {profile.name} dossier →
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
