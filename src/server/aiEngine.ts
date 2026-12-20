import { GoogleGenAI } from '@google/genai';
import type {
  ComparisonDelta,
  CriticMode,
  CritiqueReport,
  DevilsAdvocateEvaluation,
  DevilsAdvocateQuestion,
  HeadToHeadComparisonResult,
  MarketEvidence,
  MarketEvidenceSource,
  RefinementProposal,
  RefinementSuggestion,
} from '../types/critiq.ts';
import {
  computeDimensionDeltas,
  computeScoreSpread,
  isSafeExternalUrl,
  normalizeReport,
} from '../utils/scoring.ts';
import {
  buildRequestHash,
  getCachedResult,
  MODEL_CONFIG,
  resolveModelTier,
  setCachedResult,
} from './aiCache.ts';
import {
  CRITIC_SYSTEM_PROMPTS,
  DEVILS_ADVOCATE_EVAL_PROMPT,
  DEVILS_ADVOCATE_PROMPT,
  IDEA_COMPARISON_PROMPT,
  MULTI_CRITIC_SYNTHESIS_PROMPT,
  REFINEMENT_SYSTEM_PROMPT,
  RETEST_COMPARISON_SYSTEM_PROMPT,
  SAVAGE_MODE_INSTRUCTION,
} from './prompts.ts';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

async function callJsonInteraction<T>(options: {
  model: string;
  systemInstruction: string;
  input: string;
  schema: Record<string, unknown>;
  thinkingLevel?: 'minimal' | 'low' | 'medium' | 'high';
}): Promise<T> {
  const ai = getClient();
  const maxAttempts = 2;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const interaction = await ai.interactions.create({
        model: options.model,
        input: options.input,
        system_instruction: options.systemInstruction,
        store: false,
        generation_config: {
          thinking_level: options.thinkingLevel ?? 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: options.schema,
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        throw new Error('AI engine returned an empty response.');
      }

      const cleaned = raw.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
      return JSON.parse(cleaned) as T;
    } catch (err) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient =
        msg.includes('503') || msg.includes('500') || msg.includes('DEADLINE_EXCEEDED');
      if (isTransient && attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 800 * attempt));
        continue;
      }
      break;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('AI analysis request failed.');
}

const UNVERIFIED_FALLBACK_EVIDENCE: MarketEvidence = {
  status: 'unverified',
  badgeLabel: 'Unverified — Live search unavailable',
  summary: 'Live web search was unavailable or returned no verified citations; critique relies on structural reasoning only.',
  sources: [],
};

/**
 * Lightweight pre-critique Google Search grounding step pulling 2–3 real-world signals
 * (competitors, pricing ranges, known failure modes). Safely falls back on timeout/empty results.
 */
async function gatherMarketEvidence(params: {
  title: string;
  category: string;
  description: string;
}): Promise<MarketEvidence> {
  const cacheKey = buildRequestHash('market_evidence', {
    title: params.title,
    category: params.category,
    description: params.description.slice(0, 600),
  });
  const cached = getCachedResult<MarketEvidence>(cacheKey);
  if (cached) return cached;

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const ai = getClient();
    const queryPrompt = `Provide a brief 2-3 sentence factual market reality check for this concept. Identify 2-3 direct competitors, typical pricing ranges, or known industry failure modes with web sources. Stay concise and factual.

Idea: ${params.title}
Category: ${params.category}
Summary: ${params.description.slice(0, 500)}`;

    const searchPromise = ai.interactions.create({
      model: MODEL_CONFIG.grounding,
      input: queryPrompt,
      tools: [{ type: 'google_search' }],
      store: false,
    });

    const timeoutPromise = new Promise<never>((_resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Market evidence grounding timed out')), 12000);
    });

    const interaction = await Promise.race([searchPromise, timeoutPromise]);

    const summary = (interaction.output_text ?? '').trim();
    const seen = new Set<string>();
    const sources: MarketEvidenceSource[] = [];

    const steps = Array.isArray((interaction as { steps?: unknown[] }).steps)
      ? ((interaction as { steps: Array<{ type?: string; content?: unknown[] }> }).steps)
      : [];

    for (const step of steps) {
      if (step?.type !== 'model_output' || !Array.isArray(step.content)) continue;
      for (const block of step.content) {
        const typedBlock = block as {
          type?: string;
          annotations?: Array<{ type?: string; url?: string; title?: string }>;
        };
        if (typedBlock?.type !== 'text' || !Array.isArray(typedBlock.annotations)) continue;
        for (const ann of typedBlock.annotations) {
          if (ann?.type === 'url_citation' && ann.url && isSafeExternalUrl(ann.url)) {
            if (seen.has(ann.url)) continue;
            seen.add(ann.url);
            let fallbackTitle = ann.title?.trim() || '';
            if (!fallbackTitle) {
              try {
                fallbackTitle = new URL(ann.url).hostname.replace(/^www\./, '');
              } catch {
                fallbackTitle = 'Source';
              }
            }
            sources.push({
              title: fallbackTitle,
              url: ann.url,
              signalType: sources.length === 0 ? 'competitor' : sources.length === 1 ? 'pricing' : 'failure_mode',
            });
            if (sources.length >= 3) break;
          }
        }
        if (sources.length >= 3) break;
      }
      if (sources.length >= 3) break;
    }

    if (sources.length === 0 && !summary) {
      return UNVERIFIED_FALLBACK_EVIDENCE;
    }

    const evidence: MarketEvidence =
      sources.length > 0
        ? {
            status: 'verified',
            badgeLabel: `${sources.length} live signal${sources.length === 1 ? '' : 's'} cited`,
            summary: summary.slice(0, 600) || 'Grounded market signals retrieved from live web search.',
            sources,
          }
        : {
            ...UNVERIFIED_FALLBACK_EVIDENCE,
            summary: summary.slice(0, 450) || UNVERIFIED_FALLBACK_EVIDENCE.summary,
          };

    setCachedResult(cacheKey, evidence, 1000 * 60 * 60);
    return evidence;
  } catch (err) {
    console.warn('Market evidence grounding fallback triggered:', err instanceof Error ? err.message : err);
    return UNVERIFIED_FALLBACK_EVIDENCE;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const CRITIQUE_REPORT_SCHEMA = {
  type: 'object',
  properties: {
    ideaSummary: { type: 'string' },
    executiveVerdict: { type: 'string' },
    brutalOpeningLine: { type: 'string' },
    verdictTag: {
      type: 'string',
      enum: [
        'Do Not Build As-Is',
        'High Risk Pivot Required',
        'Promising With Major Gaps',
        'Viable Foundation',
        'Strong Conviction',
      ],
    },
    overallScore: { type: 'integer' },
    dimensions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          key: {
            type: 'string',
            enum: [
              'feasibility',
              'marketPotential',
              'originality',
              'execution',
              'scalability',
              'risk',
              'clarity',
            ],
          },
          label: { type: 'string' },
          question: { type: 'string' },
          score: { type: 'integer' },
          rawRiskExposure: { type: 'integer' },
          reasoning: { type: 'string' },
          epistemicType: { type: 'string', enum: ['evidence', 'estimate', 'unknown'] },
        },
        required: ['key', 'label', 'question', 'score', 'reasoning', 'epistemicType'],
      },
    },
    biggestFailureReason: {
      type: 'object',
      properties: {
        headline: { type: 'string' },
        analysis: { type: 'string' },
        severityScore: { type: 'integer' },
      },
      required: ['headline', 'analysis', 'severityScore'],
    },
    strengths: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          explanation: { type: 'string' },
          epistemicType: { type: 'string', enum: ['evidence', 'estimate', 'unknown'] },
        },
        required: ['title', 'explanation', 'epistemicType'],
      },
    },
    weaknesses: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          severity: { type: 'string', enum: ['critical', 'high', 'medium', 'low'] },
          explanation: { type: 'string' },
          impact: { type: 'string' },
          epistemicType: { type: 'string', enum: ['evidence', 'estimate', 'unknown'] },
          fixHint: { type: 'string' },
        },
        required: ['id', 'title', 'severity', 'explanation', 'impact', 'epistemicType', 'fixHint'],
      },
    },
    hiddenAssumptions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          assumption: { type: 'string' },
          whyDangerous: { type: 'string' },
          howToTest: { type: 'string' },
          epistemicType: { type: 'string', enum: ['evidence', 'estimate', 'unknown'] },
        },
        required: ['assumption', 'whyDangerous', 'howToTest', 'epistemicType'],
      },
    },
    failureScenarios: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          scenario: { type: 'string' },
          trigger: { type: 'string' },
          consequence: { type: 'string' },
          likelihood: { type: 'string', enum: ['critical', 'high', 'medium', 'low'] },
        },
        required: ['scenario', 'trigger', 'consequence', 'likelihood'],
      },
    },
    competitiveThreats: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          threat: { type: 'string' },
          source: { type: 'string' },
          exploitationVector: { type: 'string' },
        },
        required: ['threat', 'source', 'exploitationVector'],
      },
    },
    unansweredQuestions: {
      type: 'array',
      items: { type: 'string' },
    },
    immediateImprovements: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          priority: { type: 'integer' },
          action: { type: 'string' },
          expectedImpact: { type: 'string' },
          effort: { type: 'string', enum: ['low', 'medium', 'high'] },
        },
        required: ['id', 'priority', 'action', 'expectedImpact', 'effort'],
      },
    },
    realityCheckQuestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          question: { type: 'string' },
          whyItMatters: { type: 'string' },
          missingDimension: { type: 'string' },
        },
        required: ['id', 'question', 'whyItMatters', 'missingDimension'],
      },
    },
    next48Hours: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          stepNumber: { type: 'integer' },
          task: { type: 'string' },
          successMetric: { type: 'string' },
          whyNow: { type: 'string' },
        },
        required: ['id', 'stepNumber', 'task', 'successMetric', 'whyNow'],
      },
    },
    finalVerdict: { type: 'string' },
    methodologyNote: { type: 'string' },
    aiAssessmentDisclaimer: { type: 'string' },
  },
  required: [
    'ideaSummary',
    'executiveVerdict',
    'brutalOpeningLine',
    'verdictTag',
    'overallScore',
    'dimensions',
    'biggestFailureReason',
    'strengths',
    'weaknesses',
    'hiddenAssumptions',
    'failureScenarios',
    'competitiveThreats',
    'unansweredQuestions',
    'immediateImprovements',
    'realityCheckQuestions',
    'next48Hours',
    'finalVerdict',
    'methodologyNote',
    'aiAssessmentDisclaimer',
  ],
};

export interface IdeaEvaluationInput {
  title: string;
  description: string;
  category: string;
  targetAudience?: string | null;
  budgetConstraints?: string | null;
  supportingContext?: string | null;
  criticMode: CriticMode;
  savageMode: boolean;
  priorRealityAnswers?: string;
  workload?: 'single_critique' | 'multi_critic';
  hasFounderPass?: boolean;
  bypassCache?: boolean;
}

export async function generateCritiqueReport(
  payload: IdeaEvaluationInput,
): Promise<CritiqueReport> {
  const tierInfo = resolveModelTier({
    workload: payload.workload ?? 'single_critique',
    savageMode: payload.savageMode,
    hasFounderPass: payload.hasFounderPass,
  });

  const cacheKey = buildRequestHash('critique_report', {
    title: payload.title,
    description: payload.description,
    category: payload.category,
    targetAudience: payload.targetAudience ?? '',
    budgetConstraints: payload.budgetConstraints ?? '',
    supportingContext: payload.supportingContext ?? '',
    criticMode: payload.criticMode,
    savageMode: payload.savageMode,
    priorRealityAnswers: payload.priorRealityAnswers ?? '',
    tier: tierInfo.tier,
  });

  if (!payload.bypassCache) {
    const cached = getCachedResult<CritiqueReport>(cacheKey);
    if (cached) {
      return { ...cached, cacheHit: true };
    }
  }

  // Gather lightweight real-world market signals before critique (safe fallback on failure)
  const marketEvidence = await gatherMarketEvidence({
    title: payload.title,
    category: payload.category,
    description: payload.description,
  });

  const evidenceContext =
    marketEvidence.status === 'verified'
      ? `LIVE MARKET EVIDENCE (integrate these real-world signals bluntly into your critique where relevant):\n${marketEvidence.summary}\nSources:\n${marketEvidence.sources.map((s) => `- ${s.title} (${s.url})`).join('\n')}\n`
      : 'LIVE MARKET EVIDENCE: Live search unavailable. Explicitly keep empirical claims marked as estimates/unknowns.\n';

  const systemInstruction =
    CRITIC_SYSTEM_PROMPTS[payload.criticMode] +
    (payload.savageMode ? `\n${SAVAGE_MODE_INSTRUCTION}` : '');

  const prompt = `Analyze this idea strictly from your assigned critic perspective.

IDEA TITLE: ${payload.title}
CATEGORY: ${payload.category}
TARGET AUDIENCE: ${payload.targetAudience?.trim() || 'Not specified (flag as unknown if critical)'}
BUDGET / RESOURCE CONSTRAINTS: ${payload.budgetConstraints?.trim() || 'Not specified (flag as unknown if critical)'}
${payload.supportingContext?.trim() ? `SUPPORTING CONTEXT / NOTES:\n${payload.supportingContext.trim()}\n` : ''}${payload.priorRealityAnswers ? `USER ANSWERS TO FOLLOW-UP QUESTIONS:\n${payload.priorRealityAnswers}\n` : ''}${evidenceContext}
IDEA DESCRIPTION:
${payload.description}

Return EXACTLY all 7 dimensions using these keys and labels:
1. feasibility — "Feasibility" — "Can it actually be built?"
2. marketPotential — "Market Potential" — "Is there genuine demand?"
3. originality — "Originality" — "What makes it different?"
4. execution — "Execution" — "Can the creator execute it?"
5. scalability — "Scalability" — "Can it grow?"
6. risk — "Risk" — "How exposed is it to failure?" (score = resilience 0-100; include rawRiskExposure = 100 - score)
7. clarity — "Clarity" — "Is the concept well-defined?"

Provide:
- brutalOpeningLine: ONE devastating, sharp, quotable single-sentence verdict (under 145 chars) fit for a shareable Roast Card. Keep it blunt and specific to this idea.
- 3–4 concrete strengths worth preserving (or 2 if truly weak).
- 4–6 critical weaknesses ranked from highest severity down.
- 3–4 hidden assumptions with concrete falsification tests.
- 3 failure scenarios.
- 2–4 competitive threats / substitutes.
- 4–5 unanswered questions.
- 3–5 immediate actionable improvements ordered by priority.
- 3–4 reality check follow-up questions identifying missing data before a final verdict can be trusted.
- next48Hours: EXACTLY 3 ultra-concrete, real-world validation tasks executable inside the next 48 hours tailored specifically to THIS idea (e.g. cold pre-sell outreach, specific user interview script, pricing test)—NO generic advice like "do more research".
- One unmistakable biggestFailureReason identifying the SINGLE most consequential weakness.`;

  const rawReport = await callJsonInteraction<CritiqueReport>({
    model: tierInfo.model,
    systemInstruction,
    input: prompt,
    schema: CRITIQUE_REPORT_SCHEMA,
    thinkingLevel: tierInfo.thinkingLevel,
  });

  const normalized = normalizeReport({
    ...rawReport,
    marketEvidence,
    modelTier: tierInfo.tier,
    modelUsed: tierInfo.model,
    cacheHit: false,
  });

  setCachedResult(cacheKey, normalized);
  return normalized;
}

export async function generateRefinementProposal(params: {
  title: string;
  description: string;
  category: string;
  targetAudience?: string | null;
  budgetConstraints?: string | null;
  report: CritiqueReport;
  savageMode: boolean;
}): Promise<RefinementProposal> {
  const schema = {
    type: 'object',
    properties: {
      identifiedProblems: { type: 'array', items: { type: 'string' } },
      suggestions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            targetWeakness: { type: 'string' },
            changeTitle: { type: 'string' },
            changeDescription: { type: 'string' },
            rationale: { type: 'string' },
            expectedScoreImpact: { type: 'string' },
            category: {
              type: 'string',
              enum: ['positioning', 'monetization', 'execution', 'product', 'defensibility', 'risk'],
            },
          },
          required: [
            'id',
            'targetWeakness',
            'changeTitle',
            'changeDescription',
            'rationale',
            'expectedScoreImpact',
            'category',
          ],
        },
      },
      refinedTitle: { type: 'string' },
      refinedDescription: { type: 'string' },
      refinedTargetAudience: { type: 'string' },
      changeSummary: { type: 'string' },
      improvementsAchieved: { type: 'array', items: { type: 'string' } },
      preservedVisionNotes: { type: 'string' },
    },
    required: [
      'identifiedProblems',
      'suggestions',
      'refinedTitle',
      'refinedDescription',
      'refinedTargetAudience',
      'changeSummary',
      'improvementsAchieved',
      'preservedVisionNotes',
    ],
  };

  const prompt = `Original Idea:
Title: ${params.title}
Category: ${params.category}
Target Audience: ${params.targetAudience || 'Not specified'}
Budget / Constraints: ${params.budgetConstraints || 'Not specified'}
Description:
${params.description}

Critique Report To Address:
Overall Score: ${params.report.overallScore}/100 (${params.report.verdictTag})
Biggest Failure Reason: ${params.report.biggestFailureReason.headline} — ${params.report.biggestFailureReason.analysis}
Critical Weaknesses:
${params.report.weaknesses.map((w) => `- [${w.severity.toUpperCase()}] ${w.title}: ${w.explanation}`).join('\n')}
Hidden Assumptions:
${params.report.hiddenAssumptions.map((a) => `- ${a.assumption} (${a.whyDangerous})`).join('\n')}

Generate a targeted refinement proposal that preserves the core vision while fixing the biggest structural weaknesses.`;

  const tierInfo = resolveModelTier({ workload: 'reformat_refinement' });
  const cacheKey = buildRequestHash('refinement_proposal', {
    title: params.title,
    description: params.description,
    score: params.report.overallScore,
    savageMode: params.savageMode,
  });
  const cached = getCachedResult<RefinementProposal>(cacheKey);
  if (cached) return cached;

  const proposal = await callJsonInteraction<RefinementProposal>({
    model: tierInfo.model,
    systemInstruction:
      REFINEMENT_SYSTEM_PROMPT + (params.savageMode ? '\nKeep language crisp and direct.' : ''),
    input: prompt,
    schema,
    thinkingLevel: tierInfo.thinkingLevel,
  });
  setCachedResult(cacheKey, proposal);
  return proposal;
}

export async function generateComparisonDelta(params: {
  previousReport: CritiqueReport;
  newReport: CritiqueReport;
  appliedSuggestions: RefinementSuggestion[];
  changeSummary: string;
}): Promise<ComparisonDelta> {
  const schema = {
    type: 'object',
    properties: {
      weaknessesResolved: { type: 'array', items: { type: 'string' } },
      weaknessesRemaining: { type: 'array', items: { type: 'string' } },
      newRisksIntroduced: { type: 'array', items: { type: 'string' } },
      verdictShift: { type: 'string' },
    },
    required: ['weaknessesResolved', 'weaknessesRemaining', 'newRisksIntroduced', 'verdictShift'],
  };

  const prompt = `Compare the original critique (V_prev) with the re-test critique (V_new).

V_prev Score: ${params.previousReport.overallScore}/100
V_prev Biggest Failure: ${params.previousReport.biggestFailureReason.headline}
V_prev Weaknesses:
${params.previousReport.weaknesses.map((w) => `- ${w.title} (${w.severity})`).join('\n')}

Changes Made:
${params.changeSummary}
${params.appliedSuggestions.map((s) => `- ${s.changeTitle}: ${s.customEdit || s.changeDescription}`).join('\n')}

V_new Score: ${params.newReport.overallScore}/100
V_new Biggest Failure: ${params.newReport.biggestFailureReason.headline}
V_new Weaknesses:
${params.newReport.weaknesses.map((w) => `- ${w.title} (${w.severity})`).join('\n')}`;

  const tierInfo = resolveModelTier({ workload: 'retest_delta' });
  const qualitative = await callJsonInteraction<{
    weaknessesResolved: string[];
    weaknessesRemaining: string[];
    newRisksIntroduced: string[];
    verdictShift: string;
  }>({
    model: tierInfo.model,
    systemInstruction: RETEST_COMPARISON_SYSTEM_PROMPT,
    input: prompt,
    schema,
    thinkingLevel: tierInfo.thinkingLevel,
  });

  return {
    previousScore: params.previousReport.overallScore,
    newScore: params.newReport.overallScore,
    scoreDelta: params.newReport.overallScore - params.previousReport.overallScore,
    dimensionDeltas: computeDimensionDeltas(
      params.previousReport.dimensions,
      params.newReport.dimensions,
    ),
    weaknessesResolved: qualitative.weaknessesResolved,
    weaknessesRemaining: qualitative.weaknessesRemaining,
    newRisksIntroduced: qualitative.newRisksIntroduced,
    verdictShift: qualitative.verdictShift,
  };
}

export async function generateMultiCriticSynthesis(params: {
  title: string;
  reports: { mode: CriticMode; report: CritiqueReport }[];
}): Promise<{
  averageScore: number;
  scoreSpread: number;
  consensusWeaknesses: string[];
  keyDisagreements: { topic: string; positions: string }[];
  unifiedRecommendation: string;
}> {
  const { average, spread } = computeScoreSpread(params.reports.map((r) => r.report.overallScore));

  const schema = {
    type: 'object',
    properties: {
      consensusWeaknesses: { type: 'array', items: { type: 'string' } },
      keyDisagreements: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            topic: { type: 'string' },
            positions: { type: 'string' },
          },
          required: ['topic', 'positions'],
        },
      },
      unifiedRecommendation: { type: 'string' },
    },
    required: ['consensusWeaknesses', 'keyDisagreements', 'unifiedRecommendation'],
  };

  const prompt = `Idea: ${params.title}
Panel Verdicts:
${params.reports
  .map(
    (r) => `--- ${r.mode.toUpperCase()} (${r.report.overallScore}/100, ${r.report.verdictTag}) ---
Executive Verdict: ${r.report.executiveVerdict}
Biggest Failure: ${r.report.biggestFailureReason.headline}
Top Weaknesses: ${r.report.weaknesses.slice(0, 3).map((w) => w.title).join('; ')}`,
  )
  .join('\n\n')}`;

  const tierInfo = resolveModelTier({ workload: 'multi_critic' });
  const synth = await callJsonInteraction<{
    consensusWeaknesses: string[];
    keyDisagreements: { topic: string; positions: string }[];
    unifiedRecommendation: string;
  }>({
    model: tierInfo.model,
    systemInstruction: MULTI_CRITIC_SYNTHESIS_PROMPT,
    input: prompt,
    schema,
    thinkingLevel: tierInfo.thinkingLevel,
  });

  return {
    averageScore: average,
    scoreSpread: spread,
    ...synth,
  };
}

export async function generateDevilsAdvocateQuestions(params: {
  title: string;
  description: string;
  report: CritiqueReport;
  savageMode: boolean;
}): Promise<DevilsAdvocateQuestion[]> {
  const schema = {
    type: 'object',
    properties: {
      questions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            question: { type: 'string' },
            targetedAssumption: { type: 'string' },
            whyFatalIfUnanswered: { type: 'string' },
          },
          required: ['id', 'question', 'targetedAssumption', 'whyFatalIfUnanswered'],
        },
      },
    },
    required: ['questions'],
  };

  const prompt = `Idea Title: ${params.title}
Description: ${params.description}
Biggest Failure Point: ${params.report.biggestFailureReason.headline}
Hidden Assumptions: ${params.report.hiddenAssumptions.map((a) => a.assumption).join('; ')}

Generate EXACTLY 5 piercing Devil's Advocate questions.`;

  const tierInfo = resolveModelTier({ workload: 'devils_advocate', savageMode: params.savageMode });
  const res = await callJsonInteraction<{ questions: DevilsAdvocateQuestion[] }>({
    model: tierInfo.model,
    systemInstruction:
      DEVILS_ADVOCATE_PROMPT + (params.savageMode ? `\n${SAVAGE_MODE_INSTRUCTION}` : ''),
    input: prompt,
    schema,
    thinkingLevel: tierInfo.thinkingLevel,
  });

  return res.questions.slice(0, 5);
}

export async function evaluateDevilsAdvocateAnswers(params: {
  title: string;
  description: string;
  questions: DevilsAdvocateQuestion[];
  answers: Record<string, string>;
  savageMode: boolean;
}): Promise<DevilsAdvocateEvaluation> {
  const schema = {
    type: 'object',
    properties: {
      overallReadiness: { type: 'integer' },
      summaryVerdict: { type: 'string' },
      questionFeedback: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            score: { type: 'integer' },
            verdict: { type: 'string', enum: ['convincing', 'partial', 'evasive'] },
            critique: { type: 'string' },
          },
          required: ['id', 'score', 'verdict', 'critique'],
        },
      },
      remainingBlindSpots: { type: 'array', items: { type: 'string' } },
    },
    required: ['overallReadiness', 'summaryVerdict', 'questionFeedback', 'remainingBlindSpots'],
  };

  const prompt = `Idea: ${params.title}
Description: ${params.description}

Interrogation Transcript:
${params.questions
  .map(
    (q) => `ID: ${q.id}
Question: ${q.question}
Targeted Assumption: ${q.targetedAssumption}
Founder Answer: ${params.answers[q.id] || '(No answer submitted)'}`,
  )
  .join('\n\n')}`;

  const tierInfo = resolveModelTier({ workload: 'devils_advocate', savageMode: params.savageMode });
  return callJsonInteraction<DevilsAdvocateEvaluation>({
    model: tierInfo.model,
    systemInstruction:
      DEVILS_ADVOCATE_EVAL_PROMPT + (params.savageMode ? `\n${SAVAGE_MODE_INSTRUCTION}` : ''),
    input: prompt,
    schema,
    thinkingLevel: tierInfo.thinkingLevel,
  });
}

export async function generateHeadToHeadComparison(params: {
  ideaATitle: string;
  ideaADescription: string;
  ideaBTitle: string;
  ideaBDescription: string;
  savageMode: boolean;
}): Promise<HeadToHeadComparisonResult> {
  const schema = {
    type: 'object',
    properties: {
      winnerLabel: { type: 'string', enum: ['Idea A', 'Idea B', 'Too Close to Call'] },
      executiveSummary: { type: 'string' },
      ideaAScore: { type: 'integer' },
      ideaBScore: { type: 'integer' },
      dimensions: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            dimension: { type: 'string' },
            ideaAScore: { type: 'integer' },
            ideaBScore: { type: 'integer' },
            edge: { type: 'string', enum: ['A', 'B', 'tie'] },
            reasoning: { type: 'string' },
          },
          required: ['dimension', 'ideaAScore', 'ideaBScore', 'edge', 'reasoning'],
        },
      },
      ideaAStrengths: { type: 'array', items: { type: 'string' } },
      ideaARisks: { type: 'array', items: { type: 'string' } },
      ideaBStrengths: { type: 'array', items: { type: 'string' } },
      ideaBRisks: { type: 'array', items: { type: 'string' } },
      strategicVerdict: { type: 'string' },
    },
    required: [
      'winnerLabel',
      'executiveSummary',
      'ideaAScore',
      'ideaBScore',
      'dimensions',
      'ideaAStrengths',
      'ideaARisks',
      'ideaBStrengths',
      'ideaBRisks',
      'strategicVerdict',
    ],
  };

  const prompt = `Compare these two ideas head-to-head.

IDEA A: ${params.ideaATitle}
${params.ideaADescription}

IDEA B: ${params.ideaBTitle}
${params.ideaBDescription}

Score both ideas on: Feasibility, Market Potential, Risk Resilience, Execution Simplicity, Competitive Positioning, and Speed to First Validation.`;

  const tierInfo = resolveModelTier({ workload: 'comparison', savageMode: params.savageMode });
  const cacheKey = buildRequestHash('head_to_head', {
    aTitle: params.ideaATitle,
    aDesc: params.ideaADescription,
    bTitle: params.ideaBTitle,
    bDesc: params.ideaBDescription,
    savageMode: params.savageMode,
  });
  const cached = getCachedResult<HeadToHeadComparisonResult>(cacheKey);
  if (cached) return cached;

  const comparison = await callJsonInteraction<HeadToHeadComparisonResult>({
    model: tierInfo.model,
    systemInstruction:
      IDEA_COMPARISON_PROMPT + (params.savageMode ? `\n${SAVAGE_MODE_INSTRUCTION}` : ''),
    input: prompt,
    schema,
    thinkingLevel: tierInfo.thinkingLevel,
  });
  setCachedResult(cacheKey, comparison);
  return comparison;
}
