import { createHash } from 'crypto';
import type { ModelTier } from '../types/critiq.ts';

/**
 * Model routing configuration.
 * - `fast`: low-cost Gemini Flash Lite for single-shot standard critiques & draft re-formatting.
 * - `deep`: stronger model with high thinking depth for Savage Mode, Multi-Critic, and Devil's Advocate.
 * To unlock an even heavier paid model for Founder Passes later, set FOUNDER_PASS_DEEP_MODEL in server env.
 */
export const MODEL_CONFIG = {
  fast: 'gemini-3.5-flash-lite',
  deep: process.env.FOUNDER_PASS_DEEP_MODEL?.trim() || 'gemini-helium',
  grounding: 'gemini-helium',
} as const;

export interface TierResolution {
  tier: ModelTier;
  model: string;
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high';
  founderPassRequired: boolean;
  creditCost: number;
}

/**
 * Clean credit/rate-limit hook ready to connect to one-time Founder Passes later.
 */
export function resolveModelTier(params: {
  workload:
    | 'single_critique'
    | 'reformat_refinement'
    | 'retest_delta'
    | 'multi_critic'
    | 'devils_advocate'
    | 'comparison';
  savageMode?: boolean;
  hasFounderPass?: boolean;
}): TierResolution {
  const needsDeep =
    params.savageMode === true ||
    params.workload === 'multi_critic' ||
    params.workload === 'devils_advocate' ||
    (params.hasFounderPass === true && params.workload === 'single_critique');

  if (needsDeep) {
    return {
      tier: 'deep',
      model: MODEL_CONFIG.deep,
      thinkingLevel: 'high',
      founderPassRequired: false, // Toggle true once billing gate is enabled
      creditCost: params.workload === 'multi_critic' ? 4 : 2,
    };
  }

  return {
    tier: 'fast',
    model: MODEL_CONFIG.fast,
    thinkingLevel: params.workload === 'retest_delta' ? 'minimal' : 'low',
    founderPassRequired: false,
    creditCost: 1,
  };
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const DEFAULT_TTL_MS = 1000 * 60 * 30; // 30 minutes
const MAX_CACHE_ITEMS = 250;

const responseCache = new Map<string, CacheEntry<unknown>>();

export function buildRequestHash(namespace: string, payload: unknown): string {
  const canonical = JSON.stringify(payload, (_k, v) => {
    if (typeof v === 'string') return v.trim().replace(/\s+/g, ' ');
    return v;
  });
  return createHash('sha256').update(`${namespace}:${canonical}`).digest('hex');
}

export function getCachedResult<T>(key: string): T | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.value as T;
}

export function setCachedResult<T>(key: string, value: T, ttlMs = DEFAULT_TTL_MS): void {
  if (responseCache.size >= MAX_CACHE_ITEMS) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey) responseCache.delete(oldestKey);
  }
  responseCache.set(key, {
    value,
    expiresAt: Date.now() + ttlMs,
  });
}
