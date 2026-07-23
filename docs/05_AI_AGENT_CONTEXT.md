# AI Agent Context — LinkedIn AI Slop Detector

> Read this file first before making any changes to this repository.

## Project Overview

The **LinkedIn AI Slop Detector** is a Manifest V3 browser extension that detects patterns commonly associated with AI-generated writing on LinkedIn posts. It uses ~160 regex rules evaluated entirely in the browser — no cloud APIs, no ML, no telemetry.

**Current version:** 1.0.0  
**Target platform:** Chrome (via Linkedin.com)  
**Build system:** Vite + CRXJS plugin  
**Language:** TypeScript (strict mode)  
**Runtime dependencies:** Zero  
**License:** MIT

## Architecture Summary

```
src/
  background/    Service worker message hub
  content/       LinkedIn DOM interaction (selectors, observer, scanner, UI)
  core/          Platform-independent detection engine (detector, scorer, storage)
  rules/         Rule definitions (~160, 8 categories)
  popup/         Extension popup (enable/disable, rescan, about)
  options/       Settings page (rule toggles, threshold, theme)
  types/         Shared TypeScript interfaces
  utils/         Pure utility functions (text, confidence, debounce, browser compat)
  styles/        Injected CSS (badge, panel)
```

The critical architectural invariant: **detection logic lives in `core/` and `rules/`, never in `content/`.** Content scripts are thin orchestrators that call into core modules.

## Coding Philosophy

1. **Pure functions over classes.** No classes in core logic. Functions that take inputs and return outputs are preferred.

2. **Data over code.** Rules are plain objects with regex, weight, and description. The detection engine iterates data, not hardcoded branches.

3. **Minimal coupling.** Each module imports only what it needs. `core/` never imports from `content/`. Rules never import from `core/`.

4. **No magic.** Every score is explainable. Every rule has a documented rationale. No opaque transformations.

5. **Performance by construction.** The architecture prevents slow code: no runtime regex compilation, no continuous observers, no async detection paths.

## Things NEVER to Change

These are non-negotiable. Do not modify them without explicit team discussion.

- **No cloud APIs.** The extension must never send content to a remote server. No fetch/XHR from content or core code.
- **No telemetry.** No analytics calls, no user tracking, no error reporting to external services.
- **No runtime dependencies.** Do not add npm packages that end up in the bundled output.
- **No `any` types.** TypeScript strict mode is enforced by the build. Use `unknown` and narrow.
- **No classes in `core/` or `rules/`.** These should remain pure function modules.
- **No `chrome.runtime.getURL` at scroll time.** Vite config disables sourcemaps and modulepreload explicitly to prevent this.
- **No `IntersectionObserver` in content scripts** (unless explicitly planned for a V2 milestone).
- **No `requestAnimationFrame` in content scripts.**
- **No removal of the `src/core/browser/` compat layer.** It exists so Firefox support is additive.

## Preferred Implementation Style

When adding code, follow these patterns already established in the codebase:

- **New rule:** Add to the appropriate `src/rules/*.ts` file via `createRule()`. Test against all fixture files. Add `futureNotes` if the pattern has known limitations.
- **New selector:** Add to the selector arrays in `src/adapters/linkedin/dom.ts`. Add a comment noting the LinkedIn DOM version and how you verified the selector.
- **New utility:** Add to `src/utils/` as a pure function with JSDoc. Keep it platform-independent.
- **New feature that touches multiple modules:** Update the message types in `src/types/settings.ts`, add handlers in `src/background/index.ts` and `src/content/index.ts`.
- **UI change:** Modify the CSS in `src/styles/`. Test in both light and dark mode (`prefers-color-scheme` and explicit theme classes).

## Performance Expectations

| Operation | Target Budget |
|-----------|---------------|
| Detection per post | <50ms |
| Observer debounce | 400ms |
| Initial scan (30 posts) | <200ms total |
| Badge render | <5ms |
| Panel render | <10ms |
| Retry scan interval | 500ms–10s (exponential) |

The extension should not cause visible jank when scrolling the LinkedIn feed. The debounced observer is key to this — never remove or reduce the debounce.

## Browser Compatibility Expectations

- Chrome is the primary target. Test there first.
- Firefox compatibility should not regress. The `src/core/browser/` shim handles API differences.
- Edge and Brave are Chromium-based — they should work without changes.
- Opera should work via Chromium compatibility.
- Do not use APIs without checking their MV3 availability on Firefox.
- The manifest's `browser_specific_settings.gecko` entry exists for Firefox; keep it updated.

## How to Approach Bug Fixes

1. **Reproduce first.** Use the DOM smoke test (`npm run smoke:dom`) for selector/extraction issues. Use the Chrome smoke test (`npm run smoke:chrome`) for extension lifecycle issues.
2. **Identify the layer.** Is it a DOM selector issue (`adapters/linkedin/dom.ts`)? A detection bug (`core/detector.ts`)? A scoring issue (`core/scorer.ts`)? A UI issue (`content/ui.ts`)?
3. **Fix at the correct layer.** Do not work around a DOM issue in the UI layer. Do not patch a scoring issue in the content script.
4. **Add regression coverage.** Add a test fixture or update an existing one that captures the bug scenario.
5. **Run the full suite.** `npm run lint && npm run typecheck && npm run build && npm run smoke:dom`
6. **Check for side effects.** Does the fix affect the LinkedIn SPA lifecycle? Does it increase detection time? Does it add new console noise?

## How to Avoid Unnecessary Rewrites

- **Do not restructure modules without a roadmap justification.** The current structure anticipates V2 (platform adapters) and V3 (plugin system). If you think the structure should change, check the roadmap first.
- **Do not extract interfaces prematurely.** The `PlatformAdapter` interface is planned for V1.5. Before that, LinkedIn-specific code is acceptable in `content/`.
- **Do not add state management.** There is no state management library. Settings come from `chrome.storage`. Detection results are ephemeral. This is intentional.
- **Do not migrate to a framework.** The content script uses vanilla DOM APIs. The popup and options use vanilla TypeScript. No React, no Vue, no Svelte.
- **Do not rewrite rules as code.** Rules are data. If you need a more complex pattern, extend `createRule()` or the `DetectionRule` interface, not the rule definitions themselves.
- **Do not create a "utils" directory outside `src/`.** All utilities live in `src/utils/`.
- **Do not move types out of `src/types/`.** Shared interfaces must live in one place to prevent drift.

## Token Efficiency Expectations

- Prefer concise, single-purpose functions
- Avoid long JSDoc blocks for trivial getters
- Use destructuring to reduce line count
- Keep regex patterns compact but readable
- Avoid repetitive switch statements — use lookup maps where possible
- Do not add comments that restate the obvious
- Do not add blank lines between related one-liner functions
- Import only what you need — no barrel imports from `@/types`

## Key Files Summary

| File | Purpose |
|------|---------|
| `manifest.config.ts` | Manifest V3 definition (version synced with package.json) |
| `vite.config.ts` | Build config with CRXJS; sourcemap: false, modulePreload: false |
| `src/adapters/linkedin/dom.ts` | All LinkedIn DOM selectors and text extraction |
| `src/content/observer.ts` | Debounced MutationObserver (400ms, childList only) |
| `src/content/scanner.ts` | Scan orchestration — ties dom, detect, and ui together |
| `src/content/ui.ts` | Badge and panel DOM injection |
| `src/core/detector.ts` | Rule iteration, match collection, phrase dedup |
| `src/core/scorer.ts` | Score computation, banding, explanation generation |
| `src/core/storage.ts` | chrome.storage wrapper with defaults merge |
| `src/rules/index.ts` | Aggregates all rule categories into `allRules` |
| `src/rules/createRule.ts` | Rule factory — keeps definitions concise |
| `src/core/browser/index.ts` | `browser`/`chrome` API compatibility shim |
| `src/utils/debug.ts` | Debug logging (off by default in production) |
| `scripts/smoke-dom.ts` | DOM smoke test against static fixture |
| `scripts/smoke-chrome.ts` | E2E Chrome smoke test with Puppeteer |

---

## Session Status — 2026-07-23

### Completed This Session

- **PlatformAdapter architecture** — existing interface in `src/types/adapter.ts` preserved; `src/adapters/linkedin/adapter.ts` wires DOM functions correctly.
- **Browser abstraction** — `src/core/browser/index.ts` provides Chrome/Firefox API shim.
- **Build pipeline (Chrome + Firefox)** — `manifest.config.ts` selects `manifests/chrome.ts` or `manifests/firefox.ts` based on `VITE_TARGET`. Patch script removed; Firefox now generates MV3 directly.
- **Manifest issues resolved** — `scripts/patch-firefox-manifest.mjs` deleted; it was forcing MV2 (`manifest_version: 2`, `background.scripts`, `browser_action`). Both targets now produce clean MV3.
- **False positives reduced** — `isPlausiblePostContainer()` filters out small chrome nodes and role=listitem elements that aren't posts.
- **Home feed detection** — works correctly on initial load and infinite scroll.
- **Person profile detection** — works **after** a manual browser refresh.
- **Company profile detection** — works **after** a manual browser refresh.
- **Chrome build** — `npm run build` passes lint, typecheck, and produces valid MV3 manifest.
- **Firefox build** — `npm run build:firefox` produces valid MV3 manifest with `browser_specific_settings.gecko`.

### Known Unresolved Issue — SPA Navigation Lifecycle

**Problem:** After LinkedIn SPA navigation (feed → person profile, feed → company profile), posts are not automatically scored. A manual browser refresh causes `scanFeed()` to run and badges appear.

**Evidence (verified manually):**
- DOM selectors match correctly — posts match `POST_SELECTORS` on profile/company pages.
- `data-urn` elements exist in the DOM immediately after navigation (verified via `document.querySelectorAll("[data-urn]")`).
- Posts are present in the DOM and visible to the user.
- Red-outline debugging confirms the correct post elements are targeted.
- After a full page refresh, `init()` → `scanFeed()` finds and badges every post.

**Investigation status (root cause not yet isolated):**
- `scanFeed()` is not executing after SPA navigation, even though posts exist in the DOM.
- The MutationObserver appears to not reattach to the new page's feed roots reliably, OR the pushState monkey-patch calls `scanFeed()` before React renders (finding nothing), and the observer never fires afterward because no further DOM mutations occur for the already-rendered posts.
- The exact chain between `history.pushState()` interception, observer reattachment, and `scanFeed()` invocation has not been fully traced.

**TODO for next debugging session:**
1. Add temporary `debugLog` statements to `src/content/observer.ts` showing:
   - Current URL before/after navigation
   - Feed roots returned by `linkedinAdapter.findFeedRoots()`
   - Observer attach/detach events
   - `scanFeed()` start/finish with post counts
   - MutationObserver callback firing (with mutation count)
2. Navigate feed → profile, capture logs.
3. Determine whether `scanFeed()` is called but finds zero posts (timing issue), or is never called at all (lifecycle issue).
4. If it is never called: trace the pushState monkey-patch → `reconnect()` → `onPossiblyNewContent()` chain to find the break.
5. If it is called but finds zero posts: check whether `findFeedRoots()` returns empty/incorrect roots on profile/company pages, or whether `findUnscannedPosts()` filters posts out (e.g., `SCANNED_ATTR` check, `isPlausiblePostContainer()`).
6. **Do not** add more retries, timers, or setInterval to work around the issue. Fix the lifecycle at its source.

**Constraints for the fix:**
- No polling, no `setInterval`, no continuous rescanning.
- No changes to DOM selectors (`POST_SELECTORS`, `FEED_ROOT_SELECTORS`, `TEXT_SELECTORS`).
- No changes to the detection engine, scorer, rules, or UI.
- Observer debounce must remain at 400ms.
- Must work for Chrome and Firefox.
- Must not regress home feed performance. vim
