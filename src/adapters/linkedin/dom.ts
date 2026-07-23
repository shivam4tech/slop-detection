/**
 * LinkedIn DOM selectors and post text extraction.
 *
 * As of 2026, LinkedIn moved many feed surfaces to CSS-in-JS with hashed
 * class names. Stable attributes (`data-view-name`, `data-id`, `data-urn`,
 * `componentkey`, `data-testid`) are preferred over class names.
 *
 * We keep legacy class selectors as fallbacks for older shells / permalinks.
 *
 * TODO(v2): Abstract behind a PlatformAdapter for Reddit/X/Bluesky.
 */

import { debugLog } from '../../utils/debug';

/** Attribute marking posts we have already scanned / badged. */
export const SCANNED_ATTR = 'data-slop-scanned';

/** Attribute linking a badge to its post container. */
export const POST_ID_ATTR = 'data-slop-post-id';

/**
 * Candidate selectors for feed update / post containers.
 * Union covers legacy class wrappers AND 2026 attribute-based shells.
 *
 * Verified patterns (community + Feb 2026 DOM reports):
 * - [data-view-name="feed-full-update"]
 * - div[data-id^="urn:li:activity"]
 * - div[data-urn^="urn:li:activity"]
 * - div[componentkey*="FeedType_"]
 * - div.feed-shared-update-v2 (legacy, still seen on some surfaces)
 */
export const POST_SELECTORS = [
  '[data-view-name="feed-full-update"]',
  'div[componentkey*="FeedType_"]',
  'div[data-id^="urn:li:activity"]',
  'div[data-id^="urn:li:ugcPost"]',
  'div[data-urn^="urn:li:activity"]',
  '[data-urn^="urn:li:activity"]',
  'div[data-urn^="urn:li:ugcPost"]',
  '[data-urn^="urn:li:ugcPost"]',
  'div[data-urn^="urn:li:aggregatedShare"]',
  '[data-urn^="urn:li:aggregatedShare"]',
  'div[data-urn*="activity:"]',
  'div[data-urn*="ugcPost"]',
  'div.feed-shared-update-v2',
  'div.occludable-update',
] as const;

/** Combined selector string for closest()/querySelectorAll. */
export const POST_SELECTOR_UNION = POST_SELECTORS.join(', ');

/**
 * Selectors for the main post body text.
 * Prefer stable data attributes; fall back to legacy commentary classes.
 */
export const TEXT_SELECTORS = [
  '[data-testid="expandable-text-box"]',
  '[data-view-name="feed-commentary"]',
  '.feed-shared-update-v2__description',
  '.feed-shared-update-v2__commentary',
  '.feed-shared-text',
  '.update-components-text',
  '.feed-shared-inline-show-more-text',
  '.update-components-update-v2__commentary',
  'div.feed-shared-update-v2__description-wrapper',
] as const;

/** Feed roots used by the MutationObserver. */
export const FEED_ROOT_SELECTORS = [
  '[data-testid="mainFeed"]',
  'main.scaffold-layout__main',
  'main[role="main"]',
  'main',
  '.scaffold-finite-scroll__content',
  '.feed-shared-update-list',
  'div.scaffold-finite-scroll',
  '.scaffold-layout__main',
  '[data-view-name="profile-activity"]',
  '[data-view-name="organization-activity"]',
  '[data-view-name*="activity"]',
  '[data-view-name*="organization"]',
] as const;

/**
 * Finds unscanned post containers currently in the document.
 *
 * @param root - Root to query within (document or a subtree)
 * @returns Post elements not yet marked as scanned
 */
export function findUnscannedPosts(root: ParentNode = document): Element[] {
  const posts: Element[] = [];
  const seen = new Set<Element>();

  for (const selector of POST_SELECTORS) {
    let nodes: NodeListOf<Element>;
    try {
      nodes = root.querySelectorAll(selector);
    } catch {
      debugLog('invalid selector skipped', selector);
      continue;
    }

    nodes.forEach((node) => {
      if (seen.has(node) || node.hasAttribute(SCANNED_ATTR)) {
        return;
      }

      // Prefer the outermost matching container so nested matches don't double-scan.
      const outer = (node.parentElement?.closest(POST_SELECTOR_UNION) as Element | null) ?? null;
      if (outer && outer !== node) {
        return;
      }

      // Skip tiny chrome nodes that match broad attribute selectors.
      if (!isPlausiblePostContainer(node)) {
        return;
      }

      seen.add(node);
      posts.push(node);
    });
  }

  debugLog('findUnscannedPosts', {
    candidates: posts.length,
    sample: posts.slice(0, 3).map(describePost),
  });

  return posts;
}

/**
 * Extracts readable text from a LinkedIn post element.
 *
 * @param post - Post container element
 * @returns Concatenated post text, or empty string
 */
export function extractPostText(post: Element): string {
  for (const selector of TEXT_SELECTORS) {
    const el = post.querySelector(selector);
    if (el) {
      const text = readElementText(el);
      if (text.trim().length > 0) {
        return text;
      }
    }
  }

  // Fallback: longest dir=ltr / lang span (LinkedIn often stores commentary there).
  const fromSpans = longestDirectionalText(post);
  if (fromSpans.trim().length >= 40) {
    return fromSpans;
  }

  // Last resort: clone and strip interactive chrome, then read text.
  const clone = post.cloneNode(true) as HTMLElement;
  clone
    .querySelectorAll(
      [
        'button',
        'nav',
        'script',
        'style',
        'iframe',
        '[data-view-name="feed-social-counts"]',
        '[data-view-name="social-actions"]',
        '.social-details',
        '.feed-shared-social-actions',
        '.update-v2-social-activity',
        '.social-details-social-counts',
        '.feed-shared-social-confirmation',
      ].join(', '),
    )
    .forEach((n) => n.remove());

  return readElementText(clone);
}

/**
 * Generates a stable-enough id for a post element for this page session.
 *
 * @param post - Post container
 * @returns Identifier string
 */
export function getPostId(post: Element): string {
  const direct =
    post.getAttribute('data-urn') ||
    post.getAttribute('data-id') ||
    post.getAttribute('componentkey') ||
    post.getAttribute('componentKey');

  if (direct) {
    return direct;
  }

  const nested =
    post.querySelector('[data-urn]')?.getAttribute('data-urn') ||
    post.querySelector('[data-id]')?.getAttribute('data-id') ||
    post.querySelector('[componentkey]')?.getAttribute('componentkey');

  if (nested) {
    return nested;
  }

  const text = extractPostText(post).slice(0, 80);
  return `anon-${simpleHash(text)}`;
}

/**
 * Marks a post as scanned so we do not reprocess it.
 *
 * @param post - Post element
 * @param postId - Associated id
 */
export function markScanned(post: Element, postId: string): void {
  post.setAttribute(SCANNED_ATTR, 'true');
  post.setAttribute(POST_ID_ATTR, postId);
}

/**
 * Clears scan markers so a full rescan can run.
 *
 * @param root - Root to clear within
 */
export function clearScanMarkers(root: ParentNode = document): void {
  root.querySelectorAll(`[${SCANNED_ATTR}]`).forEach((el) => {
    el.removeAttribute(SCANNED_ATTR);
    el.removeAttribute(POST_ID_ATTR);
  });
  root
    .querySelectorAll('.slop-badge, .slop-panel, .slop-test-badge')
    .forEach((el) => el.remove());
}

/**
 * Returns current feed observer roots (exported for observer module).
 *
 * @returns Elements to observe
 */
export function findFeedRoots(): Element[] {
  const found: Element[] = [];

  for (const selector of FEED_ROOT_SELECTORS) {
    try {
      const el = document.querySelector(selector);
      if (el) {
        found.push(el);
      }
    } catch {
      // ignore invalid
    }
  }

  if (!found.includes(document.body)) {
    found.push(document.body);
  }

  // Prefer most specific non-overlapping roots.
  const unique: Element[] = [];
  for (const el of found) {
    if (unique.some((u) => u === el || u.contains(el))) {
      continue;
    }
    // Drop broader roots that contain a more specific one we already kept.
    for (let i = unique.length - 1; i >= 0; i -= 1) {
      if (el.contains(unique[i])) {
        unique.splice(i, 1);
      }
    }
    unique.push(el);
  }

  return unique.length > 0 ? unique : [document.body];
}

/**
 * Heuristic: reject nodes that matched a selector but are clearly not a post card.
 *
 * @param node - Candidate element
 * @returns True when the node looks like a feed post container
 */
function isPlausiblePostContainer(node: Element): boolean {
  const host = node as HTMLElement;
  // Role=listitem without enough content is often a nav chip / filter.
  if (node.getAttribute('role') === 'listitem' && !node.hasAttribute('componentkey')) {
    return false;
  }

  const rect = typeof host.getBoundingClientRect === 'function' ? host.getBoundingClientRect() : null;
  if (rect && rect.height > 0 && rect.height < 40 && rect.width < 120) {
    return false;
  }

  return true;
}

/**
 * Reads visible text from an element.
 *
 * @param el - Element
 * @returns Text content
 */
function readElementText(el: Element): string {
  return ((el as HTMLElement).innerText || el.textContent || '').trim();
}

/**
 * Finds the longest dir=ltr or lang-tagged text blob inside a post.
 *
 * @param post - Post container
 * @returns Longest candidate text
 */
function longestDirectionalText(post: Element): string {
  let best = '';
  post.querySelectorAll('[dir="ltr"], span[lang], p[lang]').forEach((el) => {
    // Skip actor/header chrome when possible.
    if (el.closest('a[href*="/in/"], a[href*="/company/"], button, nav')) {
      return;
    }
    const text = readElementText(el);
    if (text.length > best.length) {
      best = text;
    }
  });
  return best;
}

/**
 * Short description of a post for debug logs.
 *
 * @param post - Post element
 * @returns Debug object
 */
function describePost(post: Element): Record<string, string | null> {
  return {
    tag: post.tagName.toLowerCase(),
    viewName: post.getAttribute('data-view-name'),
    dataId: post.getAttribute('data-id'),
    dataUrn: post.getAttribute('data-urn'),
    componentkey: post.getAttribute('componentkey'),
    className: (post.getAttribute('class') || '').slice(0, 80),
  };
}

/**
 * FNV-1a inspired quick hash for anonymous post ids.
 *
 * @param input - String to hash
 * @returns Base36 hash string
 */
function simpleHash(input: string): string {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}
