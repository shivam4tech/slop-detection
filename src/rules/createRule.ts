/**
 * Rule factory helper — keeps rule definitions concise and consistent.
 */

import type { DetectionRule, RuleCategory } from '../types';

/** Input for creating a DetectionRule without repeating boilerplate. */
export interface RuleDefinition {
  id: string;
  name: string;
  description: string;
  /** Relative weight 1–10 (higher = stronger AI signal). */
  weight: number;
  /** Source pattern — will be compiled with case-insensitive + global flags. */
  pattern: string;
  category: RuleCategory;
  enabled?: boolean;
  futureNotes?: string;
  /** Extra regex flags beyond the default `gi` (rarely needed). */
  flags?: string;
}

/**
 * Creates a DetectionRule from a concise definition.
 *
 * @param def - Rule definition
 * @returns Fully formed DetectionRule
 */
export function createRule(def: RuleDefinition): DetectionRule {
  const flags = def.flags ?? 'gi';
  return {
    id: def.id,
    name: def.name,
    description: def.description,
    weight: def.weight,
    regex: new RegExp(def.pattern, flags),
    enabled: def.enabled ?? true,
    category: def.category,
    futureNotes: def.futureNotes,
  };
}
