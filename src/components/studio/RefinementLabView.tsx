import { useState, useEffect } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { AlertOctagon, ArrowRight, Check, Edit3, RefreshCw, X } from 'lucide-react';
import {
  FIELD_LIMITS,
  MAX_REFINEMENT_VERSION,
  type AnalysisRecord,
  type IdeaDetailRecord,
  type RefinementProposal,
  type RefinementSuggestion,
} from '../../types/critiq.ts';
import { formatDelta, shouldShowRefinementHardStop } from '../../utils/scoring.ts';

interface RefinementLabViewProps {
  idea: IdeaDetailRecord;
  activeAnalysis: AnalysisRecord;
  proposal: RefinementProposal | null;
  loadingProposal: boolean;
  retesting: boolean;
  retestError?: string | null;
  onGenerateProposal: () => void;
  onRetest: (params: {
    parentAnalysisId: number;
    title: string;
    description: string;
    targetAudience: string;
    changeSummary: string;
    appliedSuggestions: RefinementSuggestion[];
  }) => Promise<void>;
  onSelectVersion: (analysisId: number) => void;
}

export function RefinementLabView({
  idea,
  activeAnalysis,
  proposal,
  loadingProposal,
  retesting,
  retestError = null,
  onGenerateProposal,
  onRetest,
  onSelectVersion,
}: RefinementLabViewProps) {
  const [suggestions, setSuggestions] = useState<RefinementSuggestion[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [refinedTitle, setRefinedTitle] = useState('');
  const [refinedDescription, setRefinedDescription] = useState('');
  const [refinedAudience, setRefinedAudience] = useState('');

  useEffect(() => {
    if (proposal) {
      setSuggestions(proposal.suggestions.map((s) => ({ ...s, status: 'accepted' })));
      setRefinedTitle(proposal.refinedTitle);
      setRefinedDescription(proposal.refinedDescription);
      setRefinedAudience(proposal.refinedTargetAudience);
    }
  }, [proposal]);

  const updateSuggestionStatus = (id: string, status: 'accepted' | 'rejected' | 'edited') => {
    setSuggestions((prev) => prev.map((s) => (s.id === id ? { ...s, status } : s)));
  };

  const updateSuggestionEdit = (id: string, customEdit: string) => {
    setSuggestions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, status: 'edited', customEdit } : s)),
    );
  };

  const baseVersion =
    idea.versions.find((v) => v.id === activeAnalysis.versionId) ??
    idea.versions[idea.versions.length - 1];

  // Analyses that contain a comparison delta (i.e. re-tests)
  const latestComparisonAnalysis = idea.analyses.find((a) => a.comparison !== null);
  const activeDelta = activeAnalysis.comparison ?? latestComparisonAnalysis?.comparison ?? null;
  const hardStop = shouldShowRefinementHardStop({
    currentVersion: idea.currentVersion,
    latestDelta: activeDelta?.scoreDelta ?? null,
  });

  const versionChartData = [...idea.versions]
    .sort((a, b) => a.versionNumber - b.versionNumber)
    .map((v) => {
      const match = idea.analyses.find((a) => a.versionId === v.id);
      return {
        version: `V${v.versionNumber}`,
        score: match?.overallScore ?? 0,
      };
    });

  const handleRetestSubmit = async () => {
    if (hardStop.isHardCapped) return;
    const applied = suggestions.filter((s) => s.status !== 'rejected');
    const summary =
      proposal?.changeSummary ||
      `Applied ${applied.length} targeted refinements addressing critical weaknesses.`;
    await onRetest({
      parentAnalysisId: activeAnalysis.id,
      title: refinedTitle.trim() || baseVersion.title,
      description: refinedDescription.trim() || baseVersion.description,
      targetAudience: refinedAudience.trim(),
      changeSummary: summary,
      appliedSuggestions: applied,
    });
  };

  return (
    <div className="space-y-8">
      {/* Hard Stop on Refinement Loops (v3 cap or <= 3 point delta) */}
      {hardStop.showBanner && (
        <section
          role="alert"
          className="border border-[#FF2851]/50 bg-[#FF2851]/10 px-6 py-5 flex items-start gap-3.5"
        >
          <AlertOctagon className="w-5 h-5 text-[#FF2851] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-white">{hardStop.message}</p>
            <p className="text-xs text-[#FFD1D8]">
              {hardStop.reason === 'cap'
                ? `Refinement loop locked at v${MAX_REFINEMENT_VERSION} maximum to prevent endless slide polishing.`
                : `Your last re-test moved the score by only ${formatDelta(activeDelta?.scoreDelta ?? 0)} points (≤ 3 threshold). Further edits need real user evidence.`}
            </p>
          </div>
        </section>
      )}

      {/* Version History Bar */}
      <section className="border border-white/[0.08] bg-[#0D0F15] p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-lg font-semibold text-white">
              Iteration & Version History
            </h2>
            <p className="text-xs text-[#8A92A6] mt-0.5">
              Compare every refinement round up to Version {MAX_REFINEMENT_VERSION}.
            </p>
          </div>
          {!proposal && (
            <button
              type="button"
              onClick={onGenerateProposal}
              disabled={loadingProposal || hardStop.isHardCapped}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FF2E4C] hover:bg-[#E02641] disabled:opacity-50 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loadingProposal ? 'animate-spin' : ''}`} />
              {hardStop.isHardCapped
                ? `Max Version (v${MAX_REFINEMENT_VERSION}) Reached`
                : loadingProposal
                ? 'Synthesizing upgrades...'
                : 'Generate Refinement Proposal'}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 flex flex-wrap gap-2">
            {idea.versions.map((v) => {
              const analysisForVersion = idea.analyses.find((a) => a.versionId === v.id);
              const isSelected = activeAnalysis.versionId === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => analysisForVersion && onSelectVersion(analysisForVersion.id)}
                  className={`px-4 py-3 border text-left transition-colors cursor-pointer min-w-[140px] ${
                    isSelected
                      ? 'bg-[#161A26] border-[#FF2E4C]/70'
                      : 'bg-[#08090D] border-white/[0.08] hover:border-white/[0.2]'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-mono-tabular text-xs font-semibold text-white">
                      Version {v.versionNumber}
                    </span>
                    <span className="font-mono-tabular text-sm font-bold text-[#3B82F6]">
                      {analysisForVersion?.overallScore ?? '—'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#8A92A6] mt-1 line-clamp-1">
                    {v.changeSummary || 'Saved snapshot'}
                  </p>
                </button>
              );
            })}
          </div>

          {versionChartData.length > 1 && (
            <div className="lg:col-span-5 h-32">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={versionChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis dataKey="version" tick={{ fill: '#A1A8B8', fontSize: 11 }} />
                  <YAxis domain={[0, 100]} tick={{ fill: '#6C7385', fontSize: 10 }} width={28} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#12151E',
                      border: '1px solid rgba(255,255,255,0.12)',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="score" name="Strength Score" fill="#3B82F6" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Re-Test Comparison Delta Dashboard (if available) */}
      {activeDelta && (
        <section className="border border-[#3B82F6]/30 bg-[#0D0F15] p-6 md:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-mono-tabular text-[#60A5FA]">Re-Test Comparison Dashboard</p>
              <h3 className="font-display text-xl font-bold text-white mt-1">
                {activeDelta.verdictShift}
              </h3>
            </div>
            <div className="flex items-baseline gap-4 font-mono-tabular shrink-0">
              <span className="text-lg text-[#8A92A6]">{activeDelta.previousScore}</span>
              <span className="text-[#6C7385]">→</span>
              <span className="text-3xl font-bold text-white">{activeDelta.newScore}</span>
              <span
                className={`text-sm font-bold ${
                  activeDelta.scoreDelta >= 0 ? 'text-[#3B82F6]' : 'text-[#FF2E4C]'
                }`}
              >
                ({formatDelta(activeDelta.scoreDelta)})
              </span>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeDelta.dimensionDeltas}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.07)" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#A1A8B8', fontSize: 11 }}
                  tickFormatter={(val: string) => val.replace(' Potential', '')}
                />
                <YAxis domain={[0, 100]} tick={{ fill: '#6C7385', fontSize: 10 }} width={32} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#12151E',
                    border: '1px solid rgba(255,255,255,0.12)',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="previous" name="Previous Version" fill="#6C7385" />
                <Bar dataKey="current" name="Refined Version" fill="#3B82F6" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-white/[0.08]">
            <div>
              <h4 className="text-xs font-semibold text-[#60A5FA] mb-2">Weaknesses Resolved</h4>
              <ul className="space-y-1.5 text-xs text-[#C7CDD9] leading-relaxed">
                {activeDelta.weaknessesResolved.map((w, i) => (
                  <li key={i}>• {w}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-[#EAB308] mb-2">Weaknesses Remaining</h4>
              <ul className="space-y-1.5 text-xs text-[#C7CDD9] leading-relaxed">
                {activeDelta.weaknessesRemaining.map((w, i) => (
                  <li key={i}>• {w}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-semibold text-[#FF2E4C] mb-2">New Risks Introduced</h4>
              <ul className="space-y-1.5 text-xs text-[#C7CDD9] leading-relaxed">
                {activeDelta.newRisksIntroduced.map((w, i) => (
                  <li key={i}>• {w}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Proposal Workbench */}
      {proposal && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="border border-white/[0.08] bg-[#0D0F15] p-6 space-y-3">
              <p className="text-xs font-mono-tabular text-[#8A92A6]">
                Original Idea (v{baseVersion.versionNumber})
              </p>
              <h3 className="font-display text-lg font-bold text-white">{baseVersion.title}</h3>
              <p className="text-sm text-[#A1A8B8] leading-relaxed whitespace-pre-wrap">
                {baseVersion.description}
              </p>
            </div>

            <div className="border border-[#7C6AF6]/40 bg-[#0D0F15] p-6 space-y-3">
              <p className="text-xs font-mono-tabular text-[#A78BFA]">
                Identified Problems & Preserved Vision
              </p>
              <ul className="space-y-1.5 text-xs text-[#E5E9F0] leading-relaxed">
                {proposal.identifiedProblems.map((p, i) => (
                  <li key={i}>• {p}</li>
                ))}
              </ul>
              <p className="text-xs text-[#A1A8B8] pt-3 border-t border-white/[0.07]">
                <span className="text-white font-medium">What stays intact: </span>
                {proposal.preservedVisionNotes}
              </p>
            </div>
          </div>

          {/* Interactive Suggestion Cards (Accept / Reject / Edit) */}
          <div className="border border-white/[0.08] bg-[#0D0F15] p-6 space-y-4">
            <div className="flex items-baseline justify-between">
              <h3 className="font-display text-lg font-semibold text-white">
                Recommended Modifications
              </h3>
              <span className="text-xs text-[#8A92A6]">
                Accept, reject, or rewrite each suggestion before re-testing
              </span>
            </div>

            <div className="divide-y divide-white/[0.07]">
              {suggestions.map((s) => {
                const isRejected = s.status === 'rejected';
                const isEditing = editingId === s.id;
                return (
                  <div key={s.id} className={`py-5 space-y-3 ${isRejected ? 'opacity-50' : ''}`}>
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1 max-w-3xl">
                        <p className="text-[11px] text-[#8A92A6] capitalize">
                          {s.category} · Targets: {s.targetWeakness}
                        </p>
                        <h4 className="text-sm font-semibold text-white">{s.changeTitle}</h4>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateSuggestionStatus(s.id, 'accepted')}
                          className={`px-2.5 py-1.5 text-xs font-medium border inline-flex items-center gap-1 cursor-pointer ${
                            s.status === 'accepted'
                              ? 'border-[#3B82F6] bg-[#3B82F6]/15 text-[#93C5FD]'
                              : 'border-white/[0.12] text-[#8A92A6] hover:text-white'
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(isEditing ? null : s.id)}
                          className={`px-2.5 py-1.5 text-xs font-medium border inline-flex items-center gap-1 cursor-pointer ${
                            s.status === 'edited' || isEditing
                              ? 'border-[#7C6AF6] bg-[#7C6AF6]/15 text-[#C4B5FD]'
                              : 'border-white/[0.12] text-[#8A92A6] hover:text-white'
                          }`}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => updateSuggestionStatus(s.id, 'rejected')}
                          className={`px-2.5 py-1.5 text-xs font-medium border inline-flex items-center gap-1 cursor-pointer ${
                            s.status === 'rejected'
                              ? 'border-[#FF2E4C] bg-[#FF2E4C]/15 text-[#FF99A7]'
                              : 'border-white/[0.12] text-[#8A92A6] hover:text-white'
                          }`}
                        >
                          <X className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </div>
                    </div>

                    {isEditing ? (
                      <textarea
                        rows={3}
                        value={s.customEdit ?? s.changeDescription}
                        onChange={(e) => updateSuggestionEdit(s.id, e.target.value)}
                        className="w-full px-3 py-2 bg-[#08090D] border border-[#7C6AF6]/60 text-xs text-white focus:outline-none"
                      />
                    ) : (
                      <p className="text-xs text-[#C7CDD9] leading-relaxed">
                        {s.customEdit || s.changeDescription}
                      </p>
                    )}

                    <p className="text-[11px] text-[#8A92A6]">
                      Why: {s.rationale} · Expected shift: {s.expectedScoreImpact}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Editable Refined Idea + RE-TEST */}
          <div className="border border-white/[0.1] bg-[#0D0F15] p-6 md:p-8 space-y-5">
            <div>
              <h3 className="font-display text-lg font-semibold text-white">
                Refined Version Draft (v{idea.currentVersion + 1})
              </h3>
              <p className="text-xs text-[#8A92A6] mt-0.5">{proposal.changeSummary}</p>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="refined-title" className="text-xs text-[#C7CDD9] block">
                  Refined Title
                </label>
                <input
                  id="refined-title"
                  type="text"
                  value={refinedTitle}
                  onChange={(e) => setRefinedTitle(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#08090D] border border-white/[0.12] focus:border-[#FF2E4C] focus:outline-none text-sm text-white"
                />
                <p
                  className={`font-mono-tabular text-[11px] text-right ${
                    refinedTitle.length > FIELD_LIMITS.title
                      ? 'text-[#FF2851] font-semibold'
                      : refinedTitle.length > FIELD_LIMITS.title * 0.85
                      ? 'text-[#EAB308]'
                      : 'text-[#6C7385]'
                  }`}
                >
                  {refinedTitle.length} / {FIELD_LIMITS.title}
                </p>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="refined-audience" className="text-xs text-[#C7CDD9] block">
                  Refined Target Audience
                </label>
                <textarea
                  id="refined-audience"
                  rows={2}
                  value={refinedAudience}
                  onChange={(e) => setRefinedAudience(e.target.value)}
                  className="w-full px-4 py-2.5 bg-[#08090D] border border-white/[0.12] focus:border-[#FF2E4C] focus:outline-none text-sm text-white leading-relaxed"
                />
                <p
                  className={`font-mono-tabular text-[11px] text-right ${
                    refinedAudience.length > FIELD_LIMITS.targetAudience
                      ? 'text-[#FF2851] font-semibold'
                      : refinedAudience.length > FIELD_LIMITS.targetAudience * 0.85
                      ? 'text-[#EAB308]'
                      : 'text-[#6C7385]'
                  }`}
                >
                  {refinedAudience.length} / {FIELD_LIMITS.targetAudience}
                </p>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="refined-description" className="text-xs text-[#C7CDD9] block">
                  Refined Idea Description
                </label>
                <textarea
                  id="refined-description"
                  rows={7}
                  value={refinedDescription}
                  onChange={(e) => setRefinedDescription(e.target.value)}
                  className="w-full px-4 py-3 bg-[#08090D] border border-white/[0.12] focus:border-[#FF2E4C] focus:outline-none text-sm text-white leading-relaxed"
                />
                <p
                  className={`font-mono-tabular text-[11px] text-right ${
                    refinedDescription.length > FIELD_LIMITS.description
                      ? 'text-[#FF2851] font-semibold'
                      : refinedDescription.length > FIELD_LIMITS.description * 0.9
                      ? 'text-[#EAB308]'
                      : 'text-[#6C7385]'
                  }`}
                >
                  {refinedDescription.length} / {FIELD_LIMITS.description}
                </p>
              </div>
            </div>

            {retestError && (
              <div
                role="alert"
                className="border border-[#FF2851]/50 bg-[#FF2851]/10 px-4 py-3 text-xs text-[#FFD1D8]"
              >
                {retestError}
              </div>
            )}

            <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-white/[0.08]">
              <p className="text-xs text-[#8A92A6]">
                Re-tests against the same critic ({activeAnalysis.criticMode.toUpperCase()} MODE) and compares V{activeAnalysis.versionNumber} vs V{idea.currentVersion + 1}.
              </p>
              <button
                type="button"
                onClick={handleRetestSubmit}
                disabled={retesting || hardStop.isHardCapped}
                className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 bg-[#FF2E4C] hover:bg-[#E02641] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {hardStop.isHardCapped
                  ? `Locked at v${MAX_REFINEMENT_VERSION}`
                  : retesting
                  ? 'Re-Testing Refined Idea...'
                  : 'Re-Test My Idea'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
