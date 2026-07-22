/**
 * DOM smoke test against the 2026 LinkedIn feed fixture.
 * Run: npx tsx scripts/smoke-dom.ts
 *
 * Verifies selectors find posts, text is extracted, detection scores, and
 * badges can be inserted — without requiring a live LinkedIn session.
 */

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Window } from 'happy-dom';
import { findUnscannedPosts, extractPostText, getPostId } from '../src/adapters/linkedin/dom';
import { detect } from '../src/core/detector';
import { allRules } from '../src/rules';
import { renderTestBadge, renderBadge } from '../src/content/ui';
import { createDefaultSettings } from '../src/core/storage';

const rootDir = dirname(fileURLToPath(import.meta.url));
const fixturePath = join(rootDir, '../tests/fixtures/linkedin-feed-2026.html');
const html = readFileSync(fixturePath, 'utf8');

const window = new Window({ url: 'https://www.linkedin.com/feed/' });
const { document } = window;

// happy-dom's document.write is the simplest way to hydrate the fixture.
document.write(html);

// Bind globals expected by content modules.
(globalThis as unknown as { document: Document }).document = document as unknown as Document;
(globalThis as unknown as { window: Window }).window = window as unknown as Window;
(globalThis as unknown as { getComputedStyle: typeof getComputedStyle }).getComputedStyle = (
  elt: Element,
) => window.getComputedStyle(elt as unknown as Element);

const posts = findUnscannedPosts(document);
console.log('posts found:', posts.length);
if (posts.length < 3) {
  console.error('FAIL: expected at least 3 posts in fixture');
  process.exit(1);
}

const settings = createDefaultSettings();
let badges = 0;

for (const post of posts) {
  const postId = getPostId(post);
  const text = extractPostText(post);
  console.log('---');
  console.log('postId:', postId);
  console.log('textLength:', text.length);
  console.log('preview:', text.slice(0, 80).replace(/\s+/g, ' '));

  renderTestBadge(post);
  const testEl = post.querySelector('.slop-test-badge');
  if (!testEl) {
    console.error('FAIL: TEST badge missing');
    process.exit(1);
  }

  const result = detect(text, allRules, settings.ruleOverrides);
  console.log('score:', result.score, 'confidence:', result.confidence, 'rules:', result.matchedRules.length);

  renderBadge(post, result, postId);
  const badge = post.querySelector('.slop-badge');
  if (!badge) {
    console.error('FAIL: AI badge missing');
    process.exit(1);
  }
  badges += 1;
}

console.log('OK: scanned', badges, 'posts with TEST→AI badges');
process.exit(0);
