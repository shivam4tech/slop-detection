/**
 * Platform-independent debounced feed observer.
 *
 * Lifecycle:
 * 1. Attach MutationObserver to the current page's feed roots
 * 2. On SPA navigation (pushState/popstate):
 *    a. Find the new page's feed roots
 *    b. Disconnect + reattach the observer to those roots
 *    c. IMMEDIATELY scan (posts already exist per user investigation)
 *    d. Schedule retry scans as safety net
 * 3. The observer continues watching for future mutations (infinite scroll)
 *
 * The platform's `findFeedRoots` function tells the observer which DOM
 * containers to watch on the current page.
 */

import { debounce } from '../utils/debounce';
import { debugLog } from '../utils/debug';

/** Debounce window for DOM mutation batches (ms). */
const MUTATION_DEBOUNCE_MS = 400;

/**
 * Retry delays (ms) after SPA navigation — the immediate scan on pushState
 * fires before React has rendered the new page, so we schedule short retries
 * that bypass the MutationObserver's debounce.
 */
const SPA_RETRY_MS = [500, 1500, 4000];

/**
 * Attaches a MutationObserver to the given roots.
 *
 * @param observer - Observer to attach
 * @param roots - DOM elements to watch
 */
function attachObserver(observer: MutationObserver, roots: Element[]): void {
  for (const root of roots) {
    observer.observe(root, { childList: true, subtree: true });
  }
}

/**
 * Starts a debounced MutationObserver on feed containers.
 *
 * Every time the URL changes (SPA navigation via pushState/popstate)
 * the observer is reattached to the new page's feed roots and a scan
 * is triggered immediately — the user has verified that posts already
 * exist in the DOM at that point.
 *
 * @param onPossiblyNewContent - Callback when new nodes may contain posts
 * @param findFeedRoots - Platform-specific function returning DOM roots to observe
 * @returns Disconnect function
 */
export function startFeedObserver(
  onPossiblyNewContent: () => void,
  findFeedRoots: () => Element[],
): () => void {
  const debounced = debounce(onPossiblyNewContent, MUTATION_DEBOUNCE_MS);

  let observer = new MutationObserver((mutations) => {
    let added = 0;
    for (const mutation of mutations) {
      if (mutation.type === 'childList') {
        added += mutation.addedNodes.length;
      }
    }
    if (added > 0) {
      debugLog('observer fired', { mutations: mutations.length, addedNodes: added });
      debounced();
    }
  });

  const currentRoots = findFeedRoots();
  debugLog('observer initial roots', { rootCount: currentRoots.length });
  attachObserver(observer, currentRoots);

  /**
   * Reconnects the observer to the current page's feed roots and
   * immediately scans. Called after every SPA navigation event.
   */
  const reconnect = (source: string): void => {
    const nextRoots = findFeedRoots();
    debugLog('reconnect', { source, rootCount: nextRoots.length });

    observer.disconnect();
    observer = new MutationObserver((mutations) => {
      let added = 0;
      for (const mutation of mutations) {
        if (mutation.type === 'childList') {
          added += mutation.addedNodes.length;
        }
      }
      if (added > 0) {
        debugLog('observer fired', { mutations: mutations.length, addedNodes: added });
        debounced();
      }
    });
    attachObserver(observer, nextRoots);

    // Immediate scan — posts already exist per user investigation.
    debugLog('immediate scan after reconnect', { source });
    onPossiblyNewContent();
  };

  // Detect SPA URL changes. LinkedIn uses pushState for all navigations
  // (feed → profile → company). We:
  // 1. Reconnect the observer to the new page's feed roots
  // 2. Scan immediately (content already exists)
  // 3. Schedule retries as safety net
  // 4. Continue observing for future mutations (infinite scroll)
  const navRetryTimeouts: number[] = [];
  const scheduleNavRetry = (): void => {
    for (const id of navRetryTimeouts) {
      clearTimeout(id);
    }
    navRetryTimeouts.length = 0;
    for (const ms of SPA_RETRY_MS) {
      const id = window.setTimeout(() => {
        debugLog('nav retry scan', { afterMs: ms });
        onPossiblyNewContent();
      }, ms);
      navRetryTimeouts.push(id);
    }
  };

  const origPushState = history.pushState.bind(history);
  const origReplaceState = history.replaceState.bind(history);
  history.pushState = ((data: unknown, title: string, url?: string | null) => {
    origPushState(data, title, url);
    debugLog('pushState detected');
    reconnect('pushState');
    scheduleNavRetry();
  }) as typeof history.pushState;
  history.replaceState = ((data: unknown, title: string, url?: string | null) => {
    origReplaceState(data, title, url);
    debugLog('replaceState detected');
    reconnect('replaceState');
    scheduleNavRetry();
  }) as typeof history.replaceState;
  const onPopState = (): void => {
    debugLog('popstate detected');
    reconnect('popstate');
    scheduleNavRetry();
  };
  window.addEventListener('popstate', onPopState);

  return () => {
    observer.disconnect();
    for (const id of navRetryTimeouts) {
      clearTimeout(id);
    }
    navRetryTimeouts.length = 0;
    history.pushState = origPushState;
    history.replaceState = origReplaceState;
    window.removeEventListener('popstate', onPopState);
    debugLog('observer disconnected');
  };
}