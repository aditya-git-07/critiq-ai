import { useState, type FormEvent } from 'react';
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
import { ArrowRight, Flame, ShieldAlert } from 'lucide-react';
import type { ComparisonHistoryRecord } from '../../types/critiq.ts';

interface CompareIdeasViewProps {
  history: ComparisonHistoryRecord[];
  activeComparison: ComparisonHistoryRecord | null;
  submitting: boolean;
  error: string | null;
  onCompare: (payload: {
    ideaATitle: string;
    ideaADescription: string;
    ideaBTitle: string;
    ideaBDescription: string;
    savageMode: boolean;
  }) => Promise<void>;
  onSelectHistory: (record: ComparisonHistoryRecord) => void;
}

export function CompareIdeasView({
  history,
  activeComparison,
  submitting,
  error,
  onCompare,
  onSelectHistory,
}: CompareIdeasViewProps) {
  const [ideaATitle, setIdeaATitle] = useState('');
  const [ideaADescription, setIdeaADescription] = useState('');
  const [ideaBTitle, setIdeaBTitle] = useState('');
  const [ideaBDescription, setIdeaBDescription] = useState('');
  const [savageMode, setSavageMode] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (ideaATitle.trim().length < 2 || ideaBTitle.trim().length < 2) {
      setFormError('Please provide titles for both Idea A and Idea B.');
      return;
    }
    if (ideaADescription.trim().length < 20 || ideaBDescription.trim().length < 20) {
      setFormError('Describe each idea in at least 20 characters for a meaningful comparison.');
      return;
    }
    setFormError(null);
    await onCompare({
      ideaATitle: ideaATitle.trim(),
      ideaADescription: ideaADescription.trim(),
      ideaBTitle: ideaBTitle.trim(),
      ideaBDescription: ideaBDescription.trim(),
      savageMode,
    });
  };

  return (
    <div className="space-y-10 max-w-6xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-white tracking-tight">
            Idea Comparison
          </h1>
          <p className="text-sm text-[#A1A8B8] mt-1">
            Pit two concepts head-to-head across feasibility, risk exposure, execution complexity, and competitive positioning.
          </p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={savageMode}
          onClick={() => setSavageMode((p) => !p)}
          className={`inline-flex items-center gap-2.5 px-4 py-2 border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
            savageMode
              ? 'border-[#FF2E4C] bg-[#FF2E4C]/15 text-white'
              : 'border-white/[0.14] bg-[#0D0F15] text-[#A1A8B8]'
          }`}
        >
          <Flame className={`w-3.5 h-3.5 ${savageMode ? 'text-[#FF2E4C]' : 'text-[#6C7385]'}`} />
          Savage Mode: {savageMode ? 'On' : 'Off'}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {(error || formError) && (
          <div className="border border-[#FF2E4C]/40 bg-[#FF2E4C]/10 p-3.5 text-xs text-[#FFD1D8] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#FF2E4C] shrink-0" />
            <span>{formError || error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="border border-white/[0.08] bg-[#0D0F15] p-6 space-y-4">
            <p className="text-xs font-mono-tabular text-[#FF2E4C]">Idea A</p>
            <input
              type="text"
              value={ideaATitle}
              onChange={(e) => setIdeaATitle(e.target.value)}
              placeholder="Title for Idea A"
              className="w-full px-4 py-2.5 bg-[#08090D] border border-white/[0.12] focus:border-[#FF2E4C] focus:outline-none text-sm text-white placeholder:text-[#5B6275]"
            />
            <textarea
              rows={5}
              value={ideaADescription}
              onChange={(e) => setIdeaADescription(e.target.value)}
              placeholder="Core proposition, target user, business model, and key constraints..."
              className="w-full px-4 py-2.5 bg-[#08090D] border border-white/[0.12] focus:border-[#FF2E4C] focus:outline-none text-sm text-white placeholder:text-[#5B6275]"
            />
          </div>

          <div className="border border-white/[0.08] bg-[#0D0F15] p-6 space-y-4">
            <p className="text-xs font-mono-tabular text-[#3B82F6]">Idea B</p>
            <input
              type="text"
              value={ideaBTitle}
              onChange={(e) => setIdeaBTitle(e.target.value)}
              placeholder="Title for Idea B"
              className="w-full px-4 py-2.5 bg-[#08090D] border border-white/[0.12] focus:border-[#3B82F6] focus:outline-none text-sm text-white placeholder:text-[#5B6275]"
            />
            <textarea
              rows={5}
              value={ideaBDescription}
              onChange={(e) => setIdeaBDescription(e.target.value)}
              placeholder="Core proposition, target user, business model, and key constraints..."
              className="w-full px-4 py-2.5 bg-[#08090D] border border-white/[0.12] focus:border-[#3B82F6] focus:outline-none text-sm text-white placeholder:text-[#5B6275]"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-7 py-3 bg-[#FF2E4C] hover:bg-[#E02641] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            {submitting ? 'Comparing Both Ideas...' : 'Run Head-to-Head Comparison'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </form>

      {activeComparison && (
        <section className="border border-white/[0.1] bg-[#0D0F15] p-6 md:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/[0.08] pb-5">
            <div className="space-y-1">
              <p className="text-xs font-mono-tabular text-[#8A92A6]">
                Comparison Verdict · Edge: <span className="text-white font-semibold">{activeComparison.result.winnerLabel}</span>
              </p>
              <h2 className="font-display text-xl font-bold text-white">
                {activeComparison.ideaATitle} vs. {activeComparison.ideaBTitle}
              </h2>
            </div>
            <div className="flex items-center gap-6 font-mono-tabular shrink-0">
              <div>
                <p className="text-[11px] text-[#FF2E4C]">Idea A</p>
                <p className="text-2xl font-bold text-white">{activeComparison.result.ideaAScore}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#3B82F6]">Idea B</p>
                <p className="text-2xl font-bold text-white">{activeComparison.result.ideaBScore}</p>
              </div>
            </div>
          </div>

          <p className="text-sm text-[#E5E9F0] leading-relaxed">
            {activeComparison.result.executiveSummary}
          </p>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={activeComparison.result.dimensions}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="dimension" tick={{ fill: '#A1A8B8', fontSize: 11 }} />
                <YAxis domain={[0, 100]} tick={{ fill: '#6C7385', fontSize: 10 }} width={32} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#12151E',
                    border: '1px solid rgba(255,255,255,0.12)',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="ideaAScore" name={activeComparison.ideaATitle} fill="#FF2E4C" />
                <Bar dataKey="ideaBScore" name={activeComparison.ideaBTitle} fill="#3B82F6" />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-white/[0.08]">
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#FF2E4C]">
                {activeComparison.ideaATitle}
              </h3>
              <ul className="space-y-1 text-xs text-[#C7CDD9]">
                {activeComparison.result.ideaAStrengths.map((s, i) => (
                  <li key={i}>+ {s}</li>
                ))}
              </ul>
              <ul className="space-y-1 text-xs text-[#E4A5AE]">
                {activeComparison.result.ideaARisks.map((r, i) => (
                  <li key={i}>− {r}</li>
                ))}
              </ul>
            </div>
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[#3B82F6]">
                {activeComparison.ideaBTitle}
              </h3>
              <ul className="space-y-1 text-xs text-[#C7CDD9]">
                {activeComparison.result.ideaBStrengths.map((s, i) => (
                  <li key={i}>+ {s}</li>
                ))}
              </ul>
              <ul className="space-y-1 text-xs text-[#E4A5AE]">
                {activeComparison.result.ideaBRisks.map((r, i) => (
                  <li key={i}>− {r}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="pt-4 border-t border-white/[0.08] text-xs text-[#A1A8B8] leading-relaxed">
            <span className="text-white font-semibold">Strategic verdict: </span>
            {activeComparison.result.strategicVerdict}
          </div>
        </section>
      )}

      {history.length > 0 && (
        <section className="border border-white/[0.08] bg-[#0D0F15] p-6 space-y-3">
          <h3 className="font-display text-base font-semibold text-white">Past Comparisons</h3>
          <div className="divide-y divide-white/[0.07]">
            {history.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => onSelectHistory(h)}
                className="w-full py-3 flex items-center justify-between gap-4 text-left hover:text-white transition-colors cursor-pointer"
              >
                <span className="text-sm text-[#E5E9F0] truncate">
                  {h.ideaATitle} vs. {h.ideaBTitle}
                </span>
                <span className="font-mono-tabular text-xs text-[#A1A8B8] whitespace-nowrap shrink-0">
                  Edge: {h.result.winnerLabel} · {new Date(h.createdAt).toLocaleDateString()}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
