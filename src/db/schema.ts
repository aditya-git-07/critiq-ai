import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type {
  ComparisonDelta,
  CritiqueReport,
  DevilsAdvocateEvaluation,
  DevilsAdvocateQuestion,
  HeadToHeadComparisonResult,
  RefinementSuggestion,
} from '../types/critiq.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  photoUrl: text('photo_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const ideas = pgTable('ideas', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  targetAudience: text('target_audience'),
  budgetConstraints: text('budget_constraints'),
  supportingContext: text('supporting_context'),
  currentVersion: integer('current_version').default(1).notNull(),
  isSaved: boolean('is_saved').default(false).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const ideaVersions = pgTable('idea_versions', {
  id: serial('id').primaryKey(),
  ideaId: integer('idea_id')
    .references(() => ideas.id, { onDelete: 'cascade' })
    .notNull(),
  versionNumber: integer('version_number').notNull(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  targetAudience: text('target_audience'),
  budgetConstraints: text('budget_constraints'),
  supportingContext: text('supporting_context'),
  changeSummary: text('change_summary'),
  appliedSuggestions: jsonb('applied_suggestions').$type<RefinementSuggestion[] | null>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const analyses = pgTable('analyses', {
  id: serial('id').primaryKey(),
  ideaId: integer('idea_id')
    .references(() => ideas.id, { onDelete: 'cascade' })
    .notNull(),
  versionId: integer('version_id')
    .references(() => ideaVersions.id, { onDelete: 'cascade' })
    .notNull(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  criticMode: text('critic_mode').notNull(),
  savageMode: boolean('savage_mode').default(false).notNull(),
  overallScore: integer('overall_score').notNull(),
  report: jsonb('report').$type<CritiqueReport>().notNull(),
  parentAnalysisId: integer('parent_analysis_id'),
  comparison: jsonb('comparison').$type<ComparisonDelta | null>(),
  isPublic: boolean('is_public').default(false).notNull(),
  publishedAt: timestamp('published_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const devilsAdvocateSessions = pgTable('devils_advocate_sessions', {
  id: serial('id').primaryKey(),
  ideaId: integer('idea_id')
    .references(() => ideas.id, { onDelete: 'cascade' })
    .notNull(),
  analysisId: integer('analysis_id')
    .references(() => analyses.id, { onDelete: 'cascade' })
    .notNull(),
  questions: jsonb('questions').$type<DevilsAdvocateQuestion[]>().notNull(),
  answers: jsonb('answers').$type<Record<string, string> | null>(),
  evaluation: jsonb('evaluation').$type<DevilsAdvocateEvaluation | null>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const comparisons = pgTable('comparisons', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  ideaATitle: text('idea_a_title').notNull(),
  ideaADescription: text('idea_a_description').notNull(),
  ideaBTitle: text('idea_b_title').notNull(),
  ideaBDescription: text('idea_b_description').notNull(),
  savageMode: boolean('savage_mode').default(false).notNull(),
  result: jsonb('result').$type<HeadToHeadComparisonResult>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  ideas: many(ideas),
  analyses: many(analyses),
  comparisons: many(comparisons),
}));

export const ideasRelations = relations(ideas, ({ one, many }) => ({
  author: one(users, {
    fields: [ideas.userId],
    references: [users.id],
  }),
  versions: many(ideaVersions),
  analyses: many(analyses),
  devilsAdvocateSessions: many(devilsAdvocateSessions),
}));

export const ideaVersionsRelations = relations(ideaVersions, ({ one, many }) => ({
  idea: one(ideas, {
    fields: [ideaVersions.ideaId],
    references: [ideas.id],
  }),
  analyses: many(analyses),
}));

export const analysesRelations = relations(analyses, ({ one }) => ({
  idea: one(ideas, {
    fields: [analyses.ideaId],
    references: [ideas.id],
  }),
  version: one(ideaVersions, {
    fields: [analyses.versionId],
    references: [ideaVersions.id],
  }),
  author: one(users, {
    fields: [analyses.userId],
    references: [users.id],
  }),
}));

export const devilsAdvocateRelations = relations(devilsAdvocateSessions, ({ one }) => ({
  idea: one(ideas, {
    fields: [devilsAdvocateSessions.ideaId],
    references: [ideas.id],
  }),
  analysis: one(analyses, {
    fields: [devilsAdvocateSessions.analysisId],
    references: [analyses.id],
  }),
}));

export const comparisonsRelations = relations(comparisons, ({ one }) => ({
  author: one(users, {
    fields: [comparisons.userId],
    references: [users.id],
  }),
}));
