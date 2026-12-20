import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampScore,
  computeDimensionDeltas,
  computeOverallScore,
  computeScoreSpread,
  filterAndSortLeaderboard,
  formatApiErrorMessage,
  formatDelta,
  getScoreLabel,
  getVerdictTag,
  isSafeExternalUrl,
  normalizeReport,
  shouldShowRefinementHardStop,
  sortWeaknessesBySeverity,
  summarizeIdeaPortfolio,
  validateIdeaInput,
} from './scoring.ts';
import { FIELD_LIMITS } from '../types/critiq.ts';
import { SAMPLE_CRITIQUE_REPORT, SAMPLE_LEADERBOARD_ENTRIES } from '../data/sampleReports.ts';

test('clampScore bounds values between 0 and 100', () => {
  assert.equal(clampScore(-10), 0);
  assert.equal(clampScore(142), 100);
  assert.equal(clampScore(67.6), 68);
  assert.equal(clampScore(Number.NaN), 0);
});

test('computeOverallScore returns weighted rounded average', () => {
  const score = computeOverallScore(SAMPLE_CRITIQUE_REPORT.dimensions);
  assert.ok(score >= 45 && score <= 65, `expected score in [45,65], got ${score}`);
});

test('getVerdictTag and getScoreLabel classify score brackets', () => {
  assert.equal(getVerdictTag(25), 'Do Not Build As-Is');
  assert.equal(getVerdictTag(45), 'High Risk Pivot Required');
  assert.equal(getVerdictTag(62), 'Promising With Major Gaps');
  assert.equal(getVerdictTag(75), 'Viable Foundation');
  assert.equal(getVerdictTag(88), 'Strong Conviction');
  assert.equal(getScoreLabel(85), 'Strong');
  assert.equal(getScoreLabel(40), 'Critical');
});

test('sortWeaknessesBySeverity orders critical before high, medium, low', () => {
  const sorted = sortWeaknessesBySeverity([
    { id: '1', severity: 'low' as const },
    { id: '2', severity: 'critical' as const },
    { id: '3', severity: 'medium' as const },
    { id: '4', severity: 'high' as const },
  ]);
  assert.deepEqual(
    sorted.map((x) => x.severity),
    ['critical', 'high', 'medium', 'low'],
  );
});

test('computeDimensionDeltas accurately measures positive and negative shifts', () => {
  const prev = SAMPLE_CRITIQUE_REPORT.dimensions;
  const curr = prev.map((d) =>
    d.key === 'risk' ? { ...d, score: 70 } : { ...d, score: d.score + 5 },
  );
  const deltas = computeDimensionDeltas(prev, curr);
  const riskDelta = deltas.find((d) => d.key === 'risk');
  assert.equal(riskDelta?.delta, 70 - 38);
  assert.equal(formatDelta(12), '+12');
  assert.equal(formatDelta(-4), '-4');
});

test('computeScoreSpread calculates average and spread', () => {
  const { average, spread } = computeScoreSpread([40, 60, 80, 100]);
  assert.equal(average, 70);
  assert.equal(spread, 60);
  assert.deepEqual(computeScoreSpread([]), { average: 0, spread: 0 });
});

test('validateIdeaInput enforces minimum title and description length', () => {
  assert.equal(validateIdeaInput({ title: 'Hi', description: 'Too short' }).valid, false);
  assert.equal(
    validateIdeaInput({
      title: 'Valid Idea Title',
      description: 'A concrete idea description that explains the problem, audience, and business model.',
    }).valid,
    true,
  );
});

test('normalizeReport clamps scores and sorts weaknesses', () => {
  const normalized = normalizeReport({
    ...SAMPLE_CRITIQUE_REPORT,
    weaknesses: [
      ...SAMPLE_CRITIQUE_REPORT.weaknesses.slice(2),
      SAMPLE_CRITIQUE_REPORT.weaknesses[0],
    ],
  });
  assert.equal(normalized.weaknesses[0].severity, 'critical');
  assert.ok(normalized.overallScore >= 0 && normalized.overallScore <= 100);
});

test('summarizeIdeaPortfolio tracks refined delta and timeline order', () => {
  const stats = summarizeIdeaPortfolio(
    [
      {
        id: 1,
        title: 'PulseRent',
        category: 'SaaS',
        targetAudience: null,
        budgetConstraints: null,
        currentVersion: 2,
        isSaved: true,
        initialScore: 54,
        latestScore: 78,
        latestCriticMode: 'investor',
        latestSavageMode: false,
        analysisCount: 2,
        createdAt: '2026-12-10T00:00:00Z',
        updatedAt: '2026-12-12T00:00:00Z',
      },
      {
        id: 2,
        title: 'QuickNote',
        category: 'Tool',
        targetAudience: null,
        budgetConstraints: null,
        currentVersion: 1,
        isSaved: false,
        initialScore: 62,
        latestScore: 62,
        latestCriticMode: 'user',
        latestSavageMode: true,
        analysisCount: 1,
        createdAt: '2026-12-11T00:00:00Z',
        updatedAt: '2026-12-11T00:00:00Z',
      },
    ],
    [
      {
        id: 10,
        ideaId: 1,
        ideaTitle: 'PulseRent',
        versionNumber: 2,
        criticMode: 'investor',
        overallScore: 78,
        delta: 24,
        createdAt: '2026-12-12T00:00:00Z',
      },
    ],
  );

  assert.equal(stats.totalIdeasAnalyzed, 2);
  assert.equal(stats.averageIdeaStrength, 70);
  assert.equal(stats.ideasRefined, 1);
  assert.equal(stats.savedIdeasCount, 1);
  assert.equal(stats.biggestImprovement?.delta, 24);
  assert.equal(stats.activityTimeline.length, 1);
});

test('FIELD_LIMITS allows 800 characters for targetAudience and budgetConstraints', () => {
  assert.equal(FIELD_LIMITS.targetAudience, 800);
  assert.equal(FIELD_LIMITS.budgetConstraints, 800);
});

test('shouldShowRefinementHardStop enforces v3 cap and <= 3 point stagnation', () => {
  const normal = shouldShowRefinementHardStop({ currentVersion: 2, latestDelta: 10 });
  assert.equal(normal.showBanner, false);
  assert.equal(normal.isHardCapped, false);

  const stagnant = shouldShowRefinementHardStop({ currentVersion: 2, latestDelta: 3 });
  assert.equal(stagnant.showBanner, true);
  assert.equal(stagnant.isHardCapped, false);
  assert.equal(stagnant.reason, 'stagnation');
  assert.match(stagnant.message, /Stop tweaking/);

  const capped = shouldShowRefinementHardStop({ currentVersion: 3, latestDelta: 18 });
  assert.equal(capped.showBanner, true);
  assert.equal(capped.isHardCapped, true);
  assert.equal(capped.reason, 'cap');
});

test('formatApiErrorMessage surfaces exact failing fields from Zod details', () => {
  const formatted = formatApiErrorMessage({
    error: 'Invalid re-test request',
    details: ['targetAudience: Too big: expected string to have <=800 characters'],
  });
  assert.match(formatted, /Invalid re-test request/);
  assert.match(formatted, /targetAudience:/);
});

test('isSafeExternalUrl permits only http and https protocols', () => {
  assert.equal(isSafeExternalUrl('https://www.zillow.com/rental-manager/'), true);
  assert.equal(isSafeExternalUrl('http://example.com/pricing'), true);
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeExternalUrl('not-a-url'), false);
});

test('filterAndSortLeaderboard filters by mode, searches, and sorts by score or date', () => {
  const investorOnly = filterAndSortLeaderboard(SAMPLE_LEADERBOARD_ENTRIES, {
    criticMode: 'investor',
    sortBy: 'worst',
  });
  assert.ok(investorOnly.length >= 2);
  assert.ok(investorOnly.every((e) => e.criticMode === 'investor'));
  assert.ok(investorOnly[0].overallScore <= investorOnly[1].overallScore);

  const highest = filterAndSortLeaderboard(SAMPLE_LEADERBOARD_ENTRIES, {
    sortBy: 'highest',
  });
  assert.ok(highest[0].overallScore >= highest[highest.length - 1].overallScore);

  const searched = filterAndSortLeaderboard(SAMPLE_LEADERBOARD_ENTRIES, {
    search: 'Coffee',
  });
  assert.equal(searched.length, 1);
  assert.match(searched[0].ideaTitle, /Coffee/);
});

test('normalizeReport caps next48Hours to exactly 3 tasks and sets brutalOpeningLine', () => {
  const normalized = normalizeReport({
    ...SAMPLE_CRITIQUE_REPORT,
    brutalOpeningLine: '',
    next48Hours: [
      ...(SAMPLE_CRITIQUE_REPORT.next48Hours ?? []),
      { id: 'extra', stepNumber: 4, task: 'Extra', successMetric: 'None', whyNow: 'Never' },
    ],
  });
  assert.equal(normalized.next48Hours?.length, 3);
  assert.ok((normalized.brutalOpeningLine ?? '').length > 10);
});

