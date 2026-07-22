/**
 * Shared type exports for the LinkedIn AI Slop Detector.
 * Keep domain types here so content scripts, popup, and options stay aligned.
 */

export type {
  DetectionRule,
  RuleCategory,
  RuleMatch,
} from './rules';

export type {
  DetectionResult,
  ScoreBand,
  ScoreBreakdown,
} from './detection';

export type {
  ExtensionSettings,
  RuleOverrideMap,
  MessageType,
  ExtensionMessage,
} from './settings';

export type { PlatformAdapter } from './adapter';
