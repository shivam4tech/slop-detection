/**
 * Content script entry — LinkedIn AI Slop Detector.
 *
 * Lifecycle:
 * 1. Load settings
 * 2. Initial scan at document_idle
 * 3. Debounced observation for newly loaded feed items
 * 4. React to settings updates / rescan messages
 *
 * TODO(v2): Platform adapter switch when Reddit/X/Bluesky are added.
 */
console.log("🚀 LinkedIn AI Slop Detector loaded");
import type { ExtensionMessage, ExtensionSettings } from '../types';
import { loadSettings } from '../core/storage';
import { startFeedObserver } from './observer';
import { rescanFeed, scanFeed } from './scanner';
import { clearScanMarkers } from '../adapters/linkedin/dom';

let settings: ExtensionSettings | null = null;
let stopObserver: (() => void) | null = null;

/**
 * Bootstraps the content script.
 */
async function init(): Promise<void> {
  settings = await loadSettings();
  applyTheme(settings);

  if (settings.detectorEnabled) {
    scanFeed(settings);
    stopObserver = startFeedObserver(() => {
      if (settings?.detectorEnabled) {
        scanFeed(settings);
      }
    });
  }

  chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
    void handleMessage(message).then(sendResponse);
    return true;
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync' && area !== 'local') {
      return;
    }
    if (changes.settings) {
      void reloadFromStorage();
    }
  });
}

/**
 * Handles messages from popup / background.
 *
 * @param message - Extension message
 * @returns Response payload
 */
async function handleMessage(
  message: ExtensionMessage,
): Promise<{ ok: boolean; scanned?: number }> {
  switch (message.type) {
    case 'RESCAN_PAGE': {
      const current = settings ?? (await loadSettings());
      const scanned = rescanFeed(current);
      return { ok: true, scanned };
    }
    case 'SETTINGS_UPDATED': {
      if (message.payload?.settings) {
        await applySettings(message.payload.settings);
      } else {
        await reloadFromStorage();
      }
      return { ok: true };
    }
    case 'TOGGLE_DETECTOR': {
      const current = settings ?? (await loadSettings());
      const enabled = message.payload?.enabled ?? !current.detectorEnabled;
      await applySettings({ ...current, detectorEnabled: enabled });
      return { ok: true };
    }
    case 'GET_STATUS': {
      return { ok: true };
    }
    default:
      return { ok: false };
  }
}

/**
 * Reloads settings from storage and reapplies.
 */
async function reloadFromStorage(): Promise<void> {
  const next = await loadSettings();
  await applySettings(next);
}

/**
 * Applies new settings: theme, enable/disable, optional rescan.
 *
 * @param next - Settings to apply
 */
async function applySettings(next: ExtensionSettings): Promise<void> {
  const wasEnabled = settings?.detectorEnabled ?? false;
  settings = next;
  applyTheme(next);

  if (!next.detectorEnabled) {
    stopObserver?.();
    stopObserver = null;
    clearScanMarkers();
    return;
  }

  if (!wasEnabled) {
    scanFeed(next);
    stopObserver?.();
    stopObserver = startFeedObserver(() => {
      if (settings?.detectorEnabled) {
        scanFeed(settings);
      }
    });
  } else {
    // Rule/threshold changes: rescan so badges stay accurate.
    rescanFeed(next);
  }
}

/**
 * Sets a theme class on the documentElement for panel styling.
 *
 * @param current - Settings
 */
function applyTheme(current: ExtensionSettings): void {
  const root = document.documentElement;
  root.classList.remove('slop-theme-light', 'slop-theme-dark');
  if (current.theme === 'light') {
    root.classList.add('slop-theme-light');
  } else if (current.theme === 'dark') {
    root.classList.add('slop-theme-dark');
  }
}

void init();
