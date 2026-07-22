# Product Roadmap — LinkedIn AI Slop Detector

## Version 1.0 (Current — MVP)

**Status:** Shipped
**Theme:** LinkedIn AI slop detection, local-only, explainable scores

### What Ships
- Chrome extension (Manifest V3) for LinkedIn
- ~160 built-in detection rules across 8 categories
- Regex-based detection engine with weighted scoring
- Score bands: Likely Human / Possibly AI-assisted / Likely AI-generated / Strong AI indicators
- Confidence metric separate from score
- LinkedIn-native badge UI with color coding
- Floating detail panel with matched rules, phrases, and explanation
- Popup with enable/disable toggle, rescan, settings link
- Options page with per-rule toggles, threshold, theme, reset
- Debounced feed observer (no scroll jank)
- Retry scanning for SPA-hydrated posts
- Light/dark theme support
- Test fixtures: 3 human, 3 AI, 3 borderline sample posts
- DOM smoke test (happy-dom) and E2E Chrome smoke test (Puppeteer)
- Zero runtime dependencies

### Known Limitations
- English-only rules
- LinkedIn-only (single platform adapter hardcoded)
- No user-defined rules
- No ML scoring
- No result caching
- Humans who write in marketing style may false positive
- Short posts have low confidence by design

---

## Version 1.1

**Target:** Q3 2026
**Theme:** Quality of life, bug fixes, improved accuracy

### Planned
- Result caching by content hash to avoid re-scanning identical posts
- IntersectionObserver for off-screen post lazy scanning (reduce initial scan cost)
- Firefox support (verified via manual testing)
- Additional rules based on community feedback
- False-positive reporting mechanism (in-UI)
- Rule search/filter in options page
- Keyboard accessibility for badge and panel (focus management)
- Reduced false-positive rate on marketing/human posts
- Improved short-post confidence scoring

### Non-Goals
- No new platforms
- No user-defined rules
- No ML

---

## Version 1.5

**Target:** Q1 2027
**Theme:** Platform expansion groundwork, community rules

### Planned
- Platform adapter interface (`PlatformAdapter`) — core detector becomes platform-agnostic
- Reddit platform adapter (read-only post text extraction)
- X/Twitter platform adapter (tweet thread text extraction)
- Custom rule editor in options page (add/edit/delete regex rules)
- Import/export for rule packs (JSON format)
- Community rule pack marketplace listing (phase 1: manual curation)
- Internationalization framework (i18n-ready UI)
- First non-English rule pack (Spanish or German, community contributed)
- Performance: batch scanning with `requestIdleCallback`

### Architecture Changes
- Extract `PlatformAdapter` interface from current LinkedIn-specific content script
- Create `src/platforms/` directory with per-platform adapters
- Content script becomes a generic host that loads the appropriate adapter
- Detection engine (`core/`) must not import anything platform-specific (enforce via lint)

### Non-Goals
- No ML of any kind
- No cloud APIs or sync
- No analytics

---

## Version 2.0

**Target:** Q3 2027
**Theme:** Content intelligence platform

### Planned
- Optional on-device ML scoring (TensorFlow Lite or ONNX via Chrome built-in AI)
- "Research mode" — export detection results for analysis
- Per-platform settings profiles
- Full cross-browser support (Chrome, Firefox, Edge, Brave, Opera)
- Platform adapters for: Medium, Hacker News, Facebook, Threads
- Detection categories beyond AI-slop:
  - Clickbait score
  - Marketing density score
  - Information density score
- Notification system for per-post threshold alerts
- Dashboard page showing aggregate statistics across platforms
- Rule recommendation engine (suggested rule adjustments based on user feedback)
- Settings sync across devices via browser account

### Architecture Changes
- Add `ml/` module directory for optional model-based scoring
- Scoring pipeline becomes composable: multiple scorer modules run in sequence
- Results become structured with per-category breakdowns
- Storage schema migration to V2 with extended settings

### Non-Goals
- No mandatory cloud dependencies
- No user tracking
- No paid tiers

---

## Version 3.0

**Target:** 2028
**Theme:** Universal content quality engine — community-driven

### Planned
- Platform adapters for: Bluesky, Mastodon, YouTube comments, Dev.to, Substack
- Community rule marketplace with install/update/rate workflow
- User-created detection categories (not just rules — new scoring dimensions)
- Readability scoring (Flesch-Kincaid, Dale-Chall, etc.)
- Originality scoring (stylistic fingerprinting)
- Writing style similarity (compare post style against known AI vs human baselines)
- Ragebait and engagement-bait detection
- SEO article detection
- Corporate buzzword density scoring
- Analytics mode (opt-in, anonymized, aggregated trends only)
- Plugin/extension API for third-party rule packs
- Shared rule database (opt-in, anonymized rule match data only)
- Mobile browser support (Firefox Android, Safari iOS via Safari Web Extensions)

### Architecture Changes
- Plugin system with sandboxed rule evaluation
- Event system for rule lifecycle hooks
- Cloud sync for rules (optional, user-enabled only)
- Analytics pipeline (opt-in, aggregated, no PII)

### Non-Negotiables (All Versions)
- No content ever leaves the browser without explicit user opt-in
- Privacy mode must work without any cloud features enabled
- All core detection must work offline
- The extension must never require an account
- Rule packs must be auditable by the user before installation
- No telemetry by default

## Milestone Summary

| Version | Target | Focus | Platforms | Rules | ML |
|---------|--------|-------|-----------|-------|----|
| 1.0 | Shipped | LinkedIn MVP | 1 | ~160 regex | No |
| 1.1 | Q3 2026 | Quality & accuracy | 1 | ~200 regex | No |
| 1.5 | Q1 2027 | Platforms & community | 3 | ~250 regex | No |
| 2.0 | Q3 2027 | Intelligence platform | 8 | ~300+ | Optional |
| 3.0 | 2028 | Universal engine | 14+ | Unlimited | Optional |

## Success Criteria Per Version

**1.0:** Zero `chrome-extension://invalid/` errors. All test fixtures score correctly. <50ms detection per post.

**1.1:** False positive rate <10% on curated set. Firefox verified. No regressions on 1.0 test suite.

**1.5:** At least 3 platforms with adapters. Community submits first rule pack. All adapters use same core engine.

**2.0:** 8 platforms supported. Optional ML does not regress regex-only path. No mandatory cloud dependencies.

**3.0:** 14 platforms. Community maintains >50% of active rules. Plugin API documented with examples.
