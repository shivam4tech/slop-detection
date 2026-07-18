/**
 * Options page controller — rule toggles, threshold, theme, reset.
 *
 * TODO(v2): Wire import/export for custom rule packs.
 * TODO(v2): AI integration toggle when model scoring ships.
 */

import type { ExtensionMessage, ExtensionSettings, RuleOverrideMap } from '../types';
import {
  createDefaultSettings,
  loadSettings,
  resetSettings,
  saveSettings,
} from '../core/storage';
import { allRules, getRuleCount } from '../rules';
import { isRuleEnabled } from '../core/detector';
import { browserAPI } from '../utils/browser';

const detectorEnabled = document.getElementById('detector-enabled') as HTMLInputElement;
const scoreThreshold = document.getElementById('score-threshold') as HTMLInputElement;
const thresholdValue = document.getElementById('threshold-value') as HTMLElement;
const themeSelect = document.getElementById('theme') as HTMLSelectElement;
const rulesList = document.getElementById('rules-list') as HTMLElement;
const ruleCount = document.getElementById('rule-count') as HTMLElement;
const saveBtn = document.getElementById('save-btn') as HTMLButtonElement;
const resetBtn = document.getElementById('reset-btn') as HTMLButtonElement;
const saveStatus = document.getElementById('save-status') as HTMLElement;

/** In-memory draft of rule overrides while editing. */
let draftOverrides: RuleOverrideMap = {};

/**
 * Bootstraps the options page.
 */
async function init(): Promise<void> {
  ruleCount.textContent = `(${getRuleCount()} built-in)`;
  const settings = await loadSettings();
  applyToForm(settings);
  renderRules();

  scoreThreshold.addEventListener('input', () => {
    thresholdValue.textContent = scoreThreshold.value;
  });

  saveBtn.addEventListener('click', () => {
    void onSave();
  });

  resetBtn.addEventListener('click', () => {
    void onReset();
  });
}

/**
 * Populates form controls from settings.
 *
 * @param settings - Settings to display
 */
function applyToForm(settings: ExtensionSettings): void {
  detectorEnabled.checked = settings.detectorEnabled;
  scoreThreshold.value = String(settings.scoreThreshold);
  thresholdValue.textContent = String(settings.scoreThreshold);
  themeSelect.value = settings.theme;
  draftOverrides = { ...settings.ruleOverrides };
}

/**
 * Renders the rule enable/disable list.
 */
function renderRules(): void {
  rulesList.innerHTML = '';
  const sorted = [...allRules].sort((a, b) => a.name.localeCompare(b.name));

  for (const rule of sorted) {
    const enabled = isRuleEnabled(rule, draftOverrides);
    const item = document.createElement('label');
    item.className = 'rule-item';
    item.innerHTML = `
      <input type="checkbox" data-rule-id="${rule.id}" ${enabled ? 'checked' : ''} />
      <div>
        <div class="rule-item__name">${escapeHtml(rule.name)}</div>
        <div class="rule-item__meta">${escapeHtml(rule.category)} · weight ${rule.weight} · ${escapeHtml(rule.id)}</div>
        <div class="rule-item__desc">${escapeHtml(rule.description)}</div>
      </div>
    `;

    const checkbox = item.querySelector('input') as HTMLInputElement;
    checkbox.addEventListener('change', () => {
      // Store explicit override relative to the rule's built-in default.
      draftOverrides[rule.id] = checkbox.checked;
    });

    rulesList.appendChild(item);
  }
}

/**
 * Saves the form to storage and notifies content scripts.
 */
async function onSave(): Promise<void> {
  const settings: ExtensionSettings = {
    ...createDefaultSettings(),
    detectorEnabled: detectorEnabled.checked,
    scoreThreshold: Number(scoreThreshold.value),
    theme: themeSelect.value as ExtensionSettings['theme'],
    ruleOverrides: { ...draftOverrides },
  };

  await saveSettings(settings);
  await notifyUpdated(settings);
  showSaved('Settings saved.');
}

/**
 * Resets all settings to defaults.
 */
async function onReset(): Promise<void> {
  const settings = await resetSettings();
  applyToForm(settings);
  renderRules();
  await notifyUpdated(settings);
  showSaved('Defaults restored.');
}

/**
 * Notifies background / tabs that settings changed.
 *
 * @param settings - New settings
 */
async function notifyUpdated(settings: ExtensionSettings): Promise<void> {
  const message: ExtensionMessage = {
    type: 'SETTINGS_UPDATED',
    payload: { settings },
  };
  try {
    await browserAPI.runtime.sendMessage(message);
  } catch {
    // Ignore if background is unavailable.
  }
}

/**
 * Shows a transient save confirmation.
 *
 * @param text - Message
 */
function showSaved(text: string): void {
  saveStatus.hidden = false;
  saveStatus.textContent = text;
}

/**
 * Escapes HTML for safe interpolation.
 *
 * @param value - Raw string
 * @returns Escaped string
 */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

void init();
