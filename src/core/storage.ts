/**
 * Settings persistence via chrome.storage.
 *
 * Prefer sync storage so settings follow the user; fall back to local
 * if sync is unavailable (e.g. some Chromium builds).
 *
 * TODO(v2): Settings migration helpers when settingsVersion increments.
 * TODO(v2): Cloud rule sync for community packs.
 */

import type { ExtensionSettings, RuleOverrideMap } from '../types';
import { browserAPI } from '../utils/browser';

/** Current settings schema version — bump when migrating fields. */
export const SETTINGS_VERSION = 1;

/** Default score threshold (middle of "possibly assisted"). */
export const DEFAULT_SCORE_THRESHOLD = 50;

/** Storage key for the settings object. */
const SETTINGS_KEY = 'settings';

/**
 * Creates factory-default settings.
 *
 * @returns Default ExtensionSettings
 */
export function createDefaultSettings(): ExtensionSettings {
  return {
    detectorEnabled: true,
    scoreThreshold: DEFAULT_SCORE_THRESHOLD,
    ruleOverrides: {},
    theme: 'auto',
    settingsVersion: SETTINGS_VERSION,
  };
}

/**
 * Reads settings from chrome.storage, merging with defaults.
 *
 * @returns Resolved settings
 */
export async function loadSettings(): Promise<ExtensionSettings> {
  const defaults = createDefaultSettings();
  try {
    const stored = await storageGet(SETTINGS_KEY);
    if (!stored || typeof stored !== 'object') {
      return defaults;
    }
    return mergeSettings(defaults, stored as Partial<ExtensionSettings>);
  } catch {
    return defaults;
  }
}

/**
 * Persists settings to chrome.storage.
 *
 * @param settings - Full settings object to save
 */
export async function saveSettings(settings: ExtensionSettings): Promise<void> {
  await storageSet(SETTINGS_KEY, settings);
}

/**
 * Updates settings with a partial patch and returns the new object.
 *
 * @param patch - Fields to update
 * @returns Updated settings
 */
export async function updateSettings(
  patch: Partial<ExtensionSettings>,
): Promise<ExtensionSettings> {
  const current = await loadSettings();
  const next: ExtensionSettings = {
    ...current,
    ...patch,
    ruleOverrides: patch.ruleOverrides ?? current.ruleOverrides,
  };
  await saveSettings(next);
  return next;
}

/**
 * Sets a single rule override and persists.
 *
 * @param ruleId - Rule identifier
 * @param enabled - Whether the rule should be enabled
 * @returns Updated settings
 */
export async function setRuleOverride(
  ruleId: string,
  enabled: boolean,
): Promise<ExtensionSettings> {
  const current = await loadSettings();
  const ruleOverrides: RuleOverrideMap = {
    ...current.ruleOverrides,
    [ruleId]: enabled,
  };
  return updateSettings({ ruleOverrides });
}

/**
 * Clears all rule overrides and resets other fields to defaults.
 *
 * @returns Default settings (also persisted)
 */
export async function resetSettings(): Promise<ExtensionSettings> {
  const defaults = createDefaultSettings();
  await saveSettings(defaults);
  return defaults;
}

/**
 * Merges partial stored settings onto defaults safely.
 *
 * @param defaults - Default settings
 * @param partial - Stored partial
 * @returns Merged settings
 */
function mergeSettings(
  defaults: ExtensionSettings,
  partial: Partial<ExtensionSettings>,
): ExtensionSettings {
  return {
    detectorEnabled:
      typeof partial.detectorEnabled === 'boolean'
        ? partial.detectorEnabled
        : defaults.detectorEnabled,
    scoreThreshold:
      typeof partial.scoreThreshold === 'number'
        ? clamp(partial.scoreThreshold, 0, 100)
        : defaults.scoreThreshold,
    ruleOverrides:
      partial.ruleOverrides && typeof partial.ruleOverrides === 'object'
        ? partial.ruleOverrides
        : defaults.ruleOverrides,
    theme:
      partial.theme === 'light' || partial.theme === 'dark' || partial.theme === 'auto'
        ? partial.theme
        : defaults.theme,
    settingsVersion: SETTINGS_VERSION,
  };
}

/**
 * Clamps a number into [min, max].
 *
 * @param value - Input
 * @param min - Lower bound
 * @param max - Upper bound
 * @returns Clamped value
 */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Reads a key from sync storage, falling back to local.
 *
 * @param key - Storage key
 * @returns Stored value or undefined
 */
async function storageGet(key: string): Promise<unknown> {
  const area = getStorageArea();
  const result = await area.get(key);
  return result[key];
}

/**
 * Writes a key/value to sync storage, falling back to local.
 *
 * @param key - Storage key
 * @param value - Value to store
 */
async function storageSet(key: string, value: unknown): Promise<void> {
  const area = getStorageArea();
  await area.set({ [key]: value });
}

/**
 * Selects chrome.storage.sync when available, else local.
 *
 * @returns Storage area
 */
function getStorageArea(): chrome.storage.StorageArea {
  if (browserAPI.storage.sync) {
    return browserAPI.storage.sync;
  }
  return browserAPI.storage.local;
}
