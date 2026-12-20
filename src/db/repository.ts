import { and, desc, eq, asc } from 'drizzle-orm';
import { db } from './index.ts';
import {
  analyses,
  comparisons,
  devilsAdvocateSessions,
  ideas,
  ideaVersions,
  users,
} from './schema.ts';
import type {
  ComparisonDelta,
  ComparisonHistoryRecord,
  CriticMode,
  CritiqueReport,
  DashboardStats,
  DevilsAdvocateEvaluation,
  DevilsAdvocateQuestion,
  HeadToHeadComparisonResult,
  IdeaDetailRecord,
  IdeaSummaryRecord,
  LeaderboardEntry,
  RefinementSuggestion,
} from '../types/critiq.ts';
import { summarizeIdeaPortfolio } from '../utils/scoring.ts';

function wrapDbError(context: string, error: unknown): never {
  console.error(`Database error (${context}):`, error);
  throw new Error('Database operation failed. Please try again later.', { cause: error });
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  displayName?: string,
  photoUrl?: string,
) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
        photoUrl: photoUrl ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          ...(displayName ? { displayName } : {}),
          ...(photoUrl ? { photoUrl } : {}),
        },
      })
      .returning();
    return result[0];
  } catch (error) {
    wrapDbError('getOrCreateUser', error);
  }
}

export async function getUserIdeasSummary(uid: string): Promise<IdeaSummaryRecord[]> {
  try {
    const userRows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.uid, uid));
    if (userRows.length === 0) return [];
    const userId = userRows[0].id;

    const ideaRows = await db
      .select()
      .from(ideas)
      .where(eq(ideas.userId, userId))
      .orderBy(desc(ideas.updatedAt));

    const analysisRows = await db
      .select({
        id: analyses.id,
        ideaId: analyses.ideaId,
        criticMode: analyses.criticMode,
        savageMode: analyses.savageMode,
        overallScore: analyses.overallScore,
        createdAt: analyses.createdAt,
      })
      .from(analyses)
      .where(eq(analyses.userId, userId))
      .orderBy(asc(analyses.createdAt));

    const byIdea = new Map<number, typeof analysisRows>();
    for (const a of analysisRows) {
      const list = byIdea.get(a.ideaId) ?? [];
      list.push(a);
      byIdea.set(a.ideaId, list);
    }

    return ideaRows.map((idea) => {
      const list = byIdea.get(idea.id) ?? [];
      const first = list[0];
      const latest = list[list.length - 1];
      return {
        id: idea.id,
        title: idea.title,
        category: idea.category,
        targetAudience: idea.targetAudience,
        budgetConstraints: idea.budgetConstraints,
        currentVersion: idea.currentVersion,
        isSaved: idea.isSaved,
        initialScore: first?.overallScore ?? null,
        latestScore: latest?.overallScore ?? null,
        latestCriticMode: (latest?.criticMode as CriticMode) ?? null,
        latestSavageMode: latest?.savageMode ?? false,
        analysisCount: list.length,
        createdAt: idea.createdAt.toISOString(),
        updatedAt: idea.updatedAt.toISOString(),
      };
    });
  } catch (error) {
    wrapDbError('getUserIdeasSummary', error);
  }
}

export async function getDashboardStats(uid: string): Promise<DashboardStats> {
  try {
    const userRows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.uid, uid));
    if (userRows.length === 0) {
      return summarizeIdeaPortfolio([], [], []);
    }
    const userId = userRows[0].id;
    const summary = await getUserIdeasSummary(uid);

    const recentAnalysisRows = await db
      .select({
        id: analyses.id,
        ideaId: analyses.ideaId,
        ideaTitle: ideas.title,
        versionNumber: ideaVersions.versionNumber,
        criticMode: analyses.criticMode,
        overallScore: analyses.overallScore,
        comparison: analyses.comparison,
        createdAt: analyses.createdAt,
      })
      .from(analyses)
      .innerJoin(ideas, eq(analyses.ideaId, ideas.id))
      .innerJoin(ideaVersions, eq(analyses.versionId, ideaVersions.id))
      .where(eq(analyses.userId, userId))
      .orderBy(desc(analyses.createdAt))
      .limit(12);

    const recentCompRows = await db
      .select({
        id: comparisons.id,
        ideaATitle: comparisons.ideaATitle,
        ideaBTitle: comparisons.ideaBTitle,
        result: comparisons.result,
        createdAt: comparisons.createdAt,
      })
      .from(comparisons)
      .where(eq(comparisons.userId, userId))
      .orderBy(desc(comparisons.createdAt))
      .limit(6);

    return summarizeIdeaPortfolio(
      summary,
      recentAnalysisRows.map((r) => ({
        id: r.id,
        ideaId: r.ideaId,
        ideaTitle: r.ideaTitle,
        versionNumber: r.versionNumber,
        criticMode: r.criticMode,
        overallScore: r.overallScore,
        delta: r.comparison?.scoreDelta ?? null,
        createdAt: r.createdAt.toISOString(),
      })),
      recentCompRows.map((c) => ({
        id: c.id,
        ideaATitle: c.ideaATitle,
        ideaBTitle: c.ideaBTitle,
        winnerLabel: c.result.winnerLabel,
        createdAt: c.createdAt.toISOString(),
      })),
    );
  } catch (error) {
    wrapDbError('getDashboardStats', error);
  }
}

export async function getIdeaDetail(uid: string, ideaId: number): Promise<IdeaDetailRecord | null> {
  try {
    const rows = await db
      .select({ idea: ideas })
      .from(ideas)
      .innerJoin(users, eq(ideas.userId, users.id))
      .where(and(eq(ideas.id, ideaId), eq(users.uid, uid)));

    if (rows.length === 0) return null;
    const idea = rows[0].idea;

    const versionRows = await db
      .select()
      .from(ideaVersions)
      .where(eq(ideaVersions.ideaId, idea.id))
      .orderBy(asc(ideaVersions.versionNumber));

    const versionMap = new Map(versionRows.map((v) => [v.id, v.versionNumber]));

    const analysisRows = await db
      .select()
      .from(analyses)
      .where(eq(analyses.ideaId, idea.id))
      .orderBy(desc(analyses.createdAt));

    const daRows = await db
      .select()
      .from(devilsAdvocateSessions)
      .where(eq(devilsAdvocateSessions.ideaId, idea.id))
      .orderBy(desc(devilsAdvocateSessions.createdAt));

    const sortedAsc = [...analysisRows].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
    );
    const first = sortedAsc[0];
    const latest = sortedAsc[sortedAsc.length - 1];

    return {
      id: idea.id,
      title: idea.title,
      category: idea.category,
      targetAudience: idea.targetAudience,
      budgetConstraints: idea.budgetConstraints,
      supportingContext: idea.supportingContext,
      currentVersion: idea.currentVersion,
      isSaved: idea.isSaved,
      initialScore: first?.overallScore ?? null,
      latestScore: latest?.overallScore ?? null,
      latestCriticMode: (latest?.criticMode as CriticMode) ?? null,
      latestSavageMode: latest?.savageMode ?? false,
      analysisCount: analysisRows.length,
      createdAt: idea.createdAt.toISOString(),
      updatedAt: idea.updatedAt.toISOString(),
      versions: versionRows.map((v) => ({
        id: v.id,
        ideaId: v.ideaId,
        versionNumber: v.versionNumber,
        title: v.title,
        description: v.description,
        targetAudience: v.targetAudience,
        budgetConstraints: v.budgetConstraints,
        supportingContext: v.supportingContext,
        changeSummary: v.changeSummary,
        appliedSuggestions: v.appliedSuggestions ?? null,
        createdAt: v.createdAt.toISOString(),
      })),
      analyses: analysisRows.map((a) => ({
        id: a.id,
        ideaId: a.ideaId,
        versionId: a.versionId,
        versionNumber: versionMap.get(a.versionId) ?? 1,
        criticMode: a.criticMode as CriticMode,
        savageMode: a.savageMode,
        overallScore: a.overallScore,
        report: a.report,
        parentAnalysisId: a.parentAnalysisId,
        comparison: a.comparison ?? null,
        isPublic: a.isPublic,
        publishedAt: a.publishedAt ? a.publishedAt.toISOString() : null,
        createdAt: a.createdAt.toISOString(),
      })),
      devilsAdvocateSessions: daRows.map((d) => ({
        id: d.id,
        ideaId: d.ideaId,
        analysisId: d.analysisId,
        questions: d.questions,
        answers: d.answers ?? null,
        evaluation: d.evaluation ?? null,
        createdAt: d.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    wrapDbError('getIdeaDetail', error);
  }
}

export async function createIdeaWithInitialAnalysis(params: {
  userId: number;
  title: string;
  description: string;
  category: string;
  targetAudience?: string | null;
  budgetConstraints?: string | null;
  supportingContext?: string | null;
  criticMode: CriticMode;
  savageMode: boolean;
  report: CritiqueReport;
}) {
  try {
    const [idea] = await db
      .insert(ideas)
      .values({
        userId: params.userId,
        title: params.title,
        category: params.category,
        targetAudience: params.targetAudience ?? null,
        budgetConstraints: params.budgetConstraints ?? null,
        supportingContext: params.supportingContext ?? null,
        currentVersion: 1,
        isSaved: false,
      })
      .returning();

    const [version] = await db
      .insert(ideaVersions)
      .values({
        ideaId: idea.id,
        versionNumber: 1,
        title: params.title,
        description: params.description,
        targetAudience: params.targetAudience ?? null,
        budgetConstraints: params.budgetConstraints ?? null,
        supportingContext: params.supportingContext ?? null,
        changeSummary: 'Initial concept submitted for critique.',
      })
      .returning();

    const [analysis] = await db
      .insert(analyses)
      .values({
        ideaId: idea.id,
        versionId: version.id,
        userId: params.userId,
        criticMode: params.criticMode,
        savageMode: params.savageMode,
        overallScore: params.report.overallScore,
        report: params.report,
      })
      .returning();

    return { idea, version, analysis };
  } catch (error) {
    wrapDbError('createIdeaWithInitialAnalysis', error);
  }
}

export async function createNewVersionAndRetest(params: {
  userId: number;
  ideaId: number;
  newVersionNumber: number;
  title: string;
  description: string;
  targetAudience?: string | null;
  budgetConstraints?: string | null;
  supportingContext?: string | null;
  changeSummary: string;
  appliedSuggestions: RefinementSuggestion[];
  criticMode: CriticMode;
  savageMode: boolean;
  report: CritiqueReport;
  parentAnalysisId: number;
  comparison: ComparisonDelta;
}) {
  try {
    const [version] = await db
      .insert(ideaVersions)
      .values({
        ideaId: params.ideaId,
        versionNumber: params.newVersionNumber,
        title: params.title,
        description: params.description,
        targetAudience: params.targetAudience ?? null,
        budgetConstraints: params.budgetConstraints ?? null,
        supportingContext: params.supportingContext ?? null,
        changeSummary: params.changeSummary,
        appliedSuggestions: params.appliedSuggestions,
      })
      .returning();

    await db
      .update(ideas)
      .set({
        title: params.title,
        targetAudience: params.targetAudience ?? null,
        currentVersion: params.newVersionNumber,
        updatedAt: new Date(),
      })
      .where(and(eq(ideas.id, params.ideaId), eq(ideas.userId, params.userId)));

    const [analysis] = await db
      .insert(analyses)
      .values({
        ideaId: params.ideaId,
        versionId: version.id,
        userId: params.userId,
        criticMode: params.criticMode,
        savageMode: params.savageMode,
        overallScore: params.report.overallScore,
        report: params.report,
        parentAnalysisId: params.parentAnalysisId,
        comparison: params.comparison,
      })
      .returning();

    return { version, analysis };
  } catch (error) {
    wrapDbError('createNewVersionAndRetest', error);
  }
}

export async function insertAnalysisForVersion(params: {
  userId: number;
  ideaId: number;
  versionId: number;
  criticMode: CriticMode;
  savageMode: boolean;
  report: CritiqueReport;
}) {
  try {
    const [analysis] = await db
      .insert(analyses)
      .values({
        ideaId: params.ideaId,
        versionId: params.versionId,
        userId: params.userId,
        criticMode: params.criticMode,
        savageMode: params.savageMode,
        overallScore: params.report.overallScore,
        report: params.report,
      })
      .returning();

    await db
      .update(ideas)
      .set({ updatedAt: new Date() })
      .where(eq(ideas.id, params.ideaId));

    return analysis;
  } catch (error) {
    wrapDbError('insertAnalysisForVersion', error);
  }
}

export async function toggleSaveIdea(uid: string, ideaId: number, isSaved: boolean) {
  try {
    const userRows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.uid, uid));
    if (userRows.length === 0) return null;

    const updated = await db
      .update(ideas)
      .set({ isSaved, updatedAt: new Date() })
      .where(and(eq(ideas.id, ideaId), eq(ideas.userId, userRows[0].id)))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    wrapDbError('toggleSaveIdea', error);
  }
}

export async function deleteIdea(uid: string, ideaId: number): Promise<boolean> {
  try {
    const userRows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.uid, uid));
    if (userRows.length === 0) return false;

    const deleted = await db
      .delete(ideas)
      .where(and(eq(ideas.id, ideaId), eq(ideas.userId, userRows[0].id)))
      .returning({ id: ideas.id });
    return deleted.length > 0;
  } catch (error) {
    wrapDbError('deleteIdea', error);
  }
}

export async function duplicateIdea(uid: string, ideaId: number): Promise<number | null> {
  try {
    const detail = await getIdeaDetail(uid, ideaId);
    if (!detail) return null;

    const userRows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.uid, uid));
    if (userRows.length === 0) return null;

    const latestVersion = detail.versions[detail.versions.length - 1];
    if (!latestVersion) return null;

    const [newIdea] = await db
      .insert(ideas)
      .values({
        userId: userRows[0].id,
        title: `${detail.title} (Copy)`,
        category: detail.category,
        targetAudience: detail.targetAudience,
        budgetConstraints: detail.budgetConstraints,
        supportingContext: detail.supportingContext,
        currentVersion: 1,
        isSaved: false,
      })
      .returning();

    await db.insert(ideaVersions).values({
      ideaId: newIdea.id,
      versionNumber: 1,
      title: `${latestVersion.title} (Copy)`,
      description: latestVersion.description,
      targetAudience: latestVersion.targetAudience,
      budgetConstraints: latestVersion.budgetConstraints,
      supportingContext: latestVersion.supportingContext,
      changeSummary: `Duplicated from "${detail.title}" (v${latestVersion.versionNumber}).`,
    });

    return newIdea.id;
  } catch (error) {
    wrapDbError('duplicateIdea', error);
  }
}

export async function saveDevilsAdvocateSession(params: {
  ideaId: number;
  analysisId: number;
  questions: DevilsAdvocateQuestion[];
}) {
  try {
    const [row] = await db
      .insert(devilsAdvocateSessions)
      .values({
        ideaId: params.ideaId,
        analysisId: params.analysisId,
        questions: params.questions,
      })
      .returning();
    return row;
  } catch (error) {
    wrapDbError('saveDevilsAdvocateSession', error);
  }
}

export async function updateDevilsAdvocateEvaluation(params: {
  sessionId: number;
  ideaId: number;
  answers: Record<string, string>;
  evaluation: DevilsAdvocateEvaluation;
}) {
  try {
    const [row] = await db
      .update(devilsAdvocateSessions)
      .set({
        answers: params.answers,
        evaluation: params.evaluation,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(devilsAdvocateSessions.id, params.sessionId),
          eq(devilsAdvocateSessions.ideaId, params.ideaId),
        ),
      )
      .returning();
    return row ?? null;
  } catch (error) {
    wrapDbError('updateDevilsAdvocateEvaluation', error);
  }
}

export async function saveComparison(params: {
  userId: number;
  ideaATitle: string;
  ideaADescription: string;
  ideaBTitle: string;
  ideaBDescription: string;
  savageMode: boolean;
  result: HeadToHeadComparisonResult;
}): Promise<ComparisonHistoryRecord> {
  try {
    const [row] = await db
      .insert(comparisons)
      .values({
        userId: params.userId,
        ideaATitle: params.ideaATitle,
        ideaADescription: params.ideaADescription,
        ideaBTitle: params.ideaBTitle,
        ideaBDescription: params.ideaBDescription,
        savageMode: params.savageMode,
        result: params.result,
      })
      .returning();

    return {
      id: row.id,
      ideaATitle: row.ideaATitle,
      ideaADescription: row.ideaADescription,
      ideaBTitle: row.ideaBTitle,
      ideaBDescription: row.ideaBDescription,
      savageMode: row.savageMode,
      result: row.result,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('saveComparison', error);
  }
}

export async function getUserComparisons(uid: string): Promise<ComparisonHistoryRecord[]> {
  try {
    const rows = await db
      .select({ comp: comparisons })
      .from(comparisons)
      .innerJoin(users, eq(comparisons.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(comparisons.createdAt))
      .limit(20);

    return rows.map(({ comp }) => ({
      id: comp.id,
      ideaATitle: comp.ideaATitle,
      ideaADescription: comp.ideaADescription,
      ideaBTitle: comp.ideaBTitle,
      ideaBDescription: comp.ideaBDescription,
      savageMode: comp.savageMode,
      result: comp.result,
      createdAt: comp.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('getUserComparisons', error);
  }
}

export async function setAnalysisPublicStatus(
  uid: string,
  analysisId: number,
  isPublic: boolean,
): Promise<{ id: number; isPublic: boolean; publishedAt: string | null } | null> {
  try {
    const userRows = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.uid, uid));
    if (userRows.length === 0) return null;

    const publishedAt = isPublic ? new Date() : null;
    const updated = await db
      .update(analyses)
      .set({ isPublic, publishedAt })
      .where(and(eq(analyses.id, analysisId), eq(analyses.userId, userRows[0].id)))
      .returning({
        id: analyses.id,
        isPublic: analyses.isPublic,
        publishedAt: analyses.publishedAt,
      });

    if (updated.length === 0) return null;
    return {
      id: updated[0].id,
      isPublic: updated[0].isPublic,
      publishedAt: updated[0].publishedAt ? updated[0].publishedAt.toISOString() : null,
    };
  } catch (error) {
    wrapDbError('setAnalysisPublicStatus', error);
  }
}

/**
 * Returns only opted-in public Hall of Shame entries.
 * Intentionally excludes all user PII (email, Firebase UID, private draft body).
 */
export async function getPublicLeaderboard(limit = 60): Promise<LeaderboardEntry[]> {
  try {
    const rows = await db
      .select({
        analysisId: analyses.id,
        ideaTitle: ideaVersions.title,
        category: ideas.category,
        criticMode: analyses.criticMode,
        savageMode: analyses.savageMode,
        overallScore: analyses.overallScore,
        report: analyses.report,
        versionNumber: ideaVersions.versionNumber,
        publishedAt: analyses.publishedAt,
        createdAt: analyses.createdAt,
      })
      .from(analyses)
      .innerJoin(ideas, eq(analyses.ideaId, ideas.id))
      .innerJoin(ideaVersions, eq(analyses.versionId, ideaVersions.id))
      .where(eq(analyses.isPublic, true))
      .orderBy(desc(analyses.publishedAt))
      .limit(limit);

    return rows.map((row) => ({
      analysisId: row.analysisId,
      ideaTitle: row.ideaTitle,
      category: row.category,
      criticMode: row.criticMode as CriticMode,
      savageMode: row.savageMode,
      overallScore: row.overallScore,
      verdictTag: row.report.verdictTag,
      brutalOpeningLine:
        row.report.brutalOpeningLine?.trim() ||
        row.report.biggestFailureReason?.headline ||
        row.report.executiveVerdict?.split(/(?<=[.!?])\s+/)[0] ||
        'Flagged for major structural weaknesses.',
      versionNumber: row.versionNumber,
      publishedAt: (row.publishedAt ?? row.createdAt).toISOString(),
      isSample: false,
    }));
  } catch (error) {
    wrapDbError('getPublicLeaderboard', error);
  }
}

