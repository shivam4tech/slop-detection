/**
 * Text normalization helpers used before rule evaluation.
 * Pure functions — no DOM, no side effects.
 */

/**
 * Collapses whitespace and trims so regex matching is consistent across
 * LinkedIn's varied DOM text extraction.
 *
 * @param text - Raw text extracted from a post
 * @returns Normalized text suitable for rule matching
 */
export function normalizeText(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

/**
 * Extracts a unique list of matched substrings from a regex exec loop,
 * preserving first-seen order and capping at `limit`.
 *
 * @param text - Source text
 * @param regex - Pattern (should use the global flag when possible)
 * @param limit - Maximum phrases to return
 * @returns Deduplicated matched phrases
 */
export function collectMatches(text: string, regex: RegExp, limit = 5): string[] {
  const flags = regex.flags.includes('g') ? regex.flags : `${regex.flags}g`;
  const globalRegex = new RegExp(regex.source, flags);
  const seen = new Set<string>();
  const results: string[] = [];

  let match: RegExpExecArray | null = globalRegex.exec(text);
  while (match !== null && results.length < limit) {
    const phrase = match[0].trim();
    const key = phrase.toLowerCase();
    if (phrase.length > 0 && !seen.has(key)) {
      seen.add(key);
      results.push(phrase);
    }
    // Guard against zero-length matches causing infinite loops.
    if (match[0].length === 0) {
      globalRegex.lastIndex += 1;
    }
    match = globalRegex.exec(text);
  }

  return results;
}

/**
 * Counts how many times a pattern matches in text.
 *
 * @param text - Source text
 * @param regex - Pattern to count
 * @returns Number of non-overlapping matches
 */
export function countMatches(text: string, regex: RegExp): number {
  const flags = regex.flags.includes('g') ? regex.flags : `${regex.flags}g`;
  const globalRegex = new RegExp(regex.source, flags);
  let count = 0;
  let match: RegExpExecArray | null = globalRegex.exec(text);

  while (match !== null) {
    count += 1;
    if (match[0].length === 0) {
      globalRegex.lastIndex += 1;
    }
    match = globalRegex.exec(text);
  }

  return count;
}

/**
 * Truncates a string for display in compact UI panels.
 *
 * @param text - Input string
 * @param maxLength - Maximum characters including ellipsis
 * @returns Truncated string
 */
export function truncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) {
    return text;
  }
  return `${text.slice(0, Math.max(0, maxLength - 1))}…`;
}
