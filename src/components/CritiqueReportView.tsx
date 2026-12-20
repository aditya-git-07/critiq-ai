import { useState } from 'react';
import {
  ResponsiveContainer,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
  Tooltip,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckSquare,
  Download,
  ExternalLink,
  Flame,
  Globe,
  Image as ImageIcon,
  Scale,
  ShieldAlert,
  Square,
  Users,
} from 'lucide-react';
import type { CriticMode, CritiqueReport, EpistemicLabel, Severity } from '../types/critiq.ts';
import { CRITIC_PROFILES } from '../data/sampleReports.ts';
import { getScoreLabel, isSafeExternalUrl } from '../utils/scoring.ts';
import { exportCritiquePdf } from '../utils/pdfExport.ts';
import { downloadRoastCardPng } from '../utils/roastCardExport.ts';

interface CritiqueReportViewProps {
  title: string;
  category: string;
  versionNumber?: number;
  criticMode: CriticMode;
  savageMode?: boolean;
  report: CritiqueReport;
  createdAt?: string;
  analysisId?: number;
  isSample?: boolean;
  isSaved?: boolean;
  isPublic?: boolean;
  onRefine?: () => void;
  onRunMultiCritic?: () => void;
  onRunDevilsAdvocate?: () => void;
  onToggleSave?: () => void;
  onTogglePublish?: (analysisId: number, nextIsPublic: boolean) => Promise<void>;
  onStartRealityCheck?: () => void;
  actionLoading?: string | null;
}

const EPISTEMIC_LABELS: Record<EpistemicLabel, string> = {
  evidence: 'Evidence-backed observation',
  estimate: 'AI estimate',
  unknown: 'Unknown — needs validation',
};

const SEVERITY_TEXT: Record<Severity, { label: string; className: string }> = {
  critical: { label: 'Critical', className: 'text-[#FF2E4C]' },
  high: { label: 'High', className: 'text-[#F97316]' },
  medium: { label: 'Medium', className: 'text-[#EAB308]' },
  low: { label: 'Low', className: 'text-[#9CA3AF]' },
};

export function CritiqueReportView({
  title,
  category,
  versionNumber = 1,
  criticMode,
  savageMode = false,
  report,
  createdAt,
  analysisId,
  isSample = false,
  isSaved = false,
  isPublic = false,
  onRefine,
  onRunMultiCritic,
  onRunDevilsAdvocate,
  onToggleSave,
  onTogglePublish,
  onStartRealityCheck,
  actionLoading = null,
}: CritiqueReportViewProps) {
  const [exportingCard, setExportingCard] = useState(false);
  const [cardError, setCardError] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);
  const [completedTasks, setCompletedTasks] = useState<Record<string, boolean>>({});

  const critic = CRITIC_PROFILES[criticMode] ?? CRITIC_PROFILES.default;

  const radarData = report.dimensions.map((d) => ({
    dimension: d.label.replace(' Potential', ''),
    score: d.score,
    fullMark: 100,
  }));

  const scoreAccent =
    report.overallScore >= 75
      ? '#3B82F6'
      : report.overallScore >= 58
      ? '#7C6AF6'
      : '#FF2E4C';

  const handleExport = () => {
    exportCritiquePdf({
      title,
      category,
      versionNumber,
      criticMode,
      savageMode,
      report,
      createdAt,
    });
  };

  const handleDownloadRoastCard = async () => {
    setExportingCard(true);
    setCardError(null);
    try {
      await downloadRoastCardPng({
        title,
        criticMode,
        savageMode,
        report,
      });
    } catch (err) {
      setCardError(err instanceof Error ? err.message : 'Unable to generate PNG roast card.');
    } finally {
      setExportingCard(false);
    }
  };

  const handlePublishToggle = async () => {
    if (!onTogglePublish || !analysisId || publishing) return;
    setPublishing(true);
    try {
      await onTogglePublish(analysisId, !isPublic);
    } finally {
      setPublishing(false);
    }
  };

  const toggleTask = (id: string) => {
    setCompletedTasks((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const marketEvidence = report.marketEvidence;
  const safeSources = (marketEvidence?.sources ?? []).filter((s) => isSafeExternalUrl(s.url));
  const next48Tasks = (report.next48Hours ?? []).slice(0, 3);

  return (
    <article className="w-full space-y-10 text-[#F4F6FA]">
      {/* Report Header & Score Anchor */}
      <section className="border border-white/[0.08] bg-[#0D0F15] p-6 md:p-8">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-8">
          <div className="space-y-4 max-w-3xl">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#A1A8B8]">
              <span>{isSample ? 'Sample analysis report' : `Version ${versionNumber}`}</span>
              <span aria-hidden="true">·</span>
              <span>{critic.name}</span>
              <span aria-hidden="true">·</span>
              <span>{category}</span>
              {savageMode && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#FF2E4C] font-medium inline-flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5" />
                    Savage Mode
                  </span>
                </>
              )}
              {!isSample && report.modelTier && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular text-[#6C7385] capitalize">
                    {report.modelTier} tier{report.cacheHit ? ' · Cached' : ''}
                  </span>
                </>
              )}
            </div>

            <h2 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-balance">
              {title}
            </h2>

            <p className="text-sm text-[#A1A8B8] leading-relaxed">{report.ideaSummary}</p>

            <div className="pt-2">
              <p className="text-xs font-medium text-[#A1A8B8] mb-1.5">
                Executive Verdict ·{' '}
                <span className="text-[#FF2E4C] font-semibold">{report.verdictTag}</span>
              </p>
              <p className="text-[15px] text-[#F4F6FA] leading-relaxed max-w-2xl">
                {report.executiveVerdict}
              </p>
            </div>
          </div>

          {/* Overall Score Readout */}
          <div className="lg:text-right shrink-0 border-t lg:border-t-0 lg:border-l border-white/[0.08] pt-6 lg:pt-0 lg:pl-8 min-w-[180px]">
            <p className="text-xs text-[#A1A8B8] mb-1">Idea Strength Score</p>
            <div className="flex lg:justify-end items-baseline gap-2">
              <span
                className="font-mono-tabular text-5xl md:text-6xl font-bold tracking-tight"
                style={{ color: scoreAccent }}
              >
                {report.overallScore}
              </span>
              <span className="font-mono-tabular text-sm text-[#6C7385]">/ 100</span>
            </div>
            <p className="text-xs text-[#A1A8B8] mt-1">
              Rating: <span className="text-[#F4F6FA] font-medium">{getScoreLabel(report.overallScore)}</span>
            </p>
            <div className="mt-4 h-1.5 w-full bg-white/[0.08] overflow-hidden">
              <div
                className="h-full transition-all duration-500"
                style={{ width: `${report.overallScore}%`, backgroundColor: scoreAccent }}
              />
            </div>
          </div>
        </div>

        {/* Action Toolbar */}
        <div className="mt-8 pt-6 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            {!isSample && onRefine && (
              <button
                type="button"
                onClick={onRefine}
                disabled={Boolean(actionLoading)}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FF2E4C] hover:bg-[#E02641] disabled:opacity-50 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {actionLoading === 'refine' ? 'Building refinement...' : 'Refine This Idea'}
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
            {!isSample && onRunMultiCritic && (
              <button
                type="button"
                onClick={onRunMultiCritic}
                disabled={Boolean(actionLoading)}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/[0.14] hover:bg-white/[0.06] disabled:opacity-50 text-[#F4F6FA] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Users className="w-4 h-4 text-[#A1A8B8]" />
                {actionLoading === 'panel' ? 'Running 4 critics...' : 'Run All 4 Critics'}
              </button>
            )}
            {!isSample && onRunDevilsAdvocate && (
              <button
                type="button"
                onClick={onRunDevilsAdvocate}
                disabled={Boolean(actionLoading)}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/[0.14] hover:bg-white/[0.06] disabled:opacity-50 text-[#F4F6FA] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Scale className="w-4 h-4 text-[#A1A8B8]" />
                {actionLoading === 'da' ? 'Preparing challenge...' : "Devil's Advocate"}
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadRoastCard}
              disabled={exportingCard}
              className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#FF2851]/45 hover:bg-[#FF2851]/10 text-[#F4F6FA] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <ImageIcon className="w-4 h-4 text-[#FF2851]" />
              {exportingCard ? 'Rendering PNG...' : 'Download Roast Card (PNG)'}
            </button>
            {!isSample && (
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/[0.12] hover:bg-white/[0.06] text-[#A1A8B8] hover:text-[#F4F6FA] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Export PDF
              </button>
            )}
            {!isSample && onToggleSave && (
              <button
                type="button"
                onClick={onToggleSave}
                className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/[0.12] hover:bg-white/[0.06] text-[#A1A8B8] hover:text-[#F4F6FA] text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isSaved ? (
                  <BookmarkCheck className="w-4 h-4 text-[#3B82F6]" />
                ) : (
                  <Bookmark className="w-4 h-4" />
                )}
                {isSaved ? 'Saved' : 'Save Idea'}
              </button>
            )}
          </div>

          {!isSample && onTogglePublish && analysisId && (
            <button
              type="button"
              role="switch"
              aria-checked={isPublic}
              disabled={publishing}
              onClick={handlePublishToggle}
              className="inline-flex items-center gap-3 text-xs font-medium text-[#C7CDD9] hover:text-white cursor-pointer disabled:opacity-50 shrink-0"
            >
              <span>Publish to Hall of Shame</span>
              <span
                className={`relative inline-flex h-5 w-9 items-center transition-colors ${
                  isPublic ? 'bg-[#FF2851]' : 'bg-white/[0.16]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 bg-white transition-transform ${
                    isPublic ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </span>
            </button>
          )}
        </div>
        {cardError && (
          <p className="mt-3 text-xs text-[#FF99A7]">{cardError}</p>
        )}
      </section>

      {/* Dedicated Single Fatal Flaw Section */}
      <section className="border border-[#FF2E4C]/35 bg-[#FF2E4C]/[0.05] p-6 md:p-8">
        <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[#FF2E4C]">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              The Biggest Reason This Idea Could Fail
            </div>
            <h3 className="font-display text-xl md:text-2xl font-bold text-white text-balance">
              {report.biggestFailureReason.headline}
            </h3>
            <p className="text-[15px] text-[#E6E9F0] leading-relaxed">
              {report.biggestFailureReason.analysis}
            </p>
          </div>
          <div className="shrink-0 md:text-right">
            <p className="text-xs text-[#E4A5AE]">Failure severity</p>
            <p className="font-mono-tabular text-3xl font-bold text-[#FF2E4C]">
              {report.biggestFailureReason.severityScore}
              <span className="text-sm text-[#E4A5AE] font-normal"> / 100</span>
            </p>
          </div>
        </div>
      </section>

      {/* Grounded Market Evidence Layer */}
      {marketEvidence && (
        <section className="border border-white/[0.08] bg-[#0D0F15] p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#60A5FA]" />
              <h3 className="font-display text-base font-semibold text-white">Market Evidence</h3>
            </div>
            <span
              className={`font-mono-tabular text-[11px] font-medium px-2.5 py-1 border ${
                marketEvidence.status === 'verified' && safeSources.length > 0
                  ? 'border-[#3B82F6]/35 bg-[#3B82F6]/10 text-[#93C5FD]'
                  : 'border-[#EAB308]/35 bg-[#EAB308]/10 text-[#FDE047]'
              }`}
            >
              {marketEvidence.status === 'verified' && safeSources.length > 0
                ? marketEvidence.badgeLabel
                : 'Unverified — Live search unavailable'}
            </span>
          </div>
          <p className="text-xs text-[#C7CDD9] leading-relaxed">{marketEvidence.summary}</p>
          {safeSources.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 pt-3 border-t border-white/[0.06]">
              {safeSources.map((src, idx) => (
                <a
                  key={`${src.url}-${idx}`}
                  href={src.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs text-[#93C5FD] hover:text-white underline underline-offset-4 decoration-white/20"
                >
                  <span>{src.title}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Seven-Dimension Breakdown + Radar Chart */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 border border-white/[0.08] bg-[#0D0F15] p-6">
          <h3 className="font-display text-lg font-semibold mb-1">Structural Profile</h3>
          <p className="text-xs text-[#8A92A6] mb-4">
            Higher Risk score means greater resilience against failure.
          </p>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={radarData} outerRadius="72%">
                <PolarGrid stroke="rgba(255,255,255,0.1)" />
                <PolarAngleAxis
                  dataKey="dimension"
                  tick={{ fill: '#A1A8B8', fontSize: 11 }}
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 100]}
                  tick={{ fill: '#6C7385', fontSize: 10 }}
                  axisLine={false}
                />
                <Radar
                  name="Score"
                  dataKey="score"
                  stroke="#FF2E4C"
                  strokeWidth={2}
                  fill="#FF2E4C"
                  fillOpacity={0.22}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#12151E',
                    border: '1px solid rgba(255,255,255,0.12)',
                    color: '#F4F6FA',
                    fontSize: '12px',
                  }}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 border border-white/[0.08] bg-[#0D0F15] divide-y divide-white/[0.07]">
          <div className="px-6 py-4 flex items-baseline justify-between">
            <h3 className="font-display text-lg font-semibold">Seven-Dimension Scorecard</h3>
            <span className="text-xs text-[#8A92A6]">Source basis noted per metric</span>
          </div>
          {report.dimensions.map((dim) => {
            const barColor =
              dim.score >= 75 ? '#3B82F6' : dim.score >= 58 ? '#7C6AF6' : '#FF2E4C';
            return (
              <div key={dim.key} className="px-6 py-4">
                <div className="flex items-baseline justify-between gap-4 mb-1">
                  <div>
                    <span className="text-sm font-semibold text-[#F4F6FA]">{dim.label}</span>
                    <span className="text-xs text-[#8A92A6] ml-2">{dim.question}</span>
                  </div>
                  <div className="font-mono-tabular text-sm font-semibold shrink-0" style={{ color: barColor }}>
                    {dim.score} / 100
                  </div>
                </div>
                <div className="h-1 w-full bg-white/[0.06] my-2">
                  <div
                    className="h-full"
                    style={{ width: `${dim.score}%`, backgroundColor: barColor }}
                  />
                </div>
                <p className="text-xs text-[#A1A8B8] leading-relaxed">{dim.reasoning}</p>
                <p className="text-[11px] text-[#6C7385] mt-1">
                  Basis: {EPISTEMIC_LABELS[dim.epistemicType]}
                  {dim.key === 'risk' && typeof dim.rawRiskExposure === 'number'
                    ? ` · Failure exposure: ${dim.rawRiskExposure}/100`
                    : ''}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Strengths & Critical Weaknesses */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-4 border border-white/[0.08] bg-[#0D0F15] p-6">
          <h3 className="font-display text-lg font-semibold mb-4">Strengths Worth Preserving</h3>
          <div className="space-y-5 divide-y divide-white/[0.06]">
            {report.strengths.map((s, idx) => (
              <div key={idx} className={idx > 0 ? 'pt-5' : ''}>
                <h4 className="text-sm font-semibold text-[#F4F6FA]">{s.title}</h4>
                <p className="text-xs text-[#A1A8B8] leading-relaxed mt-1.5">{s.explanation}</p>
                <p className="text-[11px] text-[#6C7385] mt-1">{EPISTEMIC_LABELS[s.epistemicType]}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-8 border border-white/[0.08] bg-[#0D0F15] p-6">
          <div className="flex items-baseline justify-between mb-4">
            <h3 className="font-display text-lg font-semibold">Critical Weaknesses</h3>
            <span className="text-xs text-[#8A92A6]">Ranked by severity</span>
          </div>
          <div className="divide-y divide-white/[0.07]">
            {report.weaknesses.map((w, idx) => {
              const sev = SEVERITY_TEXT[w.severity] ?? SEVERITY_TEXT.medium;
              return (
                <div key={w.id || idx} className={idx > 0 ? 'pt-5 pb-1' : 'pb-5'}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1.5">
                    <h4 className="text-[15px] font-semibold text-[#F4F6FA]">{w.title}</h4>
                    <span className={`font-mono-tabular text-xs font-medium ${sev.className}`}>
                      {sev.label} severity · {EPISTEMIC_LABELS[w.epistemicType]}
                    </span>
                  </div>
                  <p className="text-sm text-[#A1A8B8] leading-relaxed">{w.explanation}</p>
                  <div className="mt-2.5 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <p className="text-[#C7CDD9]">
                      <span className="text-[#6C7385]">Impact: </span>
                      {w.impact}
                    </p>
                    <p className="text-[#93C5FD]">
                      <span className="text-[#6C7385]">Fix direction: </span>
                      {w.fixHint}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Hidden Assumptions & Failure Scenarios */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="border border-white/[0.08] bg-[#0D0F15] p-6">
          <h3 className="font-display text-lg font-semibold mb-4">Hidden Assumptions</h3>
          <div className="divide-y divide-white/[0.07]">
            {report.hiddenAssumptions.map((a, idx) => (
              <div key={idx} className={idx > 0 ? 'pt-4 pb-1' : 'pb-4'}>
                <p className="text-sm font-semibold text-[#F4F6FA]">{a.assumption}</p>
                <p className="text-xs text-[#A1A8B8] mt-1.5 leading-relaxed">
                  <span className="text-[#6C7385]">Why dangerous: </span>
                  {a.whyDangerous}
                </p>
                <p className="text-xs text-[#C4B5FD] mt-1 leading-relaxed">
                  <span className="text-[#6C7385]">How to test: </span>
                  {a.howToTest}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="border border-white/[0.08] bg-[#0D0F15] p-6">
          <h3 className="font-display text-lg font-semibold mb-4">Potential Failure Scenarios</h3>
          <div className="divide-y divide-white/[0.07]">
            {report.failureScenarios.map((f, idx) => {
              const sev = SEVERITY_TEXT[f.likelihood] ?? SEVERITY_TEXT.medium;
              return (
                <div key={idx} className={idx > 0 ? 'pt-4 pb-1' : 'pb-4'}>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="text-sm font-semibold text-[#F4F6FA]">{f.scenario}</p>
                    <span className={`font-mono-tabular text-xs ${sev.className}`}>
                      {sev.label}
                    </span>
                  </div>
                  <p className="text-xs text-[#A1A8B8] mt-1.5 leading-relaxed">
                    <span className="text-[#6C7385]">Trigger: </span>
                    {f.trigger}
                  </p>
                  <p className="text-xs text-[#E4A5AE] mt-1 leading-relaxed">
                    <span className="text-[#6C7385]">Consequence: </span>
                    {f.consequence}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Competitive Threats & Immediate Improvements */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="border border-white/[0.08] bg-[#0D0F15] p-6">
          <h3 className="font-display text-lg font-semibold mb-4">Competitive Threats</h3>
          <div className="divide-y divide-white/[0.07]">
            {report.competitiveThreats.map((c, idx) => (
              <div key={idx} className={idx > 0 ? 'pt-4 pb-1' : 'pb-4'}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="text-sm font-semibold text-[#F4F6FA]">{c.threat}</p>
                  <span className="text-xs text-[#8A92A6]">{c.source}</span>
                </div>
                <p className="text-xs text-[#A1A8B8] mt-1.5 leading-relaxed">
                  {c.exploitationVector}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="border border-white/[0.08] bg-[#0D0F15] p-6">
          <h3 className="font-display text-lg font-semibold mb-4">Immediate Improvements</h3>
          <div className="divide-y divide-white/[0.07]">
            {report.immediateImprovements.map((imp, idx) => (
              <div key={imp.id || idx} className={idx > 0 ? 'pt-4 pb-1' : 'pb-4'}>
                <div className="flex items-baseline justify-between gap-3">
                  <p className="text-sm font-semibold text-[#F4F6FA]">
                    {imp.priority}. {imp.action}
                  </p>
                  <span className="text-xs text-[#8A92A6] whitespace-nowrap shrink-0 capitalize">
                    {imp.effort} effort
                  </span>
                </div>
                <p className="text-xs text-[#A1A8B8] mt-1.5 leading-relaxed">
                  {imp.expectedImpact}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Unanswered Questions & Final Verdict */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 border border-white/[0.08] bg-[#0D0F15] p-6">
          <h3 className="font-display text-lg font-semibold mb-3">Unanswered Questions</h3>
          <ul className="space-y-3 text-xs text-[#C7CDD9] leading-relaxed">
            {report.unansweredQuestions.map((q, idx) => (
              <li key={idx} className="pb-3 border-b border-white/[0.06] last:border-b-0 last:pb-0">
                {idx + 1}. {q}
              </li>
            ))}
          </ul>
          {!isSample && onStartRealityCheck && report.realityCheckQuestions.length > 0 && (
            <button
              type="button"
              onClick={onStartRealityCheck}
              className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-[#60A5FA] hover:text-white transition-colors cursor-pointer"
            >
              Answer missing Reality Check questions
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="lg:col-span-7 border border-white/[0.08] bg-[#0D0F15] p-6 flex flex-col justify-between">
          <div>
            <h3 className="font-display text-lg font-semibold mb-3">Final Verdict</h3>
            <p className="text-[15px] text-[#F4F6FA] leading-relaxed">{report.finalVerdict}</p>
            <p className="text-xs text-[#8A92A6] mt-4 leading-relaxed">{report.methodologyNote}</p>
          </div>
          <div className="mt-6 pt-4 border-t border-white/[0.08] flex items-start gap-2.5 text-[11px] text-[#8A92A6] leading-relaxed">
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#A1A8B8]" />
            <span>{report.aiAssessmentDisclaimer}</span>
          </div>
        </div>
      </section>

      {/* Next 48 Hours — Reality-Check Checklist */}
      {next48Tasks.length > 0 && (
        <section className="border border-white/[0.1] bg-[#0D0F15] p-6 md:p-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2 mb-5">
            <div>
              <h3 className="font-display text-lg font-bold text-white">Next 48 Hours</h3>
              <p className="text-xs text-[#8A92A6] mt-0.5">
                Three concrete real-world validation tasks specific to this idea.
              </p>
            </div>
            <span className="font-mono-tabular text-xs text-[#A1A8B8]">
              {next48Tasks.filter((t) => completedTasks[t.id]).length} / {next48Tasks.length} completed
            </span>
          </div>

          <div className="divide-y divide-white/[0.07]">
            {next48Tasks.map((item, idx) => {
              const checked = Boolean(completedTasks[item.id]);
              return (
                <button
                  key={item.id || idx}
                  type="button"
                  onClick={() => toggleTask(item.id)}
                  className="w-full py-4 first:pt-0 last:pb-0 flex items-start gap-3.5 text-left group cursor-pointer"
                >
                  <span className="mt-0.5 shrink-0 text-[#8A92A6] group-hover:text-white">
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-[#FF2851]" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </span>
                  <div className="space-y-1.5 min-w-0">
                    <p
                      className={`text-sm font-medium leading-relaxed ${
                        checked ? 'line-through text-[#6C7385]' : 'text-[#F4F6FA]'
                      }`}
                    >
                      <span className="font-mono-tabular text-xs text-[#FF2851] mr-2">
                        0{idx + 1}.
                      </span>
                      {item.task}
                    </p>
                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#8A92A6]">
                      <span>
                        <strong className="text-[#C7CDD9] font-medium">Proof signal:</strong>{' '}
                        {item.successMetric}
                      </span>
                      <span>
                        <strong className="text-[#C7CDD9] font-medium">Why now:</strong>{' '}
                        {item.whyNow}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </article>
  );
}
