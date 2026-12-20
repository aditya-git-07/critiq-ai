import {
  MAX_REFINEMENT_VERSION,
  RETEST_STAGNATION_THRESHOLD,
  type AnalysisRecord,
  type ComparisonDelta,
  type CriticMode,
  type CritiqueReport,
  type DashboardStats,
  type DimensionScore,
  type IdeaSummaryRecord,
  type LeaderboardEntry,
  type Severity,
} from '../types/critiq.ts';

const DIMENSION_WEIGHTS: Record<DimensionScore['key'], number> = {
  feasibility: 0.17,
  marketPotential: 0.2,
  originality: 0.1,
  execution: 0.16,
  scalability: 0.12,
  risk: 0.15,
  clarity: 0.1,
};

export function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function computeOverallScore(dimensions: DimensionScore[]): number {
  if (!dimensions || dimensions.length === 0) return 0;
  let weightedSum = 0;
  let totalWeight = 0;

  for (const dim of dimensions) {
    const w = DIMENSION_WEIGHTS[dim.key] ?? 0.1;
    weightedSum += clampScore(dim.score) * w;
    totalWeight += w;
  }

  if (totalWeight <= 0) return 0;
  return clampScore(weightedSum / totalWeight);
}

export function getVerdictTag(score: number): CritiqueReport['verdictTag'] {
  const s = clampScore(score);
  if (s < 35) return 'Do Not Build As-Is';
  if (s < 52) return 'High Risk Pivot Required';
  if (s < 68) return 'Promising With Major Gaps';
  if (s < 82) return 'Viable Foundation';
  return 'Strong Conviction';
}

export function getScoreLabel(score: number): string {
  const s = clampScore(score);
  if (s >= 80) return 'Strong';
  if (s >= 65) return 'Moderate';
  if (s >= 45) return 'Fragile';
  return 'Critical';
}

export function severityRank(severity: Severity): number {
  switch (severity) {
    case 'critical':
      return 0;
    case 'high':
      return 1;
    case 'medium':
      return 2;
    case 'low':
      return 3;
    default:
      return 4;
  }
}

export function sortWeaknessesBySeverity<T extends { severity: Severity }>(items: T[]): T[] {
  return [...items].sort((a, b) => severityRank(a.severity) - severityRank(b.severity));
}

export function computeDimensionDeltas(
  previous: DimensionScore[],
  current: DimensionScore[],
): ComparisonDelta['dimensionDeltas'] {
  const prevMap = new Map(previous.map((d) => [d.key, d]));
  return current.map((dim) => {
    const prev = prevMap.get(dim.key);
    const prevScore = clampScore(prev?.score ?? 0);
    const currScore = clampScore(dim.score);
    return {
      key: dim.key,
      label: dim.label,
      previous: prevScore,
      current: currScore,
      delta: currScore - prevScore,
    };
  });
}

export function computeScoreSpread(scores: number[]): { average: number; spread: number } {
  if (scores.length === 0) return { average: 0, spread: 0 };
  const clamped = scores.map(clampScore);
  const sum = clamped.reduce((acc, n) => acc + n, 0);
  const max = Math.max(...clamped);
  const min = Math.min(...clamped);
  return {
    average: Math.round(sum / clamped.length),
    spread: max - min,
  };
}

export function formatDelta(delta: number): string {
  if (delta > 0) return `+${delta}`;
  return `${delta}`;
}

export function summarizeIdeaPortfolio(
  ideas: IdeaSummaryRecord[],
  recentAnalyses: Array<{
    id: number;
    ideaId: number;
    ideaTitle: string;
    versionNumber: number;
    criticMode: string;
    overallScore: number;
    delta: number | null;
    createdAt: string;
  }>,
  recentComparisonsCount: Array<{
    id: number;
    ideaATitle: string;
    ideaBTitle: string;
    winnerLabel: string;
    createdAt: string;
  }> = [],
): DashboardStats {
  const analyzedIdeas = ideas.filter((i) => i.latestScore !== null);
  const totalIdeasAnalyzed = analyzedIdeas.length;
  const averageIdeaStrength =
    totalIdeasAnalyzed > 0
      ? Math.round(
          analyzedIdeas.reduce((acc, i) => acc + (i.latestScore ?? 0), 0) / totalIdeasAnalyzed,
        )
      : 0;
  const ideasRefined = ideas.filter((i) => i.currentVersion > 1).length;
  const savedIdeasCount = ideas.filter((i) => i.isSaved).length;

  let biggestImprovement: DashboardStats['biggestImprovement'] = null;
  for (const idea of ideas) {
    if (idea.initialScore !== null && idea.latestScore !== null && idea.currentVersion > 1) {
      const delta = idea.latestScore - idea.initialScore;
      if (delta > 0 && (!biggestImprovement || delta > biggestImprovement.delta)) {
        biggestImprovement = {
          ideaId: idea.id,
          title: idea.title,
          delta,
          fromScore: idea.initialScore,
          toScore: idea.latestScore,
        };
      }
    }
  }

  const timeline: DashboardStats['activityTimeline'] = [
    ...recentAnalyses.map((a) => ({
      id: `analysis-${a.id}`,
      type: (a.versionNumber > 1 ? 'retest' : 'analysis') as 'retest' | 'analysis',
      title: a.versionNumber > 1 ? `Re-tested ${a.ideaTitle} (v${a.versionNumber})` : `Analyzed ${a.ideaTitle}`,
      subtitle: `${a.criticMode.charAt(0).toUpperCase() + a.criticMode.slice(1)} Mode`,
      score: a.overallScore,
      delta: a.delta ?? undefined,
      ideaId: a.ideaId,
      timestamp: a.createdAt,
    })),
    ...recentComparisonsCount.map((c) => ({
      id: `comparison-${c.id}`,
      type: 'comparison' as const,
      title: `Compared ${c.ideaATitle} vs ${c.ideaBTitle}`,
      subtitle: `Outcome: ${c.winnerLabel}`,
      timestamp: c.createdAt,
    })),
  ].sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  return {
    totalIdeasAnalyzed,
    averageIdeaStrength,
    ideasRefined,
    biggestImprovement,
    savedIdeasCount,
    activityTimeline: timeline.slice(0, 12),
  };
}

export function validateIdeaInput(input: {
  title?: string;
  description?: string;
}): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const title = (input.title ?? '').trim();
  const description = (input.description ?? '').trim();

  if (title.length < 3) {
    errors.push('Idea title must be at least 3 characters.');
  } else if (title.length > 140) {
    errors.push('Idea title must be under 140 characters.');
  }

  if (description.length < 25) {
    errors.push('Describe your idea in at least 25 characters so the critics have substance to challenge.');
  } else if (description.length > 10000) {
    errors.push('Idea description must be under 10,000 characters.');
  }

  return { valid: errors.length === 0, errors };
}

export function normalizeReport(report: CritiqueReport): CritiqueReport {
  const dimensions = (report.dimensions ?? []).map((d) => ({
    ...d,
    score: clampScore(d.score),
  }));
  const overallScore =
    dimensions.length > 0 ? computeOverallScore(dimensions) : clampScore(report.overallScore);

  const fallbackOpening =
    report.brutalOpeningLine?.trim() ||
    report.executiveVerdict?.split(/(?<=[.!?])\s+/)[0] ||
    report.biggestFailureReason?.headline ||
    '';

  const normalizedTasks = Array.isArray(report.next48Hours)
    ? report.next48Hours.slice(0, 3).map((t, idx) => ({
        ...t,
        id: t.id || `h48-${idx + 1}`,
        stepNumber: idx + 1,
      }))
    : undefined;

  return {
    ...report,
    overallScore,
    verdictTag: report.verdictTag || getVerdictTag(overallScore),
    brutalOpeningLine: fallbackOpening,
    dimensions,
    weaknesses: sortWeaknessesBySeverity(report.weaknesses ?? []),
    next48Hours: normalizedTasks,
    biggestFailureReason: {
      ...report.biggestFailureReason,
      severityScore: clampScore(report.biggestFailureReason?.severityScore ?? 80),
    },
  };
}

export function isAnalysisImproved(prev: AnalysisRecord, next: AnalysisRecord): boolean {
  return next.overallScore > prev.overallScore;
}

/**
 * Determines whether the hard-stop coaching callout should render on Refinement Lab.
 * Triggers at v3 cap OR when a re-test only moved the score by <= 3 points.
 */
export function shouldShowRefinementHardStop(params: {
  currentVersion: number;
  latestDelta?: number | null;
}): {
  showBanner: boolean;
  isHardCapped: boolean;
  reason: 'cap' | 'stagnation' | null;
  message: string;
} {
  const isHardCapped = params.currentVersion >= MAX_REFINEMENT_VERSION;
  const isStagnant =
    typeof params.latestDelta === 'number' &&
    params.latestDelta <= RETEST_STAGNATION_THRESHOLD;

  if (isHardCapped) {
    return {
      showBanner: true,
      isHardCapped: true,
      reason: 'cap',
      message: 'Stop tweaking. Go talk to 5 real users before changing another slide.',
    };
  }
  if (isStagnant) {
    return {
      showBanner: true,
      isHardCapped: false,
      reason: 'stagnation',
      message: 'Stop tweaking. Go talk to 5 real users before changing another slide.',
    };
  }
  return { showBanner: false, isHardCapped: false, reason: null, message: '' };
}

/**
 * Formats API validation payloads so failing field names from Zod `details` are clearly surfaced.
 */
export function formatApiErrorMessage(payload: {
  error?: string;
  details?: string[];
}): string {
  const base = payload.error?.trim() || 'Request failed.';
  if (Array.isArray(payload.details) && payload.details.length > 0) {
    return `${base} — ${payload.details.join(' · ')}`;
  }
  return base;
}

/**
 * Strict URL validator ensuring grounded search citations only use safe http(s) schemes.
 */
export function isSafeExternalUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export type LeaderboardSort = 'worst' | 'highest' | 'newest';

export function filterAndSortLeaderboard(
  entries: LeaderboardEntry[],
  options: {
    criticMode?: CriticMode | 'all';
    sortBy?: LeaderboardSort;
    search?: string;
  },
): LeaderboardEntry[] {
  const mode = options.criticMode ?? 'all';
  const sortBy = options.sortBy ?? 'worst';
  const query = (options.search ?? '').trim().toLowerCase();

  const filtered = entries.filter((item) => {
    if (mode !== 'all' && item.criticMode !== mode) return false;
    if (
      query &&
      !item.ideaTitle.toLowerCase().includes(query) &&
      !item.category.toLowerCase().includes(query) &&
      !item.brutalOpeningLine.toLowerCase().includes(query)
    ) {
      return false;
    }
    return true;
  });

  return [...filtered].sort((a, b) => {
    if (sortBy === 'worst') return a.overallScore - b.overallScore;
    if (sortBy === 'highest') return b.overallScore - a.overallScore;
    return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
  });
}
