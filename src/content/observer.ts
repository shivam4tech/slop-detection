/**
 * Platform-independent debounced feed observer.
 *
 * Design decision: we do NOT continuously observe every mutation.
 * We watch a high-level feed root for childList changes only, debounce
 * heavily, then scan newly inserted posts. This keeps scrolling smooth.
 *
 * The platform's `findFeedRoots` function is injected so this module
 * has no direct dependency on any platform adapter.
 *
 * TODO(v2): IntersectionObserver-based lazy scan for offscreen posts.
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
const SPA_RETRY_MS = [500, 1500];

/**
 * Starts a lightweight MutationObserver on feed containers.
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

  const observer = new MutationObserver((mutations) => {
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

  const roots = findFeedRoots();
  for (const root of roots) {
    observer.observe(root, { childList: true, subtree: true });
  }
  debugLog('observer attached', {
    roots: roots.map((r) => ({
      tag: r.tagName.toLowerCase(),
      id: r.id || null,
      testId: r.getAttribute('data-testid'),
      className: (r.getAttribute('class') || '').slice(0, 60),
    })),
  });

  // LinkedIn is an SPA — reattach if the main shell remounts.
  // Also trigger a scan: content may already be present in the new roots
  // (profile activity, company posts, etc.) and the main observer only
  // fires on *future* mutations.
  const shellObserver = new MutationObserver(() => {
    const nextRoots = findFeedRoots();
    for (const root of nextRoots) {
      observer.observe(root, { childList: true, subtree: true });
    }
    debugLog('observer reattached after shell mutation', { rootCount: nextRoots.length });
    debounced();
  });
  shellObserver.observe(document.body, { childList: true, subtree: false });

  // Detect SPA URL changes that may not trigger DOM mutations.
  // LinkedIn uses pushState for all navigations (feed → profile → company).
  // We call onPossiblyNewContent directly (not debounced) so the scan runs
  // immediately after navigation. The debounced MutationObserver path is
  // only for catching async-loaded content (infinite scroll).
  // Schedule short retries after SPA navigation so content that arrives
  // after the immediate (too-early) scan still gets caught.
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
    onPossiblyNewContent();
    scheduleNavRetry();
  }) as typeof history.pushState;
  history.replaceState = ((data: unknown, title: string, url?: string | null) => {
    origReplaceState(data, title, url);
    debugLog('replaceState detected');
    onPossiblyNewContent();
    scheduleNavRetry();
  }) as typeof history.replaceState;
  const onPopState = (): void => {
    debugLog('popstate detected');
    onPossiblyNewContent();
    scheduleNavRetry();
  };
  window.addEventListener('popstate', onPopState);

  return () => {
    observer.disconnect();
    shellObserver.disconnect();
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
