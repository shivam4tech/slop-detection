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
import { browserAPI } from '../utils/browser';

browserAPI.runtime.onInstalled.addListener(() => {
  void loadSettings();
});

browserAPI.runtime.onMessage.addListener(
  (message: ExtensionMessage, _sender, sendResponse) => {
    handleMessage(message).then(sendResponse).catch(() => {
      // Port closed before response could be delivered — expected during
      // service-worker restart, tab navigation, or extension update.
    });
    return true;
  },
);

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
  let tabs: chrome.tabs.Tab[];
  try {
    tabs = await browserAPI.tabs.query({ url: 'https://www.linkedin.com/*' });
  } catch {
    return;
  }
  await Promise.all(
    tabs.map(async (tab) => {
      if (tab.id === undefined) {
        return;
      }
      try {
        await browserAPI.tabs.sendMessage(tab.id, message);
      } catch {
        // Expected when content script is not yet loaded in the tab,
        // or the extension context was invalidated (update / restart).
      }
    }),
  );
}
