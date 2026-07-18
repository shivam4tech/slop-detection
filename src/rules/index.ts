/**
 * Rule catalog entry point.
 *
 * All detection rules are registered here. Content scripts import `allRules`
 * and never define patterns inline.
 *
 * TODO(v2): Load community rule packs and user-defined rules alongside these.
 * TODO(v2): Filter by platform / language when multi-platform support lands.
 */

import type { DetectionRule } from '../types';
import { phraseRules } from './phrases';
import { buzzwordRules } from './buzzwords';
import { hookRules } from './hooks';
import { emojiRules } from './emoji';
import { formattingRules } from './formatting';
import { toneRules } from './tone';
import { templateRules } from './templates';
import { extraRules } from './extra';

/**
 * Complete built-in rule set for V1.
 * Order does not affect scoring (weights do); grouped by category for maintainers.
 */
export const allRules: DetectionRule[] = [
  ...phraseRules,
  ...buzzwordRules,
  ...hookRules,
  ...emojiRules,
  ...formattingRules,
  ...toneRules,
  ...templateRules,
  ...extraRules,
];

/**
 * Returns the number of built-in rules (useful for options page stats).
 *
 * @returns Rule count
 */
export function getRuleCount(): number {
  return allRules.length;
}

/**
 * Looks up a rule by stable id.
 *
 * @param id - Rule id
 * @returns Matching rule or undefined
 */
export function getRuleById(id: string): DetectionRule | undefined {
  return allRules.find((rule) => rule.id === id);
}

/**
 * Returns rules filtered by category.
 *
 * @param category - Rule category
 * @returns Matching rules
 */
export function getRulesByCategory(
  category: DetectionRule['category'],
): DetectionRule[] {
  return allRules.filter((rule) => rule.category === category);
}
