/**
 * Core detection engine.
 *
 * Iterates enabled rules, collects matches, and produces a DetectionResult.
 * Content scripts must not contain detection logic — call `detect()` only.
 *
 * TODO(v2): Optional ML scoring pass after regex scoring.
 * TODO(v2): Cache results by content hash for performance.
 */

import type { DetectionResult, DetectionRule, RuleMatch, RuleOverrideMap } from '../types';
import { collectMatches, countMatches, normalizeText } from '../utils/text';
import { computeConfidence } from '../utils/confidence';
import { assembleResult, computeScore } from './scorer';

/** Maximum phrases surfaced in the panel. */
const TOP_PHRASE_LIMIT = 8;

/**
 * Resolves whether a rule is enabled given user overrides.
 *
 * @param rule - Detection rule
 * @param overrides - User override map (missing key = use rule.enabled)
 * @returns True when the rule should run
 */
export function isRuleEnabled(rule: DetectionRule, overrides: RuleOverrideMap): boolean {
  if (Object.prototype.hasOwnProperty.call(overrides, rule.id)) {
    return overrides[rule.id] === true;
  }
  return rule.enabled;
}

/**
 * Evaluates a single rule against normalized text.
 *
 * @param rule - Rule to evaluate
 * @param text - Normalized post text
 * @returns RuleMatch or null if no hits
 */
export function evaluateRule(rule: DetectionRule, text: string): RuleMatch | null {
  const matchCount = countMatches(text, rule.regex);
  if (matchCount === 0) {
    return null;
  }

  return {
    ruleId: rule.id,
    ruleName: rule.name,
    description: rule.description,
    weight: rule.weight,
    category: rule.category,
    matchedPhrases: collectMatches(text, rule.regex, 3),
    matchCount,
  };
}

/**
 * Runs the full detection pipeline against post text.
 *
 * @param rawText - Raw text extracted from a LinkedIn post
 * @param rules - Full rule catalog
 * @param overrides - Per-rule enable overrides from settings
 * @returns Detection result with score, confidence, and matches
 */
export function detect(
  rawText: string,
  rules: DetectionRule[],
  overrides: RuleOverrideMap = {},
): DetectionResult {
  const text = normalizeText(rawText);
  const matchedRules: RuleMatch[] = [];

  for (const rule of rules) {
    if (!isRuleEnabled(rule, overrides)) {
      continue;
    }
    const match = evaluateRule(rule, text);
    if (match !== null) {
      matchedRules.push(match);
    }
  }

  matchedRules.sort((a, b) => b.weight - a.weight || b.matchCount - a.matchCount);

  const topPhrases = dedupePhrases(
    matchedRules.flatMap((m) => m.matchedPhrases),
    TOP_PHRASE_LIMIT,
  );

  const totalHits = matchedRules.reduce((sum, m) => sum + m.matchCount, 0);
  const score = computeScore(matchedRules);
  const confidence = computeConfidence(text.length, matchedRules.length, totalHits);

  return assembleResult({
    score,
    confidence,
    matchedRules,
    topPhrases,
    textLength: text.length,
  });
}

/**
 * Deduplicates phrases case-insensitively while preserving order.
 *
 * @param phrases - Phrases in priority order
 * @param limit - Max phrases to keep
 * @returns Deduplicated phrase list
 */
function dedupePhrases(phrases: string[], limit: number): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const phrase of phrases) {
    const key = phrase.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(phrase);
      if (result.length >= limit) {
        break;
      }
    }
  }
  return result;
}
