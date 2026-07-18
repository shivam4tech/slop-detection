/**
 * Rule-engine type definitions.
 *
 * Design decision: rules are data, not code. Content scripts never hardcode
 * detection logic — they only feed text into the engine and render results.
 * This keeps V2 additions (custom rules, community packs, ML scoring) additive.
 */

/** High-level grouping used by the options page and future rule packs. */
export type RuleCategory =
  | 'phrase'
  | 'buzzword'
  | 'structure'
  | 'emoji'
  | 'formatting'
  | 'hook'
  | 'tone'
  | 'template';

/**
 * A single detection rule evaluated against post text.
 *
 * TODO(v2): Add `languages?: string[]` for international rule packs.
 * TODO(v2): Add `platform?: Platform[]` when multi-platform support lands.
 */
export interface DetectionRule {
  /** Unique stable identifier (e.g. "phrase-heres-the-thing"). */
  id: string;
  /** Human-readable short name shown in the panel. */
  name: string;
  /** Why this rule exists — shown in UI and helpful for contributors. */
  description: string;
  /** Relative importance when computing the aggregate score (1–10 typical). */
  weight: number;
  /** Case-insensitive pattern matched against post text. */
  regex: RegExp;
  /** Whether the rule is on by default. Users can override in options. */
  enabled: true | false;
  /** Category for filtering and future rule packs. */
  category: RuleCategory;
  /** Optional notes for V2 maintainers (not shown in UI). */
  futureNotes?: string;
}

/** A single rule hit against a piece of text. */
export interface RuleMatch {
  ruleId: string;
  ruleName: string;
  description: string;
  weight: number;
  category: RuleCategory;
  /** Exact substrings captured from the post. */
  matchedPhrases: string[];
  /** How many times the pattern matched. */
  matchCount: number;
}
