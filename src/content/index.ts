/**
 * Content script entry — LinkedIn AI Slop Detector.
 *
 * Lifecycle:
 * 1. Load settings
 * 2. Initial scan (+ delayed retries — LinkedIn feed is SPA-hydrated)
 * 3. Debounced observation for newly loaded feed items
 * 4. React to settings updates / rescan messages
 *
 * CRXJS may call `onExecute` after dynamic import; we also self-boot once
 * so the script runs whether or not the loader invokes onExecute.
 *
 * TODO(v2): Platform adapter switch when Reddit/X/Bluesky are added.
 */

import type { ExtensionMessage, ExtensionSettings } from '../types';
import { loadSettings } from '../core/storage';
import { startFeedObserver } from './observer';
import { rescanFeed, scanFeed } from './scanner';
import { linkedinAdapter } from '../adapters/linkedin/adapter';
import { debugLog, debugWarn, installGetUrlProbe } from '../utils/debug';
import { browserAPI } from '../core/browser';

debugLog('Content script loaded');
installGetUrlProbe();

let settings: ExtensionSettings | null = null;
let stopObserver: (() => void) | null = null;
let bootstrapped = false;
const retryTimeouts: number[] = [];

/** SPA hydration often lands posts after document_idle — retry at these offsets. */
const SCAN_RETRY_MS = [500, 1500, 3000, 6000, 10000] as const;

/**
 * CRXJS content-script module API — invoked by the generated loader.
 *
 * @param perf - Optional inject/load timing from CRXJS
 */
export function onExecute(perf?: { perf?: { injectTime: number; loadTime: number } }): void {
  debugLog('onExecute', perf?.perf ?? null);
  void init();
}

/**
 * Bootstraps the content script (idempotent).
 */
async function init(): Promise<void> {
  if (bootstrapped) {
    debugLog('init skipped — already bootstrapped');
    return;
  }
  bootstrapped = true;
  debugLog('init');

  try {
    settings = await loadSettings();
    debugLog('settings', settings);
    applyTheme(settings);

    if (settings.detectorEnabled) {
      const first = scanFeed(settings, linkedinAdapter);
      debugLog('initial scan result', { scanned: first });
      scheduleRetryScans();
      stopObserver = startFeedObserver(
        () => {
          if (settings?.detectorEnabled) {
            scanFeed(settings, linkedinAdapter);
          }
        },
        linkedinAdapter.findFeedRoots,
      );
    } else {
      debugLog('detector disabled — not scanning');
    }

    browserAPI.runtime.onMessage.addListener(
      (message: ExtensionMessage, _sender, sendResponse) => {
        debugLog('message received', message.type);
        handleMessage(message)
          .then((response) => {
            debugLog('message response', response);
            sendResponse(response);
          })
          .catch(() => {
            // Port closed — expected during navigation or restart.
          });
        return true;
      },
    );

    browserAPI.storage.onChanged.addListener((changes, area) => {
      if (area !== 'sync' && area !== 'local') {
        return;
      }
      if (changes.settings) {
        debugLog('storage settings changed');
        void reloadFromStorage();
      }
    });
  } catch (error) {
    debugWarn('init failed', error);
    bootstrapped = false;
  }
}

/**
 * Schedules delayed rescans for SPA-hydrated feed content.
 */
function scheduleRetryScans(): void {
  clearRetryScans();
  for (const ms of SCAN_RETRY_MS) {
    const id = window.setTimeout(() => {
      if (!settings?.detectorEnabled) {
        return;
      }
      debugLog('retry scan', { afterMs: ms });
      scanFeed(settings, linkedinAdapter);
    }, ms);
    retryTimeouts.push(id);
  }
}

/**
 * Clears pending retry scan timers.
 */
function clearRetryScans(): void {
  for (const id of retryTimeouts) {
    clearTimeout(id);
  }
  retryTimeouts.length = 0;
}

/**
 * Handles messages from popup / background.
 *
 * @param message - Extension message
 * @returns Response payload
 */
async function handleMessage(
  message: ExtensionMessage,
): Promise<{ ok: boolean; scanned?: number; settings?: ExtensionSettings }> {
  switch (message.type) {
    case 'RESCAN_PAGE': {
      const current = settings ?? (await loadSettings());
      const scanned = rescanFeed(current, linkedinAdapter);
      return { ok: true, scanned };
    }
    case 'SETTINGS_UPDATED': {
      if (message.payload?.settings) {
        await applySettings(message.payload.settings);
      } else {
        await reloadFromStorage();
      }
      return { ok: true, settings: settings ?? undefined };
    }
    case 'TOGGLE_DETECTOR': {
      const current = settings ?? (await loadSettings());
      const enabled = message.payload?.enabled ?? !current.detectorEnabled;
      await applySettings({ ...current, detectorEnabled: enabled });
      return { ok: true, settings: settings ?? undefined };
    }
    case 'GET_STATUS': {
      return { ok: true, settings: settings ?? undefined };
    }
    case 'GET_SETTINGS': {
      const current = settings ?? (await loadSettings());
      return { ok: true, settings: current };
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
  debugLog('applySettings', next);
  applyTheme(next);

  if (!next.detectorEnabled) {
    clearRetryScans();
    stopObserver?.();
    stopObserver = null;
    linkedinAdapter.clearScanMarkers();
    return;
  }

  if (!wasEnabled) {
    scanFeed(next, linkedinAdapter);
    scheduleRetryScans();
    stopObserver?.();
    stopObserver = startFeedObserver(
      () => {
        if (settings?.detectorEnabled) {
          scanFeed(settings, linkedinAdapter);
        }
      },
      linkedinAdapter.findFeedRoots,
    );
  } else {
    // Rule/threshold changes: rescan so badges stay accurate.
    rescanFeed(next, linkedinAdapter);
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

// Self-boot for loaders that import the module without calling onExecute.
void init();
