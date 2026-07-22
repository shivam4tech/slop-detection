/**
 * Scan orchestration — ties detector, DOM, and UI together.
 *
 * Platform-agnostic: the PlatformAdapter is injected so this module
 * has no direct dependency on any specific platform.
 */

import type { ExtensionSettings, PlatformAdapter } from '../types';
import { detect } from '../core/detector';
import { allRules } from '../rules';
import { renderBadge, renderTestBadge } from './ui';
import { DEBUG, debugLog, debugTime } from '../utils/debug';

/** Minimum text length worth scoring (avoid reactions-only cards). */
const MIN_SCAN_LENGTH = 40;

/**
 * Scans all unscanned posts currently in the DOM.
 *
 * @param settings - Current extension settings
 * @param adapter - Platform adapter for DOM operations
 * @returns Number of posts newly scored
 */
export function scanFeed(settings: ExtensionSettings, adapter: PlatformAdapter): number {
  const endTimer = debugTime('scanFeed');

  if (!settings.detectorEnabled) {
    debugLog('scanFeed skipped — detector disabled');
    endTimer();
    return 0;
  }

  const posts = adapter.findUnscannedPosts();
  debugLog('scanFeed start', { candidates: posts.length });

  let scanned = 0;
  let skippedShort = 0;

  for (const post of posts) {
    const postId = adapter.getPostId(post);
    debugLog('Post found', { postId, tag: post.tagName });

    // Prove rendering works before scoring (DEBUG only).
    if (DEBUG) {
      renderTestBadge(post);
    }

    const text = adapter.extractPostText(post);
    adapter.markScanned(post, postId);

    if (text.trim().length < MIN_SCAN_LENGTH) {
      skippedShort += 1;
      debugLog('Post skipped — text too short', {
        postId,
        textLength: text.trim().length,
        preview: text.trim().slice(0, 80),
      });
      continue;
    }

    const result = detect(text, allRules, settings.ruleOverrides);
    debugLog('Detection', {
      postId,
      textLength: text.length,
      score: result.score,
      confidence: result.confidence,
      matchedRules: result.matchedRules.map((r) => r.ruleName),
      topPhrases: result.topPhrases,
    });

    renderBadge(post, result, postId);
    scanned += 1;
  }

  debugLog('scanFeed finished', { scanned, skippedShort, candidates: posts.length });
  endTimer();
  return scanned;
}

/**
 * Clears badges and rescan markers, then scans again.
 *
 * @param settings - Current settings
 * @param adapter - Platform adapter for DOM operations
 * @returns Number of posts scored
 */
export function rescanFeed(settings: ExtensionSettings, adapter: PlatformAdapter): number {
  debugLog('rescanFeed');
  adapter.clearScanMarkers();
  return scanFeed(settings, adapter);
}
