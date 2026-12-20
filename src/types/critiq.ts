export type CriticMode = 'investor' | 'competitor' | 'user' | 'default';

export type EpistemicLabel = 'evidence' | 'estimate' | 'unknown';

export type Severity = 'critical' | 'high' | 'medium' | 'low';

export type ModelTier = 'fast' | 'deep';

export const MAX_REFINEMENT_VERSION = 3;
export const RETEST_STAGNATION_THRESHOLD = 3;

export const FIELD_LIMITS = {
  title: 140,
  targetAudience: 800,
  budgetConstraints: 800,
  description: 10000,
  changeSummary: 2000,
  suggestionEdit: 2000,
  supportingContext: 8000,
} as const;

export interface MarketEvidenceSource {
  title: string;
  url: string;
  signalType?: 'competitor' | 'pricing' | 'failure_mode' | 'market';
}

export interface MarketEvidence {
  status: 'verified' | 'unverified';
  badgeLabel: string;
  summary: string;
  sources: MarketEvidenceSource[];
}

export interface Next48HoursTask {
  id: string;
  stepNumber: number;
  task: string;
  successMetric: string;
  whyNow: string;
}

export interface DimensionScore {
  key:
    | 'feasibility'
    | 'marketPotential'
    | 'originality'
    | 'execution'
    | 'scalability'
    | 'risk'
    | 'clarity';
  label: string;
  question: string;
  score: number; // 0-100 (for Risk, higher = safer / better risk resilience)
  rawRiskExposure?: number; // optional clarity for Risk display (0-100 exposure)
  reasoning: string;
  epistemicType: EpistemicLabel;
}

export interface WeaknessItem {
  id: string;
  title: string;
  severity: Severity;
  explanation: string;
  impact: string;
  epistemicType: EpistemicLabel;
  fixHint: string;
}

export interface StrengthItem {
  title: string;
  explanation: string;
  epistemicType: EpistemicLabel;
}

export interface AssumptionItem {
  assumption: string;
  whyDangerous: string;
  howToTest: string;
  epistemicType: EpistemicLabel;
}

export interface FailureScenario {
  scenario: string;
  trigger: string;
  consequence: string;
  likelihood: Severity;
}

export interface CompetitiveThreat {
  threat: string;
  source: string;
  exploitationVector: string;
}

export interface ImmediateImprovement {
  id: string;
  priority: number;
  action: string;
  expectedImpact: string;
  effort: 'low' | 'medium' | 'high';
}

export interface RealityCheckQuestion {
  id: string;
  question: string;
  whyItMatters: string;
  missingDimension: string;
}

export interface CritiqueReport {
  ideaSummary: string;
  executiveVerdict: string;
  brutalOpeningLine?: string;
  verdictTag: 'Do Not Build As-Is' | 'High Risk Pivot Required' | 'Promising With Major Gaps' | 'Viable Foundation' | 'Strong Conviction';
  overallScore: number; // 0-100
  dimensions: DimensionScore[];
  biggestFailureReason: {
    headline: string;
    analysis: string;
    severityScore: number; // 0-100
  };
  strengths: StrengthItem[];
  weaknesses: WeaknessItem[];
  hiddenAssumptions: AssumptionItem[];
  failureScenarios: FailureScenario[];
  competitiveThreats: CompetitiveThreat[];
  unansweredQuestions: string[];
  immediateImprovements: ImmediateImprovement[];
  realityCheckQuestions: RealityCheckQuestion[];
  marketEvidence?: MarketEvidence;
  next48Hours?: Next48HoursTask[];
  modelTier?: ModelTier;
  modelUsed?: string;
  cacheHit?: boolean;
  finalVerdict: string;
  methodologyNote: string;
  aiAssessmentDisclaimer: string;
}

export interface RefinementSuggestion {
  id: string;
  targetWeakness: string;
  changeTitle: string;
  changeDescription: string;
  rationale: string;
  expectedScoreImpact: string;
  category: 'positioning' | 'monetization' | 'execution' | 'product' | 'defensibility' | 'risk';
  status?: 'accepted' | 'rejected' | 'edited';
  customEdit?: string;
}

export interface RefinementProposal {
  identifiedProblems: string[];
  suggestions: RefinementSuggestion[];
  refinedTitle: string;
  refinedDescription: string;
  refinedTargetAudience: string;
  changeSummary: string;
  improvementsAchieved: string[];
  preservedVisionNotes: string;
}

export interface ComparisonDelta {
  previousScore: number;
  newScore: number;
  scoreDelta: number;
  dimensionDeltas: {
    key: DimensionScore['key'];
    label: string;
    previous: number;
    current: number;
    delta: number;
  }[];
  weaknessesResolved: string[];
  weaknessesRemaining: string[];
  newRisksIntroduced: string[];
  verdictShift: string;
}

export interface AnalysisRecord {
  id: number;
  ideaId: number;
  versionId: number;
  versionNumber: number;
  criticMode: CriticMode;
  savageMode: boolean;
  overallScore: number;
  report: CritiqueReport;
  parentAnalysisId: number | null;
  comparison: ComparisonDelta | null;
  isPublic?: boolean;
  publishedAt?: string | null;
  createdAt: string;
}

export interface LeaderboardEntry {
  analysisId: number;
  ideaTitle: string;
  category: string;
  criticMode: CriticMode;
  savageMode: boolean;
  overallScore: number;
  verdictTag: CritiqueReport['verdictTag'];
  brutalOpeningLine: string;
  versionNumber: number;
  publishedAt: string;
  isSample?: boolean;
}

export interface IdeaVersionRecord {
  id: number;
  ideaId: number;
  versionNumber: number;
  title: string;
  description: string;
  targetAudience: string | null;
  budgetConstraints: string | null;
  supportingContext: string | null;
  changeSummary: string | null;
  appliedSuggestions: RefinementSuggestion[] | null;
  createdAt: string;
}

export interface DevilsAdvocateQuestion {
  id: string;
  question: string;
  targetedAssumption: string;
  whyFatalIfUnanswered: string;
  userAnswer?: string;
}

export interface DevilsAdvocateEvaluation {
  overallReadiness: number; // 0-100
  summaryVerdict: string;
  questionFeedback: {
    id: string;
    score: number; // 0-100
    verdict: 'convincing' | 'partial' | 'evasive';
    critique: string;
  }[];
  remainingBlindSpots: string[];
}

export interface DevilsAdvocateSessionRecord {
  id: number;
  ideaId: number;
  analysisId: number;
  questions: DevilsAdvocateQuestion[];
  answers: Record<string, string> | null;
  evaluation: DevilsAdvocateEvaluation | null;
  createdAt: string;
}

export interface IdeaSummaryRecord {
  id: number;
  title: string;
  category: string;
  targetAudience: string | null;
  budgetConstraints: string | null;
  currentVersion: number;
  isSaved: boolean;
  latestScore: number | null;
  initialScore: number | null;
  latestCriticMode: CriticMode | null;
  latestSavageMode: boolean;
  analysisCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface IdeaDetailRecord extends IdeaSummaryRecord {
  supportingContext: string | null;
  versions: IdeaVersionRecord[];
  analyses: AnalysisRecord[];
  devilsAdvocateSessions: DevilsAdvocateSessionRecord[];
}

export interface MultiCriticPanelResult {
  ideaId: number;
  versionId: number;
  savageMode: boolean;
  analyses: AnalysisRecord[];
  synthesis: {
    averageScore: number;
    scoreSpread: number;
    consensusWeaknesses: string[];
    keyDisagreements: {
      topic: string;
      positions: string;
    }[];
    unifiedRecommendation: string;
  };
}

export interface HeadToHeadComparisonResult {
  winnerLabel: 'Idea A' | 'Idea B' | 'Too Close to Call';
  executiveSummary: string;
  ideaAScore: number;
  ideaBScore: number;
  dimensions: {
    dimension: string;
    ideaAScore: number;
    ideaBScore: number;
    edge: 'A' | 'B' | 'tie';
    reasoning: string;
  }[];
  ideaAStrengths: string[];
  ideaARisks: string[];
  ideaBStrengths: string[];
  ideaBRisks: string[];
  strategicVerdict: string;
}

export interface ComparisonHistoryRecord {
  id: number;
  ideaATitle: string;
  ideaADescription: string;
  ideaBTitle: string;
  ideaBDescription: string;
  savageMode: boolean;
  result: HeadToHeadComparisonResult;
  createdAt: string;
}

export interface DashboardStats {
  totalIdeasAnalyzed: number;
  averageIdeaStrength: number;
  ideasRefined: number;
  biggestImprovement: {
    ideaId: number;
    title: string;
    delta: number;
    fromScore: number;
    toScore: number;
  } | null;
  savedIdeasCount: number;
  activityTimeline: {
    id: string;
    type: 'analysis' | 'refinement' | 'retest' | 'panel' | 'comparison';
    title: string;
    subtitle: string;
    score?: number;
    delta?: number;
    ideaId?: number;
    timestamp: string;
  }[];
}
