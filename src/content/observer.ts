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

  return () => {
    observer.disconnect();
    shellObserver.disconnect();
    debugLog('observer disconnected');
  };
}
