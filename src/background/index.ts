/**
 * Background service worker.
 *
 * Keeps a thin message hub so popup/options can ask the active LinkedIn tab
 * to rescan without embedding tab logic in every page.
 *
 * TODO(v2): Caching layer / periodic rule pack updates.
 */

import type { ExtensionMessage } from '../types';
import { loadSettings, updateSettings } from '../core/storage';

chrome.runtime.onInstalled.addListener(() => {
  // Ensure defaults exist on first install.
  void loadSettings();
});

chrome.runtime.onMessage.addListener((message: ExtensionMessage, _sender, sendResponse) => {
  void handleMessage(message).then(sendResponse);
  return true;
});

/**
 * Routes extension-wide messages.
 *
 * @param message - Incoming message
 * @returns Response object
 */
async function handleMessage(
  message: ExtensionMessage,
): Promise<Record<string, unknown>> {
  switch (message.type) {
    case 'GET_SETTINGS': {
      const settings = await loadSettings();
      return { ok: true, settings };
    }
    case 'TOGGLE_DETECTOR': {
      const current = await loadSettings();
      const enabled = message.payload?.enabled ?? !current.detectorEnabled;
      const settings = await updateSettings({ detectorEnabled: enabled });
      await broadcastToLinkedInTabs({ type: 'SETTINGS_UPDATED', payload: { settings } });
      return { ok: true, settings };
    }
    case 'SETTINGS_UPDATED': {
      if (message.payload?.settings) {
        await broadcastToLinkedInTabs(message);
      }
      return { ok: true };
    }
    case 'RESCAN_PAGE': {
      await broadcastToLinkedInTabs({ type: 'RESCAN_PAGE' });
      return { ok: true };
    }
    default:
      return { ok: false };
  }
}

/**
 * Sends a message to all LinkedIn tabs.
 *
 * @param message - Message to broadcast
 */
async function broadcastToLinkedInTabs(message: ExtensionMessage): Promise<void> {
  const tabs = await chrome.tabs.query({ url: 'https://www.linkedin.com/*' });
  await Promise.all(
    tabs.map(async (tab) => {
      if (tab.id === undefined) {
        return;
      }
      try {
        await chrome.tabs.sendMessage(tab.id, message);
      } catch {
        // Tab may not have the content script yet — ignore.
      }
    }),
  );
}
