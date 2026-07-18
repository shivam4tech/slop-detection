/**
 * Confidence calculation for detection results.
 *
 * Confidence is separate from score: a short post with one strong phrase
 * may score high but with low confidence; a long post with many hits is
 * both high-score and high-confidence.
 */

/** Minimum characters before we trust the score at all. */
const MIN_TEXT_LENGTH = 40;

/** Soft cap — beyond this length, more text barely increases confidence. */
const IDEAL_TEXT_LENGTH = 400;

/** Match count at which confidence from density saturates. */
const IDEAL_MATCH_COUNT = 6;

/**
 * Computes a 0–100 confidence value from text length and match density.
 *
 * @param textLength - Length of the scanned post text
 * @param matchedRuleCount - Number of distinct rules that fired
 * @param totalMatchHits - Sum of all individual match counts
 * @returns Confidence integer 0–100
 */
export function computeConfidence(
  textLength: number,
  matchedRuleCount: number,
  totalMatchHits: number,
): number {
  if (textLength < MIN_TEXT_LENGTH) {
    return Math.min(25, matchedRuleCount * 5);
  }

  const lengthFactor = Math.min(1, textLength / IDEAL_TEXT_LENGTH);
  const densityFactor = Math.min(1, totalMatchHits / IDEAL_MATCH_COUNT);
  const diversityFactor = Math.min(1, matchedRuleCount / 4);

  const raw =
    lengthFactor * 0.35 + densityFactor * 0.4 + diversityFactor * 0.25;

  return Math.round(Math.min(100, Math.max(0, raw * 100)));
}
