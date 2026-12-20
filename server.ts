import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createIdeaWithInitialAnalysis,
  createNewVersionAndRetest,
  deleteIdea,
  duplicateIdea,
  getDashboardStats,
  getIdeaDetail,
  getOrCreateUser,
  getPublicLeaderboard,
  getUserComparisons,
  getUserIdeasSummary,
  insertAnalysisForVersion,
  saveComparison,
  saveDevilsAdvocateSession,
  setAnalysisPublicStatus,
  toggleSaveIdea,
  updateDevilsAdvocateEvaluation,
} from './src/db/repository.ts';
import {
  evaluateDevilsAdvocateAnswers,
  generateComparisonDelta,
  generateCritiqueReport,
  generateDevilsAdvocateQuestions,
  generateHeadToHeadComparison,
  generateMultiCriticSynthesis,
  generateRefinementProposal,
} from './src/server/aiEngine.ts';
import {
  FIELD_LIMITS,
  MAX_REFINEMENT_VERSION,
  type CriticMode,
  type RefinementSuggestion,
} from './src/types/critiq.ts';
import { filterAndSortLeaderboard, type LeaderboardSort } from './src/utils/scoring.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const app = express();
app.set('trust proxy', true);
app.use(express.json({ limit: '2mb' }));

const criticModeSchema = z.enum(['investor', 'competitor', 'user', 'default']);

const analyzeSchema = z.object({
  title: z.string().trim().min(3).max(FIELD_LIMITS.title),
  description: z.string().trim().min(25).max(FIELD_LIMITS.description),
  category: z.string().trim().min(2).max(80).default('Startup / SaaS'),
  targetAudience: z.string().trim().max(FIELD_LIMITS.targetAudience).optional().nullable(),
  budgetConstraints: z.string().trim().max(FIELD_LIMITS.budgetConstraints).optional().nullable(),
  supportingContext: z.string().trim().max(FIELD_LIMITS.supportingContext).optional().nullable(),
  criticMode: criticModeSchema.default('default'),
  savageMode: z.boolean().default(false),
});

const refineSchema = z.object({
  analysisId: z.number().int().positive().optional(),
  savageMode: z.boolean().default(false),
});

const suggestionSchema = z.object({
  id: z.string().max(120),
  targetWeakness: z.string().max(800),
  changeTitle: z.string().max(400),
  changeDescription: z.string().max(FIELD_LIMITS.suggestionEdit),
  rationale: z.string().max(1200),
  expectedScoreImpact: z.string().max(800),
  category: z.enum(['positioning', 'monetization', 'execution', 'product', 'defensibility', 'risk']),
  status: z.enum(['accepted', 'rejected', 'edited']).optional(),
  customEdit: z.string().max(FIELD_LIMITS.suggestionEdit).optional(),
});

const retestSchema = z.object({
  parentAnalysisId: z.number().int().positive(),
  title: z.string().trim().min(3).max(FIELD_LIMITS.title),
  description: z.string().trim().min(25).max(FIELD_LIMITS.description),
  targetAudience: z.string().trim().max(FIELD_LIMITS.targetAudience).optional().nullable(),
  budgetConstraints: z.string().trim().max(FIELD_LIMITS.budgetConstraints).optional().nullable(),
  changeSummary: z.string().trim().min(3).max(FIELD_LIMITS.changeSummary),
  appliedSuggestions: z.array(suggestionSchema).default([]),
  criticMode: criticModeSchema.optional(),
  savageMode: z.boolean().optional(),
});

const publishSchema = z.object({
  isPublic: z.boolean(),
});

const multiCriticSchema = z.object({
  versionId: z.number().int().positive().optional(),
  savageMode: z.boolean().default(false),
});

const devilsAdvocateSchema = z.object({
  analysisId: z.number().int().positive().optional(),
  savageMode: z.boolean().default(false),
});

const devilsAdvocateEvalSchema = z.object({
  answers: z.record(z.string(), z.string().max(4000)),
  savageMode: z.boolean().default(false),
});

const realityFollowupSchema = z.object({
  analysisId: z.number().int().positive(),
  answers: z.record(z.string(), z.string().max(2000)),
  savageMode: z.boolean().default(false),
});

const compareSchema = z.object({
  ideaATitle: z.string().trim().min(2).max(140),
  ideaADescription: z.string().trim().min(20).max(6000),
  ideaBTitle: z.string().trim().min(2).max(140),
  ideaBDescription: z.string().trim().min(20).max(6000),
  savageMode: z.boolean().default(false),
});

function parseId(raw: string | string[] | undefined): number | null {
  const s = Array.isArray(raw) ? raw[0] : raw;
  if (!s) return null;
  const n = Number(s);
  if (!Number.isInteger(n) || n <= 0) return null;
  return n;
}

function handleApiError(res: Response, err: unknown, fallback: string) {
  console.error(fallback, err);
  const rawMessage = err instanceof Error ? err.message : fallback;
  if (rawMessage.includes('API_KEY') || rawMessage.includes('GEMINI_API_KEY')) {
    res.status(503).json({
      error: 'AI service configuration is missing. Please check Settings > Secrets.',
    });
    return;
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    res.status(429).json({
      error: 'AI rate limit reached. Please wait a moment and try again.',
    });
    return;
  }
  res.status(500).json({ error: rawMessage || fallback });
}

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok' });
});

// Public read-only Hall of Shame leaderboard (exposes only opted-in non-PII fields)
app.get('/api/leaderboard', async (req: Request, res: Response) => {
  try {
    const rawMode = String(req.query.criticMode || 'all');
    const criticMode: CriticMode | 'all' =
      rawMode === 'investor' || rawMode === 'competitor' || rawMode === 'user' || rawMode === 'default'
        ? rawMode
        : 'all';
    const rawSort = String(req.query.sort || 'worst');
    const sortBy: LeaderboardSort =
      rawSort === 'highest' || rawSort === 'newest' ? rawSort : 'worst';
    const search = typeof req.query.search === 'string' ? req.query.search : '';

    const allPublic = await getPublicLeaderboard(80);
    const entries = filterAndSortLeaderboard(allPublic, { criticMode, sortBy, search });
    res.json({ entries });
  } catch (err) {
    handleApiError(res, err, 'Failed to load Hall of Shame leaderboard');
  }
});

// Opt-in toggle for publishing a critique analysis to the public Hall of Shame
app.patch('/api/analyses/:id/publish', requireAuth, async (req: AuthRequest, res: Response) => {
  const analysisId = parseId(req.params.id);
  if (!analysisId) {
    res.status(400).json({ error: 'Invalid analysis ID' });
    return;
  }
  const parsed = publishSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid publish payload',
      details: parsed.error.issues.map((i) => `${i.path.join('.') || 'field'}: ${i.message}`),
    });
    return;
  }
  try {
    const updated = await setAnalysisPublicStatus(req.user!.uid, analysisId, parsed.data.isPublic);
    if (!updated) {
      res.status(404).json({ error: 'Analysis not found' });
      return;
    }
    res.json(updated);
  } catch (err) {
    handleApiError(res, err, 'Failed to update Hall of Shame visibility');
  }
});

app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name,
      req.user!.picture,
    );
    res.json({
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        displayName: user.displayName,
        photoUrl: user.photoUrl,
      },
    });
  } catch (err) {
    handleApiError(res, err, 'Failed to sync user profile');
  }
});

app.get('/api/dashboard', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name,
      req.user!.picture,
    );
    const [stats, ideas] = await Promise.all([
      getDashboardStats(req.user!.uid),
      getUserIdeasSummary(req.user!.uid),
    ]);
    res.json({ stats, ideas });
  } catch (err) {
    handleApiError(res, err, 'Failed to load dashboard');
  }
});

app.get('/api/ideas', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const list = await getUserIdeasSummary(req.user!.uid);
    res.json({ ideas: list });
  } catch (err) {
    handleApiError(res, err, 'Failed to fetch ideas');
  }
});

app.post('/api/ideas/analyze', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = analyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid idea submission.',
      details: parsed.error.issues.map((i) => `${i.path.join('.') || 'field'}: ${i.message}`),
    });
    return;
  }

  try {
    const user = await getOrCreateUser(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name,
      req.user!.picture,
    );

    // Future Founder Pass hook: derive entitlement server-side from user record/billing, never trust client flag.
    const hasFounderPass = false;
    const report = await generateCritiqueReport({
      ...parsed.data,
      criticMode: parsed.data.criticMode as CriticMode,
      workload: 'single_critique',
      hasFounderPass,
    });

    const created = await createIdeaWithInitialAnalysis({
      userId: user.id,
      title: parsed.data.title,
      description: parsed.data.description,
      category: parsed.data.category,
      targetAudience: parsed.data.targetAudience,
      budgetConstraints: parsed.data.budgetConstraints,
      supportingContext: parsed.data.supportingContext,
      criticMode: parsed.data.criticMode as CriticMode,
      savageMode: parsed.data.savageMode,
      report,
    });

    const detail = await getIdeaDetail(req.user!.uid, created.idea.id);
    res.status(201).json({ idea: detail, analysisId: created.analysis.id });
  } catch (err) {
    handleApiError(res, err, 'Failed to analyze idea');
  }
});

app.get('/api/ideas/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const ideaId = parseId(req.params.id);
  if (!ideaId) {
    res.status(400).json({ error: 'Invalid idea ID' });
    return;
  }
  try {
    const detail = await getIdeaDetail(req.user!.uid, ideaId);
    if (!detail) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    res.json({ idea: detail });
  } catch (err) {
    handleApiError(res, err, 'Failed to fetch idea details');
  }
});

app.patch('/api/ideas/:id/save', requireAuth, async (req: AuthRequest, res: Response) => {
  const ideaId = parseId(req.params.id);
  if (!ideaId) {
    res.status(400).json({ error: 'Invalid idea ID' });
    return;
  }
  const isSaved = Boolean(req.body?.isSaved);
  try {
    const updated = await toggleSaveIdea(req.user!.uid, ideaId, isSaved);
    if (!updated) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    res.json({ isSaved: updated.isSaved });
  } catch (err) {
    handleApiError(res, err, 'Failed to update saved state');
  }
});

app.delete('/api/ideas/:id', requireAuth, async (req: AuthRequest, res: Response) => {
  const ideaId = parseId(req.params.id);
  if (!ideaId) {
    res.status(400).json({ error: 'Invalid idea ID' });
    return;
  }
  try {
    const deleted = await deleteIdea(req.user!.uid, ideaId);
    if (!deleted) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    res.json({ deleted: true });
  } catch (err) {
    handleApiError(res, err, 'Failed to delete idea');
  }
});

app.post('/api/ideas/:id/duplicate', requireAuth, async (req: AuthRequest, res: Response) => {
  const ideaId = parseId(req.params.id);
  if (!ideaId) {
    res.status(400).json({ error: 'Invalid idea ID' });
    return;
  }
  try {
    const newId = await duplicateIdea(req.user!.uid, ideaId);
    if (!newId) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    const detail = await getIdeaDetail(req.user!.uid, newId);
    res.status(201).json({ idea: detail });
  } catch (err) {
    handleApiError(res, err, 'Failed to duplicate idea');
  }
});

app.post('/api/ideas/:id/refine', requireAuth, async (req: AuthRequest, res: Response) => {
  const ideaId = parseId(req.params.id);
  if (!ideaId) {
    res.status(400).json({ error: 'Invalid idea ID' });
    return;
  }
  const parsed = refineSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid refinement request' });
    return;
  }
  try {
    const detail = await getIdeaDetail(req.user!.uid, ideaId);
    if (!detail || detail.analyses.length === 0) {
      res.status(404).json({ error: 'Idea or analysis not found' });
      return;
    }
    const targetAnalysis = parsed.data.analysisId
      ? detail.analyses.find((a) => a.id === parsed.data.analysisId)
      : detail.analyses[0];
    if (!targetAnalysis) {
      res.status(404).json({ error: 'Target analysis not found' });
      return;
    }
    const targetVersion =
      detail.versions.find((v) => v.id === targetAnalysis.versionId) ??
      detail.versions[detail.versions.length - 1];

    const proposal = await generateRefinementProposal({
      title: targetVersion.title,
      description: targetVersion.description,
      category: detail.category,
      targetAudience: targetVersion.targetAudience,
      budgetConstraints: targetVersion.budgetConstraints,
      report: targetAnalysis.report,
      savageMode: parsed.data.savageMode,
    });

    res.json({ proposal, baseAnalysisId: targetAnalysis.id, baseVersionId: targetVersion.id });
  } catch (err) {
    handleApiError(res, err, 'Failed to generate refinement proposal');
  }
});

app.post('/api/ideas/:id/retest', requireAuth, async (req: AuthRequest, res: Response) => {
  const ideaId = parseId(req.params.id);
  if (!ideaId) {
    res.status(400).json({ error: 'Invalid idea ID' });
    return;
  }
  const parsed = retestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Invalid re-test request',
      details: parsed.error.issues.map((i) => `${i.path.join('.') || 'field'}: ${i.message}`),
    });
    return;
  }
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const detail = await getIdeaDetail(req.user!.uid, ideaId);
    if (!detail) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    if (detail.currentVersion >= MAX_REFINEMENT_VERSION) {
      res.status(409).json({
        error: 'Stop tweaking. Go talk to 5 real users before changing another slide.',
      });
      return;
    }
    const parentAnalysis = detail.analyses.find((a) => a.id === parsed.data.parentAnalysisId);
    if (!parentAnalysis) {
      res.status(404).json({ error: 'Parent analysis not found' });
      return;
    }

    const criticMode = (parsed.data.criticMode ?? parentAnalysis.criticMode) as CriticMode;
    const savageMode = parsed.data.savageMode ?? parentAnalysis.savageMode;

    const newReport = await generateCritiqueReport({
      title: parsed.data.title,
      description: parsed.data.description,
      category: detail.category,
      targetAudience: parsed.data.targetAudience,
      budgetConstraints: parsed.data.budgetConstraints,
      supportingContext: detail.supportingContext,
      criticMode,
      savageMode,
      workload: 'single_critique',
    });

    const comparison = await generateComparisonDelta({
      previousReport: parentAnalysis.report,
      newReport,
      appliedSuggestions: parsed.data.appliedSuggestions as RefinementSuggestion[],
      changeSummary: parsed.data.changeSummary,
    });

    const nextVersionNumber = detail.currentVersion + 1;
    const saved = await createNewVersionAndRetest({
      userId: user.id,
      ideaId: detail.id,
      newVersionNumber: nextVersionNumber,
      title: parsed.data.title,
      description: parsed.data.description,
      targetAudience: parsed.data.targetAudience,
      budgetConstraints: parsed.data.budgetConstraints,
      supportingContext: detail.supportingContext,
      changeSummary: parsed.data.changeSummary,
      appliedSuggestions: parsed.data.appliedSuggestions as RefinementSuggestion[],
      criticMode,
      savageMode,
      report: newReport,
      parentAnalysisId: parentAnalysis.id,
      comparison,
    });

    const updatedDetail = await getIdeaDetail(req.user!.uid, detail.id);
    res.status(201).json({ idea: updatedDetail, analysisId: saved.analysis.id });
  } catch (err) {
    handleApiError(res, err, 'Failed to re-test refined idea');
  }
});

app.post('/api/ideas/:id/multi-critic', requireAuth, async (req: AuthRequest, res: Response) => {
  const ideaId = parseId(req.params.id);
  if (!ideaId) {
    res.status(400).json({ error: 'Invalid idea ID' });
    return;
  }
  const parsed = multiCriticSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid multi-critic request' });
    return;
  }
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const detail = await getIdeaDetail(req.user!.uid, ideaId);
    if (!detail) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    const targetVersion = parsed.data.versionId
      ? detail.versions.find((v) => v.id === parsed.data.versionId)
      : detail.versions[detail.versions.length - 1];
    if (!targetVersion) {
      res.status(404).json({ error: 'Version not found' });
      return;
    }

    const modes: CriticMode[] = ['investor', 'competitor', 'user', 'default'];
    const generated = await Promise.all(
      modes.map(async (mode) => {
        const report = await generateCritiqueReport({
          title: targetVersion.title,
          description: targetVersion.description,
          category: detail.category,
          targetAudience: targetVersion.targetAudience,
          budgetConstraints: targetVersion.budgetConstraints,
          supportingContext: targetVersion.supportingContext,
          criticMode: mode,
          savageMode: parsed.data.savageMode,
          workload: 'multi_critic',
        });
        const row = await insertAnalysisForVersion({
          userId: user.id,
          ideaId: detail.id,
          versionId: targetVersion.id,
          criticMode: mode,
          savageMode: parsed.data.savageMode,
          report,
        });
        return { mode, report, row };
      }),
    );

    const synthesis = await generateMultiCriticSynthesis({
      title: targetVersion.title,
      reports: generated.map((g) => ({ mode: g.mode, report: g.report })),
    });

    const updatedDetail = await getIdeaDetail(req.user!.uid, detail.id);
    res.status(201).json({
      panel: {
        ideaId: detail.id,
        versionId: targetVersion.id,
        savageMode: parsed.data.savageMode,
        analyses: generated.map((g) => ({
          id: g.row.id,
          ideaId: g.row.ideaId,
          versionId: g.row.versionId,
          versionNumber: targetVersion.versionNumber,
          criticMode: g.mode,
          savageMode: parsed.data.savageMode,
          overallScore: g.report.overallScore,
          report: g.report,
          parentAnalysisId: null,
          comparison: null,
          createdAt: g.row.createdAt.toISOString(),
        })),
        synthesis,
      },
      idea: updatedDetail,
    });
  } catch (err) {
    handleApiError(res, err, 'Failed to run multi-critic panel');
  }
});

app.post('/api/ideas/:id/reality-followup', requireAuth, async (req: AuthRequest, res: Response) => {
  const ideaId = parseId(req.params.id);
  if (!ideaId) {
    res.status(400).json({ error: 'Invalid idea ID' });
    return;
  }
  const parsed = realityFollowupSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid follow-up answers' });
    return;
  }
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const detail = await getIdeaDetail(req.user!.uid, ideaId);
    if (!detail) {
      res.status(404).json({ error: 'Idea not found' });
      return;
    }
    const baseAnalysis = detail.analyses.find((a) => a.id === parsed.data.analysisId);
    if (!baseAnalysis) {
      res.status(404).json({ error: 'Base analysis not found' });
      return;
    }
    const targetVersion = detail.versions.find((v) => v.id === baseAnalysis.versionId);
    if (!targetVersion) {
      res.status(404).json({ error: 'Version not found' });
      return;
    }

    const answerSummary = baseAnalysis.report.realityCheckQuestions
      .map((q) => `Q: ${q.question}\nA: ${parsed.data.answers[q.id]?.trim() || 'Still unknown'}`)
      .join('\n\n');

    const updatedReport = await generateCritiqueReport({
      title: targetVersion.title,
      description: targetVersion.description,
      category: detail.category,
      targetAudience: targetVersion.targetAudience,
      budgetConstraints: targetVersion.budgetConstraints,
      supportingContext: targetVersion.supportingContext,
      criticMode: baseAnalysis.criticMode,
      savageMode: parsed.data.savageMode,
      priorRealityAnswers: answerSummary,
    });

    const newRow = await insertAnalysisForVersion({
      userId: user.id,
      ideaId: detail.id,
      versionId: targetVersion.id,
      criticMode: baseAnalysis.criticMode,
      savageMode: parsed.data.savageMode,
      report: updatedReport,
    });

    const updatedDetail = await getIdeaDetail(req.user!.uid, detail.id);
    res.status(201).json({ idea: updatedDetail, analysisId: newRow.id });
  } catch (err) {
    handleApiError(res, err, 'Failed to process reality check follow-up');
  }
});

app.post('/api/ideas/:id/devils-advocate', requireAuth, async (req: AuthRequest, res: Response) => {
  const ideaId = parseId(req.params.id);
  if (!ideaId) {
    res.status(400).json({ error: 'Invalid idea ID' });
    return;
  }
  const parsed = devilsAdvocateSchema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request' });
    return;
  }
  try {
    const detail = await getIdeaDetail(req.user!.uid, ideaId);
    if (!detail || detail.analyses.length === 0) {
      res.status(404).json({ error: 'Idea or analysis not found' });
      return;
    }
    const targetAnalysis = parsed.data.analysisId
      ? detail.analyses.find((a) => a.id === parsed.data.analysisId)
      : detail.analyses[0];
    if (!targetAnalysis) {
      res.status(404).json({ error: 'Target analysis not found' });
      return;
    }
    const targetVersion =
      detail.versions.find((v) => v.id === targetAnalysis.versionId) ??
      detail.versions[detail.versions.length - 1];

    const questions = await generateDevilsAdvocateQuestions({
      title: targetVersion.title,
      description: targetVersion.description,
      report: targetAnalysis.report,
      savageMode: parsed.data.savageMode,
    });

    const session = await saveDevilsAdvocateSession({
      ideaId: detail.id,
      analysisId: targetAnalysis.id,
      questions,
    });

    res.status(201).json({
      session: {
        id: session.id,
        ideaId: session.ideaId,
        analysisId: session.analysisId,
        questions: session.questions,
        answers: null,
        evaluation: null,
        createdAt: session.createdAt.toISOString(),
      },
    });
  } catch (err) {
    handleApiError(res, err, 'Failed to generate Devil\'s Advocate challenge');
  }
});

app.post(
  '/api/ideas/:id/devils-advocate/:sessionId/evaluate',
  requireAuth,
  async (req: AuthRequest, res: Response) => {
    const ideaId = parseId(req.params.id);
    const sessionId = parseId(req.params.sessionId);
    if (!ideaId || !sessionId) {
      res.status(400).json({ error: 'Invalid ID' });
      return;
    }
    const parsed = devilsAdvocateEvalSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid answers payload' });
      return;
    }
    try {
      const detail = await getIdeaDetail(req.user!.uid, ideaId);
      if (!detail) {
        res.status(404).json({ error: 'Idea not found' });
        return;
      }
      const session = detail.devilsAdvocateSessions.find((s) => s.id === sessionId);
      if (!session) {
        res.status(404).json({ error: 'Challenge session not found' });
        return;
      }
      const targetVersion = detail.versions[detail.versions.length - 1];

      const evaluation = await evaluateDevilsAdvocateAnswers({
        title: targetVersion.title,
        description: targetVersion.description,
        questions: session.questions,
        answers: parsed.data.answers,
        savageMode: parsed.data.savageMode,
      });

      const updated = await updateDevilsAdvocateEvaluation({
        sessionId: session.id,
        ideaId: detail.id,
        answers: parsed.data.answers,
        evaluation,
      });

      if (!updated) {
        res.status(404).json({ error: 'Session not found' });
        return;
      }

      res.json({
        session: {
          id: updated.id,
          ideaId: updated.ideaId,
          analysisId: updated.analysisId,
          questions: updated.questions,
          answers: updated.answers,
          evaluation: updated.evaluation,
          createdAt: updated.createdAt.toISOString(),
        },
      });
    } catch (err) {
      handleApiError(res, err, 'Failed to evaluate answers');
    }
  },
);

app.get('/api/comparisons', requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const list = await getUserComparisons(req.user!.uid);
    res.json({ comparisons: list });
  } catch (err) {
    handleApiError(res, err, 'Failed to fetch comparisons');
  }
});

app.post('/api/comparisons', requireAuth, async (req: AuthRequest, res: Response) => {
  const parsed = compareSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      error: 'Please enter valid descriptions for both ideas (minimum 20 characters each).',
    });
    return;
  }
  try {
    const user = await getOrCreateUser(req.user!.uid, req.user!.email ?? '');
    const result = await generateHeadToHeadComparison(parsed.data);
    const saved = await saveComparison({
      userId: user.id,
      ...parsed.data,
      result,
    });
    res.status(201).json({ comparison: saved });
  } catch (err) {
    handleApiError(res, err, 'Failed to compare ideas');
  }
});

async function startServer() {
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CRITIQ.AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
