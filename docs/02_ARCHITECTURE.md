# Architecture — LinkedIn AI Slop Detector

## Overview

The extension follows a standard Manifest V3 architecture with a service worker background, content scripts injected into LinkedIn pages, and extension pages for popup and options. All detection logic lives in shared modules under `src/core/` and `src/rules/` — never in the content script or background directly.

## Extension Lifecycle

```
Browser start
    │
    ▼
Service worker (background) activates
    │
    ├── On install: load default settings into chrome.storage
    │
    └── On message: route between popup/options and content scripts
            │
            ▼
User navigates to linkedin.com
    │
    ▼
Content script injected at document_idle
    │
    ├── Load settings from chrome.storage
    │
    ├── [if enabled] Initial scan of visible feed posts
    │
    ├── [if enabled] Schedule retries at [500, 1500, 3000, 6000, 10000]ms
    │                 (LinkedIn SPA hydrates posts asynchronously)
    │
    ├── [if enabled] Start debounced MutationObserver on feed roots
    │
    └── Listen for runtime messages (rescan, toggle, settings update)
```

## Module Architecture

```
┌────────────────────────────────────────────────────────────────┐
│                     Extension Pages                             │
│  ┌─────────────┐          ┌──────────────┐                    │
│  │   Popup      │          │   Options    │                    │
│  │  (popup/)    │          │  (options/)  │                    │
│  └──────┬───────┘          └──────┬───────┘                    │
│         │                         │                            │
│         │     chrome.runtime      │                            │
│         │     .sendMessage()      │                            │
│         ▼                         ▼                            │
│  ┌─────────────────────────────────────────────────────┐       │
│  │              Background Service Worker               │       │
│  │                   (background/)                      │       │
│  │  - Routes messages between pages and content tabs   │       │
│  │  - Broadcasts SETTINGS_UPDATED to all LinkedIn tabs │       │
│  │  - Forwards RESCAN_PAGE requests                     │       │
│  └──────────────────────┬──────────────────────────────┘       │
│                         │                                       │
│               chrome.tabs.sendMessage()                         │
│                         ▼                                       │
│  ┌─────────────────────────────────────────────────────┐       │
│  │              Content Script (content/)               │       │
│  │                                                     │       │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────────────┐  │       │
│  │  │  dom.ts  │  │ observer │  │   scanner.ts     │  │       │
│  │  │          │  │  .ts     │  │                  │  │       │
│  │  │ Selectors│  │          │  │ Orchestrates     │  │       │
│  │  │ Extraction│  │ Debounced│  │ scan → detect →  │  │       │
│  │  │ Markers  │  │ Observer │  │ render flow      │  │       │
│  │  └──────────┘  └──────────┘  └────────┬─────────┘  │       │
│  │                                       │               │       │
│  │                          ┌────────────┼────────────┐  │       │
│  │                          ▼            ▼            ▼  │       │
│  │                     ┌────────┐ ┌────────┐ ┌────────┐ │       │
│  │                     │detector│ │ scorer │ │ ui.ts  │ │       │
│  │                     │ .ts    │ │ .ts    │ │        │ │       │
│  │                     │ (core/)│ │ (core/ │ │ Badge +│ │       │
│  │                     │        │ │  )     │ │ Panel  │ │       │
│  │                     └────────┘ └────────┘ └────────┘ │       │
│  │                                       │               │       │
│  │                          ┌────────────┘               │       │
│  │                          ▼                            │       │
│  │                     ┌──────────┐                      │       │
│  │                     │  rules/  │                      │       │
│  │                     │ ~160     │                      │       │
│  │                     │ rules    │                      │       │
│  │                     └──────────┘                      │       │
│  └─────────────────────────────────────────────────────┘       │
└────────────────────────────────────────────────────────────────┘
```

## Component Responsibilities

### `background/index.ts`
Message hub. Routes `GET_SETTINGS`, `TOGGLE_DETECTOR`, `SETTINGS_UPDATED`, `RESCAN_PAGE` between extension pages and content scripts. Broadcasts settings changes to all LinkedIn tabs. Keeps no persistent state — loads settings from storage on each request.

### `content/index.ts`
Content script entry point. Bootstraps the detector: loads settings, performs initial feed scan, schedules retries for SPA-hydrated content, starts the observer, listens for runtime messages and storage changes. Supports CRXJS HMR via `onExecute` export.

### `adapters/linkedin/dom.ts`
LinkedIn DOM abstraction. Houses all selectors for post containers, text extraction, and feed roots. Selectors use stable data attributes (`data-view-name`, `data-urn`, `data-testid`) over fragile CSS class names. Provides `findUnscannedPosts()`, `extractPostText()`, `getPostId()`, and scan marker management.

### `content/observer.ts`
Lightweight `MutationObserver` attached to feed root elements. Watches only `childList` mutations (not attributes or character data). Debounces at 400ms. Also watches `document.body` for shell remounting (LinkedIn SPA behavior). Returns a disconnect function.

### `content/scanner.ts`
Scan orchestration. Iterates unscanned posts, extracts text, calls `detect()`, and calls `renderBadge()`. Skips posts under 40 characters. Supports `scanFeed()` (incremental) and `rescanFeed()` (full re-evaluation).

### `content/ui.ts`
Badge and detail panel injection. Creates compact score badges (green/yellow/orange/red) positioned in the post corner. Clicking a badge toggles a floating detail panel showing score, confidence, matched rules, top phrases, and explanation. Panel is positioned relative to the badge.

### `core/detector.ts`
Core detection pipeline. Takes raw text, normalizes it, iterates all enabled rules, collects matches, sorts by weight, deduplicates phrases, and returns a `DetectionResult`. Rules can be individually overridden.

### `core/scorer.ts`
Score aggregation and banding. Applies a weighted sum with diminishing returns for repeated hits, then soft-maps to 0–100 via a sigmoid-like formula: `normalized = raw / (raw + 40) * 100`. Defines score bands and color mappings.

### `core/storage.ts`
Settings persistence. Wraps `chrome.storage.sync` with fallback to `local`. Provides `loadSettings()`, `saveSettings()`, `updateSettings()`, `resetSettings()`, `setRuleOverride()`. Merges stored partials with defaults safely.

### `rules/`
Isolated detection rule definitions. Each category file (`phrases.ts`, `buzzwords.ts`, `hooks.ts`, `emoji.ts`, `formatting.ts`, `tone.ts`, `templates.ts`, `extra.ts`) exports an array of `DetectionRule` objects. Rules are created via a `createRule()` factory that keeps definitions concise. Imported and aggregated in `rules/index.ts`.

### `types/`
Shared TypeScript interfaces. `DetectionRule`, `RuleMatch`, `DetectionResult`, `ExtensionSettings`, `ExtensionMessage` are the core contracts. Kept in one place to prevent drift between modules.

### `utils/`
Pure utility functions. `text.ts` (normalization, match counting, truncation), `confidence.ts` (confidence calculation from length/density/diversity), `debounce.ts`, `debug.ts` (optional verbose logging). Browser API compatibility is in `src/core/browser/`.

### `styles/`
Inject CSS. `badge.css` (compact score badge) and `panel.css` (detail panel overlay). Light/dark aware via `prefers-color-scheme` and explicit theme classes.

## Data Flow (Single Post Scan)

```
LinkedIn feed element appears in DOM
    │
    ▼
MutationObserver fires (childList change)
    │
    ▼
Debounce (400ms) waits for scroll batch to settle
    │
    ▼
scanner.scanFeed() called
    │
    ▼
dom.findUnscannedPosts() — queries POST_SELECTORS against root
    │
    ▼
For each unscanned post:
    │
    ├── dom.getPostId(post) — extracts data-urn or generates hash
    │
    ├── dom.extractPostText(post) — tries TEXT_SELECTORS, falls back
    │
    ├── Skip if text < 40 chars
    │
    ├── detector.detect(text, rules, overrides)
    │       │
    │       ├── normalizeText(text) — collapse whitespace
    │       │
    │       ├── For each enabled rule:
    │       │       └── evaluateRule(rule, text)
    │       │               └── countMatches(text, rule.regex)
    │       │
    │       ├── Sort matched rules by weight descending
    │       │
    │       ├── Deduplicate top phrases (max 8)
    │       │
    │       ├── scorer.computeScore(matches)
    │       │       └── weighted sum + diminishing returns → sigmoid → 0-100
    │       │
    │       ├── computeConfidence(length, matchCount, totalHits)
    │       │       └── length (35%) + density (40%) + diversity (25%)
    │       │
    │       └── Return DetectionResult
    │
    └── ui.renderBadge(post, result, postId)
            │
            ├── Position badge in post corner
            │
            ├── Color by score band (green/yellow/orange/red)
            │
            └── Attach click handler → toggle panel
```

## Messaging Architecture

```
┌─────────┐         ┌────────────┐         ┌─────────────┐
│  Popup   │         │ Background │         │ Content Tab │
├─────────┤         ├────────────┤         ├─────────────┤
│         │────GET_SETTINGS──────►│         │             │
│         │◄───{settings}────────│         │             │
│         │                      │         │             │
│         │────TOGGLE_DETECTOR──►│──broadcast──►SETTINGS_UPDATED
│         │                      │         │             │
│         │────RESCAN_PAGE──────►│──broadcast──►RESCAN_PAGE
│         │                      │         │             │
└─────────┘                      │         │             │
                                 │         │             │
┌─────────┐                      │         │             │
│ Options │                      │         │             │
├─────────┤                      │         │             │
│         │────SAVE_SETTINGS────►│──broadcast──►SETTINGS_UPDATED
│         │◄───{ok}─────────────│         │             │
└─────────┘                      │         │             │
                                 │         │             │
                         Any tab │         │             │
                         storage │         │             │
                         .onChanged────────►reloadFromStorage()
                                         │             │
```

## Key Architectural Decisions

1. **Detection is data, not code.** Rules are plain objects with regex, weight, category, and description. The same detection engine works for built-in, user-defined, and community rules without modification.

2. **Content script is a thin orchestrator.** It does not contain detection logic. It calls `detect()` from `core/` and delegates rendering to `ui.ts`. This keeps the content script small and the detection engine testable.

3. **One debounced observer instead of continuous watching.** A single `MutationObserver` with childList-only filtering and 400ms debounce prevents scroll jank. No `IntersectionObserver` in V1 (planned for V2).

4. **Retry scans for SPA hydration.** LinkedIn's feed loads asynchronously. Posts may appear up to 10 seconds after `document_idle`. Retry timers at increasing intervals catch late-hydrated content.

5. **Selectors use data attributes over class names.** LinkedIn uses hashed CSS-in-JS class names that change frequently. Data attributes like `data-view-name`, `data-urn`, and `data-testid` are more stable.

6. **Score uses sigmoid-like normalization.** Raw weighted sums are capped and mapped through `raw / (raw + 40)` to produce a 0–100 score that approaches 100 asymptotically. This prevents extreme scores from a few high-weight matches.

7. **Confidence is separate from score.** A short post with one strong phrase may score high but have low confidence. A long post with many diverse matches scores high and has high confidence. Users see both numbers.
