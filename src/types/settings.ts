/**
 * Persisted settings and extension messaging contracts.
 *
 * Storage uses chrome.storage.sync when available, falling back to local.
 * TODO(v2): Dedicated cloud rule sync + settings sync across browsers.
 */

import type { DetectionRule } from './rules';

/** Per-rule enable overrides keyed by rule id. Missing = use rule default. */
export type RuleOverrideMap = Record<string, boolean>;

/**
 * User-configurable extension settings.
 *
 * TODO(v2): Add `customRules: DetectionRule[]` for the regex editor.
 * TODO(v2): Add `aiIntegrationEnabled` when optional model scoring ships.
 */
export interface ExtensionSettings {
  /** Master switch — when false, content script is inert. */
  detectorEnabled: boolean;
  /** Score at/above which the badge uses warning colors more aggressively. */
  scoreThreshold: number;
  /** Per-rule on/off overrides. */
  ruleOverrides: RuleOverrideMap;
  /** Prefer dark panel styling (auto follows LinkedIn when 'auto'). */
  theme: 'auto' | 'light' | 'dark';
  /** Schema version for future migrations. */
  settingsVersion: number;
}

/** Discriminated union of messages between popup / options / content / background. */
export type MessageType =
  | 'GET_SETTINGS'
  | 'SETTINGS_UPDATED'
  | 'RESCAN_PAGE'
  | 'GET_STATUS'
  | 'TOGGLE_DETECTOR';

export interface ExtensionMessage {
  type: MessageType;
  payload?: {
    settings?: ExtensionSettings;
    enabled?: boolean;
  };
}

/** Default settings factory input — rules list used only for documentation. */
export type DefaultSettingsFactory = (rules: DetectionRule[]) => ExtensionSettings;
