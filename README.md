# LinkedIn AI Slop Detector

Detect common AI-generated writing patterns on LinkedIn posts — entirely in your browser.

**No AI APIs. No cloud services. No telemetry. No machine learning.**  
Version 1.0 uses a local regex rule engine only.

## Overview

LinkedIn feeds are full of formulaic “thought leadership” that often reads like it came straight from a chatbot. This Chrome extension (Manifest V3) scores each feed post for familiar AI writing tells — stock phrases, buzzwords, emoji spam, rigid templates — and shows a small badge with an **AI Score (0–100)**.

Click the badge for matched phrases, rules, confidence, and a short explanation.

## Features

- Local-only detection (regex / phrase matching)
- ~160 built-in rules, each documented and independently toggleable
- Score bands: Likely Human → Possibly AI-assisted → Likely AI-generated → Strong AI indicators
- Lightweight LinkedIn-native badge + detail panel (light/dark aware)
- Popup: enable/disable, rescan, settings, about
- Options: per-rule toggles, threshold, theme, reset defaults
- Debounced feed observation — no continuous heavy DOM watching
- Clean architecture ready for v2 (custom rules, multi-platform, optional ML)

## Screenshots

> Place screenshots here before publishing:
>
> - `docs/screenshots/badge.png` — badge on a LinkedIn post
> - `docs/screenshots/panel.png` — detail panel open
> - `docs/screenshots/options.png` — options page

## Installation

### From source (developers)

```bash
git clone https://github.com/your-org/linkedin-ai-slop-detector.git
cd linkedin-ai-slop-detector
npm install
npm run build
```

1. Open Chrome → `chrome://extensions`
2. Enable **Developer mode**
3. Click **Load unpacked**
4. Select the `dist/` folder

### Packaged zip

```bash
npm run package
```

Load the generated `linkedin-ai-slop-detector-v1.0.0.zip` contents (unzipped) via **Load unpacked**, or distribute the zip to collaborators.

## Development

```bash
npm install
npm run dev      # Vite + CRXJS HMR (Chrome)
npm run build    # typecheck + production build → dist/
npm run lint
npm run format
npm run typecheck
npm run package  # build + zip
npm run smoke:dom     # selector/badge smoke against 2026 fixture
npm run smoke:chrome  # real Chrome + unpacked extension E2E
```

After `npm run build`, open `chrome://extensions`, click **Reload** on the extension, then hard-refresh LinkedIn. With `DEBUG = true` in `src/utils/debug.ts`, the page console shows `[SlopDetector]` logs.

Open LinkedIn while `npm run dev` is running; the extension reloads as you edit.

## Architecture

```
┌─────────────┐     messages      ┌──────────────┐
│   Popup /   │ ◄───────────────► │  Background  │
│   Options   │                   │ service worker│
└─────────────┘                   └──────┬───────┘
                                         │
                                         ▼
                                  ┌──────────────┐
                                  │   Content    │
                                  │   script     │
                                  └──────┬───────┘
                                         │
                         ┌───────────────┼───────────────┐
                         ▼               ▼               ▼
              DOM extract (adapter)  Rule engine    Badge / panel
              (adapters/linkedin/)  (core/ + rules/) (content/ui)
```

**Design decisions**

- Detection logic lives in `core/` + `rules/` — never hardcoded in the content script.
- Platform-specific DOM code lives in `adapters/` — the core engine is platform-agnostic.
- Rules are data (`DetectionRule`) so v2 can add user rules and community packs without rewriting the scanner.
- The feed observer is debounced and childList-focused to avoid jank while scrolling.

## Folder structure

```
docs/             Project documentation (read these first)
 01_PROJECT_VISION.md
 02_ARCHITECTURE.md
 03_ENGINEERING_GUIDELINES.md
 04_PRODUCT_ROADMAP.md
 05_AI_AGENT_CONTEXT.md
 06_CONTRIBUTING.md
 07_RULE_DESIGN_GUIDE.md
src/
  adapters/
    linkedin/     LinkedIn DOM selectors and text extraction
  background/     Service worker / message hub
  content/        Content script: observer, scanner, UI
  core/
    browser/      Browser API compatibility shim
    detector.ts   Platform-independent detection pipeline
    scorer.ts     Score aggregation and banding
    storage.ts    Settings persistence (chrome.storage)
  rules/          Isolated detection rules (~160, 8 categories)
  popup/          Extension popup
  options/        Settings page
  types/          Shared TypeScript interfaces
  utils/          Debounce, text helpers, confidence, debug
  styles/         Injected badge and panel CSS
manifests/
  shared.ts       Shared manifest V3 configuration
  chrome.ts       Chrome-specific manifest
  firefox.ts      Firefox-specific manifest (overrides)
public/icons/     Extension icons
tests/
  fixtures/       LinkedIn HTML fixture for DOM smoke tests
  examples/       Human / AI / borderline sample posts
scripts/          Smoke tests and diagnostic tools
manifest.config.ts  Manifest entry point (re-exports manifests/chrome.ts)
```

## Browser Architecture

Browser API access is abstracted through `src/core/browser/index.ts`, which
provides a compatibility shim that prefers Firefox's `browser` API and falls
back to Chrome's `chrome` API. All extension code imports from this module
rather than referencing `chrome` directly.

| Area | Path | Purpose |
|------|------|---------|
| Compat shim | `src/core/browser/index.ts` | Unified `browserAPI` export |
| Storage | `src/core/storage.ts` | Settings persistence via chrome.storage |
| Background | `src/background/index.ts` | Message routing between pages and tabs |
| Content | `src/content/index.ts` | Lifeycle, message handlers, settings sync |

Manifest definitions live in `manifests/` for multi-browser builds:
- `manifests/shared.ts` — common manifest fields
- `manifests/chrome.ts` — Chrome build
- `manifests/firefox.ts` — Firefox build (adds `browser_specific_settings`)

## Adapter Architecture

The detector engine (`core/` + `rules/`) is platform-independent.
Platform-specific DOM interaction is isolated behind an adapter pattern:

```
src/adapters/linkedin/dom.ts   # LinkedIn selectors, text extraction, post IDs
src/adapters/linkedin/...      # Future: LinkedIn-specific observer helpers
```

The content script (`src/content/`) imports from the active adapter.
To add a new platform, create a new adapter directory and wire it into
a platform-aware entry point (planned for V1.5+).

| Concern | Location |
|---------|----------|
| Post container selectors | `src/adapters/<platform>/dom.ts` |
| Text extraction | `src/adapters/<platform>/dom.ts` |
| Feed root detection | `src/adapters/<platform>/dom.ts` |
| Scan markers | `src/adapters/<platform>/dom.ts` |
| Detection (platform-free) | `src/core/detector.ts` |
| Scoring (platform-free) | `src/core/scorer.ts` |
| Rules (platform-free) | `src/rules/` |
| Badge/panel UI | `src/content/ui.ts` |
| Observer | `src/content/observer.ts` |
| Scan orchestration | `src/content/scanner.ts` |

## Scoring

| Score  | Band                   |
|--------|------------------------|
| 0–20   | Likely Human           |
| 21–50  | Possibly AI-assisted   |
| 51–75  | Likely AI-generated    |
| 76–100 | Strong AI indicators   |

Confidence is separate from score and reflects text length + match density.

## Manual verification

Sample posts live under `tests/examples/`:

- `human/` — should score low
- `ai/` — should score high
- `borderline/` — mixed signals

Paste them into a LinkedIn post draft (or evaluate via the detector modules in a scratch script) to sanity-check rules after changes.

## Roadmap (v2.0)

- [ ] Machine learning / optional model scoring
- [ ] Custom regex editor in options
- [ ] User feedback & false-positive reporting
- [ ] Cloud / community rule sync
- [ ] Firefox & Edge support
- [ ] Reddit, Twitter/X, Bluesky adapters
- [ ] Result caching & further performance work
- [ ] International language rule packs

## Known limitations

- Heuristic only — **not proof** of AI authorship
- LinkedIn DOM changes can break selectors; PRs welcome
- English-centric rules in v1
- Short posts have low confidence by design
- False positives on humans who write in marketing-speak

## Contributing

1. Fork and create a feature branch
2. Keep rules isolated in `src/rules/` with a clear comment explaining why each exists
3. Run `npm run lint && npm run typecheck && npm run build`
4. Open a PR with a short description and, if you changed rules, note which example posts you checked

Please do not add analytics, remote code, or mandatory cloud calls.

## License

[MIT](./LICENSE) — Author / org placeholders; replace before publishing.
