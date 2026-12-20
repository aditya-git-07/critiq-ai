import { useState, type ChangeEvent, type FormEvent } from 'react';
import { ArrowRight, FileText, Flame, ShieldAlert, Upload } from 'lucide-react';
import type { CriticMode } from '../../types/critiq.ts';
import { CRITIC_PROFILES } from '../../data/sampleReports.ts';
import { validateIdeaInput } from '../../utils/scoring.ts';

interface NewCritiqueViewProps {
  onSubmit: (payload: {
    title: string;
    description: string;
    category: string;
    targetAudience: string;
    budgetConstraints: string;
    supportingContext: string;
    criticMode: CriticMode;
    savageMode: boolean;
  }) => Promise<void>;
  submitting: boolean;
  error: string | null;
}

const CATEGORIES = [
  'Startup / SaaS',
  'Business Plan',
  'Product Concept',
  'College / Capstone Project',
  'Research Proposal',
  'Marketing Strategy',
  'Technical Architecture',
  'Personal Decision',
  'Creative Concept',
];

const CRITIC_ORDER: CriticMode[] = ['investor', 'competitor', 'user', 'default'];

export function NewCritiqueView({ onSubmit, submitting, error }: NewCritiqueViewProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [targetAudience, setTargetAudience] = useState('');
  const [budgetConstraints, setBudgetConstraints] = useState('');
  const [supportingContext, setSupportingContext] = useState('');
  const [criticMode, setCriticMode] = useState<CriticMode>('investor');
  const [savageMode, setSavageMode] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 200 * 1024) {
      setValidationErrors(['Supporting document must be under 200 KB (plain text, Markdown, or CSV).']);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setSupportingContext((prev) => (prev ? `${prev}\n\n${content}` : content));
      setFileName(file.name);
      setValidationErrors([]);
    };
    reader.readAsText(file);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const check = validateIdeaInput({ title, description });
    if (!check.valid) {
      setValidationErrors(check.errors);
      return;
    }
    setValidationErrors([]);
    await onSubmit({
      title: title.trim(),
      description: description.trim(),
      category,
      targetAudience: targetAudience.trim(),
      budgetConstraints: budgetConstraints.trim(),
      supportingContext: supportingContext.trim(),
      criticMode,
      savageMode,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-5xl space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl md:text-3xl font-bold text-white tracking-tight">
            Critique Engine
          </h1>
          <p className="text-sm text-[#A1A8B8] mt-1">
            Submit any idea with honest constraints. Specific context produces sharper dissection.
          </p>
        </div>

        {/* SAVAGE MODE Toggle */}
        <button
          type="button"
          role="switch"
          aria-checked={savageMode}
          onClick={() => setSavageMode((prev) => !prev)}
          className={`inline-flex items-center gap-3 px-4 py-2.5 border text-sm font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
            savageMode
              ? 'border-[#FF2E4C] bg-[#FF2E4C]/15 text-white shadow-[0_0_24px_rgba(255,46,76,0.22)]'
              : 'border-white/[0.14] bg-[#0D0F15] text-[#A1A8B8] hover:text-white'
          }`}
        >
          <Flame className={`w-4 h-4 ${savageMode ? 'text-[#FF2E4C]' : 'text-[#6C7385]'}`} />
          <span>Savage Mode: {savageMode ? 'Active' : 'Off'}</span>
        </button>
      </div>

      {savageMode && (
        <div className="border border-[#FF2E4C]/40 bg-[#FF2E4C]/[0.07] px-5 py-3.5 text-xs text-[#FFD1D8] flex items-center gap-2.5">
          <Flame className="w-4 h-4 text-[#FF2E4C] shrink-0" />
          <span>
            No mercy mode enabled. Politeness and diplomatic hedging are stripped out while factual standards remain strict.
          </span>
        </div>
      )}

      {(error || validationErrors.length > 0) && (
        <div className="border border-[#FF2E4C]/45 bg-[#FF2E4C]/10 p-4 text-xs text-[#FFD1D8] space-y-1">
          <div className="flex items-center gap-2 font-semibold text-white">
            <ShieldAlert className="w-4 h-4 text-[#FF2E4C]" />
            Please review your submission
          </div>
          {error && <p>{error}</p>}
          {validationErrors.map((msg, i) => (
            <p key={i}>{msg}</p>
          ))}
        </div>
      )}

      {/* Select Critic Personality */}
      <section className="space-y-3">
        <label className="text-xs font-medium text-[#A1A8B8] block">
          Choose Critic Personality
        </label>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {CRITIC_ORDER.map((mode) => {
            const profile = CRITIC_PROFILES[mode];
            const selected = criticMode === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => setCriticMode(mode)}
                aria-pressed={selected}
                className={`p-4 text-left border transition-colors cursor-pointer flex flex-col justify-between gap-3 ${
                  selected
                    ? 'bg-[#131722] border-white/30'
                    : 'bg-[#0D0F15] border-white/[0.08] hover:border-white/[0.18]'
                }`}
              >
                <div>
                  <div className="flex items-baseline justify-between gap-2 mb-1">
                    <span className="font-display text-sm font-bold text-white">
                      {profile.name}
                    </span>
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{
                        backgroundColor: selected ? profile.accentColor : 'rgba(255,255,255,0.12)',
                      }}
                    />
                  </div>
                  <p className="text-[11px] font-medium" style={{ color: profile.accentColor }}>
                    {profile.role}
                  </p>
                </div>
                <p className="text-xs text-[#A1A8B8] leading-snug">
                  &ldquo;{profile.coreQuestion}&rdquo;
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Idea Inputs */}
      <section className="border border-white/[0.08] bg-[#0D0F15] p-6 md:p-8 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="md:col-span-2 space-y-2">
            <label htmlFor="idea-title" className="text-xs font-medium text-[#C7CDD9] block">
              Idea Title *
            </label>
            <input
              id="idea-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Automated Compliance Auditor for Seed-Stage Fintechs"
              maxLength={140}
              className="w-full px-4 py-3 bg-[#08090D] border border-white/[0.12] focus:border-[#FF2E4C] focus:outline-none text-sm text-white placeholder:text-[#5B6275]"
              required
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="idea-category" className="text-xs font-medium text-[#C7CDD9] block">
              Category
            </label>
            <select
              id="idea-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-4 py-3 bg-[#08090D] border border-white/[0.12] focus:border-[#FF2E4C] focus:outline-none text-sm text-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="space-y-2">
          <label htmlFor="idea-description" className="text-xs font-medium text-[#C7CDD9] block">
            Idea Description *
          </label>
          <textarea
            id="idea-description"
            rows={7}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Explain what it is, how it works, who pays for it, how you plan to distribute it, and why it should win. The more honest detail you provide, the deeper and more useful the critique."
            className="w-full px-4 py-3 bg-[#08090D] border border-white/[0.12] focus:border-[#FF2E4C] focus:outline-none text-sm text-white placeholder:text-[#5B6275] leading-relaxed resize-y"
            required
          />
          <p className="text-[11px] text-[#6C7385] font-mono-tabular">
            {description.trim().length} characters · Minimum 25 recommended 150+
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2">
            <label htmlFor="idea-audience" className="text-xs font-medium text-[#C7CDD9] block">
              Target Audience (optional)
            </label>
            <input
              id="idea-audience"
              type="text"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder="e.g., Solo developers shipping B2B micro-SaaS"
              className="w-full px-4 py-2.5 bg-[#08090D] border border-white/[0.12] focus:border-[#FF2E4C] focus:outline-none text-sm text-white placeholder:text-[#5B6275]"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="idea-budget" className="text-xs font-medium text-[#C7CDD9] block">
              Budget / Resource Constraints (optional)
            </label>
            <input
              id="idea-budget"
              type="text"
              value={budgetConstraints}
              onChange={(e) => setBudgetConstraints(e.target.value)}
              placeholder="e.g., $15k bootstrapped, 2 part-time engineers, 3-month runway"
              className="w-full px-4 py-2.5 bg-[#08090D] border border-white/[0.12] focus:border-[#FF2E4C] focus:outline-none text-sm text-white placeholder:text-[#5B6275]"
            />
          </div>
        </div>

        <div className="space-y-2 pt-2 border-t border-white/[0.06]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="idea-context" className="text-xs font-medium text-[#C7CDD9] block">
              Supporting Notes / Research Excerpt (optional)
            </label>
            <label className="inline-flex items-center gap-1.5 text-xs text-[#60A5FA] hover:text-white cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Upload .txt / .md / .csv</span>
              <input
                type="file"
                accept=".txt,.md,.csv,.json"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>
          {fileName && (
            <p className="text-xs text-[#A1A8B8] flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#3B82F6]" />
              Loaded: {fileName}
            </p>
          )}
          <textarea
            id="idea-context"
            rows={3}
            value={supportingContext}
            onChange={(e) => setSupportingContext(e.target.value)}
            placeholder="Paste customer interview snippets, pricing hypotheses, technical constraints, or competitor observations..."
            className="w-full px-4 py-2.5 bg-[#08090D] border border-white/[0.12] focus:border-[#FF2E4C] focus:outline-none text-xs text-white placeholder:text-[#5B6275] leading-relaxed resize-y"
          />
        </div>

        <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <p className="text-xs text-[#6C7385]">
            Running <span className="text-[#E5E9F0]">{CRITIC_PROFILES[criticMode].name}</span>
            {savageMode ? ' in Savage Mode' : ''}. Saved automatically to your history.
          </p>
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-2.5 px-7 py-3.5 bg-[#FF2E4C] hover:bg-[#E02641] disabled:opacity-60 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {submitting ? 'Dissecting Idea...' : 'Launch Stress Test'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {submitting && (
        <div className="border border-white/[0.1] bg-[#0D0F15] p-6 space-y-2">
          <p className="text-sm font-semibold text-white">
            Evaluating thesis structure and attacking hidden assumptions...
          </p>
          <p className="text-xs text-[#8A92A6]">
            CRITIQ parses your constraints first, applies {CRITIC_PROFILES[criticMode].name}, separates evidence from estimates, and scores all 7 dimensions. Typically 8–20 seconds.
          </p>
        </div>
      )}
    </form>
  );
}
