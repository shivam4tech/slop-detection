import type { RuleMatch } from './rules';

/**
 * Score interpretation bands displayed in the UI.
 * Thresholds are constants in core/scorer.ts — change there, not here.
 */
export type ScoreBand =
  | 'likely-human'
  | 'possibly-assisted'
  | 'likely-ai'
  | 'strong-ai';

/** Per-band contribution used for debugging and the detail panel. */
export interface ScoreBreakdown {
  band: ScoreBand;
  label: string;
  /** Inclusive lower bound of this band (0–100). */
  min: number;
  /** Inclusive upper bound of this band (0–100). */
  max: number;
}

/**
 * Full output of a single detection pass over one post's text.
 *
 * TODO(v2): Add `modelScore?: number` when ML scoring is optional.
 * TODO(v2): Add `userFeedback?: 'fp' | 'tp'` for false-positive reporting.
 */
export interface DetectionResult {
  /** Aggregate AI-likelihood score clamped to 0–100. */
  score: number;
  /** Confidence in the score based on match density and text length (0–100). */
  confidence: number;
  /** Band label derived from score thresholds. */
  band: ScoreBand;
  /** Human-readable band label (e.g. "Likely AI-generated"). */
  bandLabel: string;
  /** All rules that fired, sorted by weight descending. */
  matchedRules: RuleMatch[];
  /** Deduplicated top phrases for quick display. */
  topPhrases: string[];
  /** Short explanation suitable for the floating panel. */
  explanation: string;
  /** Character length of the scanned text (for confidence calc). */
  textLength: number;
}
