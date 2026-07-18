/**
 * Score banding and aggregation.
 *
 * Score bands (documented in project brief):
 *   0–20  Likely Human
 *  21–50  Possibly AI-assisted
 *  51–75  Likely AI-generated
 *  76–100 Strong AI indicators
 */

import type { DetectionResult, ScoreBand, RuleMatch } from '../types';

/** Inclusive score band thresholds. */
export const SCORE_BANDS = {
  LIKELY_HUMAN_MAX: 20,
  POSSIBLY_ASSISTED_MAX: 50,
  LIKELY_AI_MAX: 75,
  STRONG_AI_MAX: 100,
} as const;

/** Soft cap on raw weighted sum before normalization to 0–100. */
const RAW_SCORE_SOFT_CAP = 40;

/** Extra points per repeated hit of the same rule (diminishing). */
const REPEAT_HIT_BONUS = 0.35;

/**
 * Maps a numeric score to its interpretive band.
 *
 * @param score - Score in 0–100
 * @returns Score band identifier
 */
export function getScoreBand(score: number): ScoreBand {
  if (score <= SCORE_BANDS.LIKELY_HUMAN_MAX) {
    return 'likely-human';
  }
  if (score <= SCORE_BANDS.POSSIBLY_ASSISTED_MAX) {
    return 'possibly-assisted';
  }
  if (score <= SCORE_BANDS.LIKELY_AI_MAX) {
    return 'likely-ai';
  }
  return 'strong-ai';
}

/**
 * Human-readable label for a score band.
 *
 * @param band - Score band
 * @returns Display label
 */
export function getBandLabel(band: ScoreBand): string {
  switch (band) {
    case 'likely-human':
      return 'Likely Human';
    case 'possibly-assisted':
      return 'Possibly AI-assisted';
    case 'likely-ai':
      return 'Likely AI-generated';
    case 'strong-ai':
      return 'Strong AI indicators';
  }
}

/**
 * Converts matched rules into a 0–100 score.
 * Uses weighted sum with diminishing returns for repeated hits,
 * then soft-caps and scales.
 *
 * @param matches - Rules that fired against the text
 * @returns Integer score 0–100
 */
export function computeScore(matches: RuleMatch[]): number {
  if (matches.length === 0) {
    return 0;
  }

  let raw = 0;
  for (const match of matches) {
    const repeatBonus = Math.max(0, match.matchCount - 1) * REPEAT_HIT_BONUS;
    raw += match.weight + repeatBonus;
  }

  // Soft sigmoid-like mapping: approaches 100 asymptotically.
  const normalized = (raw / (raw + RAW_SCORE_SOFT_CAP)) * 100;
  return Math.round(Math.min(100, Math.max(0, normalized)));
}

/**
 * Builds a short explanation string for the floating panel.
 *
 * @param score - Final score
 * @param band - Score band
 * @param matchCount - Number of matched rules
 * @returns Explanation sentence
 */
export function buildExplanation(
  score: number,
  band: ScoreBand,
  matchCount: number,
): string {
  if (matchCount === 0) {
    return 'No common AI writing patterns were detected in this post.';
  }

  const label = getBandLabel(band);
  return `${label} (score ${score}). ${matchCount} pattern${matchCount === 1 ? '' : 's'} matched. This is a heuristic check — not a definitive proof of AI authorship.`;
}

/**
 * CSS color token class suffix for a given score.
 *
 * @param score - Score 0–100
 * @returns Color token: green | yellow | orange | red
 */
export function getScoreColorToken(score: number): 'green' | 'yellow' | 'orange' | 'red' {
  if (score <= SCORE_BANDS.LIKELY_HUMAN_MAX) {
    return 'green';
  }
  if (score <= SCORE_BANDS.POSSIBLY_ASSISTED_MAX) {
    return 'yellow';
  }
  if (score <= SCORE_BANDS.LIKELY_AI_MAX) {
    return 'orange';
  }
  return 'red';
}

/**
 * Assembles the public DetectionResult shape from intermediate values.
 *
 * @param params - Intermediate detection values
 * @returns Complete detection result
 */
export function assembleResult(params: {
  score: number;
  confidence: number;
  matchedRules: RuleMatch[];
  topPhrases: string[];
  textLength: number;
}): DetectionResult {
  const band = getScoreBand(params.score);
  return {
    score: params.score,
    confidence: params.confidence,
    band,
    bandLabel: getBandLabel(band),
    matchedRules: params.matchedRules,
    topPhrases: params.topPhrases,
    explanation: buildExplanation(params.score, band, params.matchedRules.length),
    textLength: params.textLength,
  };
}
