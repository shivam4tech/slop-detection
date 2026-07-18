/**
 * Badge + floating detail panel UI injected into LinkedIn posts.
 * Styled to feel native (see styles/badge.css and styles/panel.css).
 *
 * During DEBUG, a temporary red "TEST" badge is injected first so we can
 * confirm DOM insertion works even if scoring/CSS fails.
 */

import type { DetectionResult } from '../types';
import { getScoreColorToken } from '../core/scorer';
import { truncate } from '../utils/text';
import { DEBUG, debugLog } from '../utils/debug';

const BADGE_CLASS = 'slop-badge';
const PANEL_CLASS = 'slop-panel';
const OPEN_CLASS = 'slop-panel--open';
const TEST_BADGE_CLASS = 'slop-test-badge';

/**
 * Injects a highly visible temporary TEST badge used to verify rendering.
 * Replaced by the real badge once scoring completes.
 *
 * @param post - Post container
 * @returns The test badge element
 */
export function renderTestBadge(post: Element): HTMLElement {
  const existing = post.querySelector(`.${TEST_BADGE_CLASS}`) as HTMLElement | null;
  if (existing) {
    return existing;
  }

  const badge = document.createElement('div');
  badge.className = TEST_BADGE_CLASS;
  badge.textContent = 'TEST';
  badge.setAttribute('data-slop-test', 'true');
  Object.assign(badge.style, {
    position: 'absolute',
    top: '0',
    right: '0',
    background: 'red',
    color: 'white',
    padding: '6px',
    zIndex: '999999',
    fontSize: '12px',
    fontWeight: '700',
    fontFamily: 'system-ui, sans-serif',
    borderRadius: '4px',
    pointerEvents: 'none',
  });

  ensureRelativeHost(post);
  post.appendChild(badge);
  debugLog('TEST badge rendered', { postId: post.getAttribute('data-slop-post-id') });
  return badge;
}

/**
 * Removes the temporary TEST badge from a post.
 *
 * @param post - Post container
 */
export function removeTestBadge(post: Element): void {
  post.querySelectorAll(`.${TEST_BADGE_CLASS}`).forEach((el) => el.remove());
}

/**
 * Creates (or updates) the AI score badge on a post.
 *
 * @param post - Post container
 * @param result - Detection result
 * @param postId - Stable post id for this session
 * @returns The badge element
 */
export function renderBadge(
  post: Element,
  result: DetectionResult,
  postId: string,
): HTMLButtonElement {
  if (DEBUG) {
    removeTestBadge(post);
  }

  const existing = post.querySelector(`.${BADGE_CLASS}`) as HTMLButtonElement | null;
  const badge = existing ?? document.createElement('button');

  const color = getScoreColorToken(result.score);
  badge.className = `${BADGE_CLASS} ${BADGE_CLASS}--${color}`;
  badge.type = 'button';
  badge.setAttribute('data-slop-post-id', postId);
  badge.setAttribute('aria-label', `AI score ${result.score} percent. Click for details.`);
  badge.innerHTML = `
    <span class="${BADGE_CLASS}__icon" aria-hidden="true">🤖</span>
    <span class="${BADGE_CLASS}__label">AI Score</span>
    <span class="${BADGE_CLASS}__score">${result.score}%</span>
  `;

  // Ensure the badge is not clipped behind LinkedIn chrome.
  badge.style.zIndex = '999999';

  if (!existing) {
    badge.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      togglePanel(post, result, badge);
    });
    insertBadge(post, badge);
    debugLog('AI badge rendered', { postId, score: result.score });
  }

  return badge;
}

/**
 * Opens or closes the detail panel for a post.
 *
 * @param post - Post container
 * @param result - Detection result
 * @param badge - Badge that triggered the panel
 */
export function togglePanel(
  post: Element,
  result: DetectionResult,
  badge: HTMLElement,
): void {
  const existing = post.querySelector(`.${PANEL_CLASS}`) as HTMLElement | null;
  if (existing?.classList.contains(OPEN_CLASS)) {
    existing.classList.remove(OPEN_CLASS);
    existing.hidden = true;
    return;
  }

  const panel = existing ?? buildPanel(result);
  if (!existing) {
    post.appendChild(panel);
  } else {
    panel.replaceWith(buildPanel(result));
    const refreshed = post.querySelector(`.${PANEL_CLASS}`) as HTMLElement;
    positionPanel(refreshed, badge);
    refreshed.classList.add(OPEN_CLASS);
    refreshed.hidden = false;
    return;
  }

  positionPanel(panel, badge);
  panel.classList.add(OPEN_CLASS);
  panel.hidden = false;
}

/**
 * Builds the floating detail panel DOM.
 *
 * @param result - Detection result
 * @returns Panel element
 */
function buildPanel(result: DetectionResult): HTMLElement {
  const panel = document.createElement('div');
  panel.className = PANEL_CLASS;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'AI detection details');
  panel.hidden = true;
  panel.style.zIndex = '1000000';

  const phrases =
    result.topPhrases.length > 0
      ? result.topPhrases.map((p) => `<li>${escapeHtml(truncate(p, 60))}</li>`).join('')
      : '<li class="slop-panel__muted">None</li>';

  const rules =
    result.matchedRules.length > 0
      ? result.matchedRules
          .slice(0, 8)
          .map(
            (r) =>
              `<li><strong>${escapeHtml(r.ruleName)}</strong> <span class="slop-panel__muted">(w${r.weight})</span></li>`,
          )
          .join('')
      : '<li class="slop-panel__muted">None</li>';

  panel.innerHTML = `
    <div class="slop-panel__header">
      <span class="slop-panel__title">AI Slop Analysis</span>
      <button type="button" class="slop-panel__close" aria-label="Close">×</button>
    </div>
    <div class="slop-panel__stats">
      <div><span class="slop-panel__stat-label">Score</span><span class="slop-panel__stat-value">${result.score}</span></div>
      <div><span class="slop-panel__stat-label">Confidence</span><span class="slop-panel__stat-value">${result.confidence}%</span></div>
      <div><span class="slop-panel__stat-label">Rules</span><span class="slop-panel__stat-value">${result.matchedRules.length}</span></div>
    </div>
    <p class="slop-panel__band">${escapeHtml(result.bandLabel)}</p>
    <p class="slop-panel__explanation">${escapeHtml(result.explanation)}</p>
    <div class="slop-panel__section">
      <h4>Top phrases</h4>
      <ul>${phrases}</ul>
    </div>
    <div class="slop-panel__section">
      <h4>Matched rules</h4>
      <ul>${rules}</ul>
    </div>
  `;

  panel.querySelector('.slop-panel__close')?.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    panel.classList.remove(OPEN_CLASS);
    panel.hidden = true;
  });

  return panel;
}

/**
 * Positions the panel near the badge inside the post.
 *
 * @param panel - Panel element
 * @param badge - Anchor badge
 */
function positionPanel(panel: HTMLElement, badge: HTMLElement): void {
  panel.style.top = `${badge.offsetTop + badge.offsetHeight + 6}px`;
  panel.style.right = '8px';
}

/**
 * Inserts the badge into a sensible corner of the post.
 *
 * @param post - Post container
 * @param badge - Badge element
 */
function insertBadge(post: Element, badge: HTMLElement): void {
  ensureRelativeHost(post);
  post.appendChild(badge);
}

/**
 * Ensures the post host can position absolute children.
 *
 * @param post - Post container
 */
function ensureRelativeHost(post: Element): void {
  const host = post as HTMLElement;
  const position = getComputedStyle(host).position;
  if (position === 'static' || position === '') {
    host.style.position = 'relative';
  }
  // LinkedIn cards sometimes clip absolute children.
  if (getComputedStyle(host).overflow === 'hidden') {
    host.style.overflow = 'visible';
  }
}

/**
 * Escapes HTML special characters for safe innerHTML interpolation.
 *
 * @param value - Raw string
 * @returns Escaped string
 */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
