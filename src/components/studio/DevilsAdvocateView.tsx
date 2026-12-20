import { useState, useEffect } from 'react';
import { ArrowRight, HelpCircle, Scale } from 'lucide-react';
import type {
  AnalysisRecord,
  DevilsAdvocateSessionRecord,
} from '../../types/critiq.ts';

interface DevilsAdvocateViewProps {
  activeAnalysis: AnalysisRecord;
  session: DevilsAdvocateSessionRecord | null;
  generating: boolean;
  evaluating: boolean;
  submittingReality: boolean;
  onGenerateChallenge: () => void;
  onEvaluateAnswers: (sessionId: number, answers: Record<string, string>) => Promise<void>;
  onSubmitRealityAnswers: (answers: Record<string, string>) => Promise<void>;
}

export function DevilsAdvocateView({
  activeAnalysis,
  session,
  generating,
  evaluating,
  submittingReality,
  onGenerateChallenge,
  onEvaluateAnswers,
  onSubmitRealityAnswers,
}: DevilsAdvocateViewProps) {
  const [daAnswers, setDaAnswers] = useState<Record<string, string>>({});
  const [realityAnswers, setRealityAnswers] = useState<Record<string, string>>({});

  useEffect(() => {
    if (session?.answers) {
      setDaAnswers(session.answers);
    } else {
      setDaAnswers({});
    }
  }, [session?.id]);

  const handleDaSubmit = async () => {
    if (!session) return;
    await onEvaluateAnswers(session.id, daAnswers);
  };

  const handleRealitySubmit = async () => {
    await onSubmitRealityAnswers(realityAnswers);
  };

  const verdictBadgeColor = (v: string) => {
    if (v === 'convincing') return 'text-[#3B82F6]';
    if (v === 'partial') return 'text-[#EAB308]';
    return 'text-[#FF2E4C]';
  };

  return (
    <div className="space-y-10">
      {/* Section A: Devil's Advocate 5-Question Challenge */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-xl md:text-2xl font-bold text-white">
              Devil&apos;s Advocate Challenge
            </h2>
            <p className="text-sm text-[#A1A8B8] mt-1">
              Defend the five most fragile assumptions behind your idea. Answers are graded strictly for evidence vs. wishful thinking.
            </p>
          </div>
          <button
            type="button"
            onClick={onGenerateChallenge}
            disabled={generating}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FF2E4C] hover:bg-[#E02641] disabled:opacity-50 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Scale className="w-4 h-4" />
            {generating
              ? 'Generating 5 Questions...'
              : session
              ? 'Generate Fresh Challenge'
              : 'Start Interrogation'}
          </button>
        </div>

        {!session ? (
          <div className="border border-white/[0.08] bg-[#0D0F15] p-8 text-center space-y-3">
            <p className="text-sm font-semibold text-white">No interrogation active yet.</p>
            <p className="text-xs text-[#8A92A6] max-w-md mx-auto">
              Generate five specific questions targeting the exact assumptions carrying the highest risk in this analysis.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {session.evaluation && (
              <div className="border border-[#3B82F6]/35 bg-[#0D0F15] p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono-tabular text-[#60A5FA]">
                      Interrogation Readiness Verdict
                    </p>
                    <p className="text-sm text-white mt-1 leading-relaxed">
                      {session.evaluation.summaryVerdict}
                    </p>
                  </div>
                  <div className="font-mono-tabular text-3xl font-bold text-white shrink-0">
                    {session.evaluation.overallReadiness}
                    <span className="text-sm text-[#6C7385] font-normal"> / 100</span>
                  </div>
                </div>
                {session.evaluation.remainingBlindSpots.length > 0 && (
                  <div className="pt-4 border-t border-white/[0.08]">
                    <p className="text-xs font-semibold text-[#FF2E4C] mb-1.5">
                      Remaining Blind Spots
                    </p>
                    <ul className="space-y-1 text-xs text-[#C7CDD9]">
                      {session.evaluation.remainingBlindSpots.map((b, i) => (
                        <li key={i}>• {b}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            <div className="border border-white/[0.08] bg-[#0D0F15] divide-y divide-white/[0.07]">
              {session.questions.map((q, idx) => {
                const feedback = session.evaluation?.questionFeedback.find((f) => f.id === q.id);
                return (
                  <div key={q.id} className="p-6 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-1">
                        <p className="font-mono-tabular text-[11px] text-[#FF2E4C]">
                          Question {idx + 1} · Targets: {q.targetedAssumption}
                        </p>
                        <h3 className="text-[15px] font-semibold text-white leading-snug">
                          {q.question}
                        </h3>
                        <p className="text-xs text-[#8A92A6]">
                          Why fatal if unanswered: {q.whyFatalIfUnanswered}
                        </p>
                      </div>
                      {feedback && (
                        <div className="text-right font-mono-tabular shrink-0">
                          <p className={`text-xs font-semibold capitalize ${verdictBadgeColor(feedback.verdict)}`}>
                            {feedback.verdict}
                          </p>
                          <p className="text-sm font-bold text-white">{feedback.score}/100</p>
                        </div>
                      )}
                    </div>

                    <textarea
                      rows={3}
                      value={daAnswers[q.id] ?? ''}
                      onChange={(e) =>
                        setDaAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      placeholder="Write a concrete, evidence-backed response..."
                      className="w-full px-4 py-2.5 bg-[#08090D] border border-white/[0.12] focus:border-[#FF2E4C] focus:outline-none text-sm text-white placeholder:text-[#5B6275]"
                    />

                    {feedback && (
                      <p className="text-xs text-[#C7CDD9] bg-[#08090D] border border-white/[0.06] p-3 leading-relaxed">
                        <span className="text-[#8A92A6] font-medium">Examiner critique: </span>
                        {feedback.critique}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={handleDaSubmit}
                disabled={evaluating}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#FF2E4C] hover:bg-[#E02641] disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                {evaluating ? 'Grading Your Defense...' : 'Submit Defense for Evaluation'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Section B: Reality Check Follow-Up Questions */}
      {activeAnalysis.report.realityCheckQuestions.length > 0 && (
        <section className="border-t border-white/[0.08] pt-10 space-y-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-mono-tabular text-[#60A5FA]">
              <HelpCircle className="w-4 h-4" />
              Reality Check — Missing Evidence
            </div>
            <h2 className="font-display text-xl font-bold text-white">
              Close the information gaps before trusting the verdict
            </h2>
            <p className="text-xs text-[#8A92A6]">
              Answer what you know so CRITIQ can re-evaluate this version without making unsupported assumptions.
            </p>
          </div>

          <div className="border border-white/[0.08] bg-[#0D0F15] divide-y divide-white/[0.07]">
            {activeAnalysis.report.realityCheckQuestions.map((rq) => (
              <div key={rq.id} className="p-6 space-y-2.5">
                <p className="text-xs text-[#8A92A6]">Missing dimension: {rq.missingDimension}</p>
                <p className="text-sm font-semibold text-white">{rq.question}</p>
                <p className="text-xs text-[#A1A8B8]">{rq.whyItMatters}</p>
                <input
                  type="text"
                  value={realityAnswers[rq.id] ?? ''}
                  onChange={(e) =>
                    setRealityAnswers((prev) => ({ ...prev, [rq.id]: e.target.value }))
                  }
                  placeholder="Provide real data, or leave blank if genuinely unknown..."
                  className="w-full px-4 py-2.5 bg-[#08090D] border border-white/[0.12] focus:border-[#3B82F6] focus:outline-none text-sm text-white placeholder:text-[#5B6275]"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleRealitySubmit}
              disabled={submittingReality}
              className="inline-flex items-center gap-2 px-5 py-2.5 border border-[#3B82F6]/60 bg-[#3B82F6]/15 hover:bg-[#3B82F6]/25 disabled:opacity-50 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {submittingReality ? 'Updating Assessment...' : 'Re-Evaluate With This Context'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}
    </div>
  );
}
