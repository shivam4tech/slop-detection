/**
 * Extension popup controller.
 */

import type { ExtensionMessage, ExtensionSettings } from '../types';
import { loadSettings, updateSettings } from '../core/storage';
import { browserAPI } from '../utils/browser';

const enableToggle = document.getElementById('enable-toggle') as HTMLInputElement;
const rescanBtn = document.getElementById('rescan-btn') as HTMLButtonElement;
const settingsBtn = document.getElementById('settings-btn') as HTMLButtonElement;
const aboutBtn = document.getElementById('about-btn') as HTMLButtonElement;
const about = document.getElementById('about') as HTMLElement;
const status = document.getElementById('status') as HTMLElement;
const versionEl = document.getElementById('version') as HTMLElement;

versionEl.textContent = browserAPI.runtime.getManifest().version;

/**
 * Initializes popup state from storage.
 */
async function init(): Promise<void> {
  const settings = await loadSettings();
  enableToggle.checked = settings.detectorEnabled;

  enableToggle.addEventListener('change', () => {
    void onToggle(enableToggle.checked);
  });

  rescanBtn.addEventListener('click', () => {
    void onRescan();
  });

  settingsBtn.addEventListener('click', () => {
    browserAPI.runtime.openOptionsPage();
  });

  aboutBtn.addEventListener('click', () => {
    about.hidden = !about.hidden;
  });
}

/**
 * Persists enable/disable and notifies LinkedIn tabs.
 *
 * @param enabled - New detector state
 */
async function onToggle(enabled: boolean): Promise<void> {
  const settings: ExtensionSettings = await updateSettings({ detectorEnabled: enabled });
  await sendRuntime({ type: 'TOGGLE_DETECTOR', payload: { enabled, settings } });
  showStatus(enabled ? 'Detector enabled.' : 'Detector disabled.');
}

/**
 * Asks the active tab to rescan (via background broadcast).
 */
async function onRescan(): Promise<void> {
  await sendRuntime({ type: 'RESCAN_PAGE' });
  let tabs: chrome.tabs.Tab[];
  try {
    tabs = await browserAPI.tabs.query({ active: true, currentWindow: true });
  } catch {
    showStatus('Could not query tabs.');
    return;
  }
  const tab = tabs[0];
  if (tab?.id !== undefined && tab.url?.includes('linkedin.com')) {
    try {
      const response = (await browserAPI.tabs.sendMessage(tab.id, {
        type: 'RESCAN_PAGE',
      } satisfies ExtensionMessage)) as { ok?: boolean; scanned?: number } | undefined;
      if (response?.ok) {
        showStatus(`Rescanned ${response.scanned ?? 0} post(s).`);
      } else {
        showStatus('Rescan requested.');
      }
    } catch {
      showStatus('Content script not reachable — reload the LinkedIn tab.');
    }
    return;
  }
  showStatus('Open a LinkedIn tab to rescan.');
}

/**
 * Sends a message to the background service worker.
 *
 * @param message - Extension message
 */
async function sendRuntime(message: ExtensionMessage): Promise<void> {
  try {
    await browserAPI.runtime.sendMessage(message);
  } catch {
    // Background may be waking up — ignore transient errors.
  }
}

/**
 * Shows a short status line in the popup.
 *
 * @param text - Status text
 */
function showStatus(text: string): void {
  status.hidden = false;
  status.textContent = text;
}

void init();
