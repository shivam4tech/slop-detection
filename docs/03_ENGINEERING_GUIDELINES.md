# Engineering Guidelines — LinkedIn AI Slop Detector

## Performance Rules

- Detection must complete in <50ms per post on average hardware
- The MutationObserver must use `childList: true` only — never `attributes` or `characterData`
- Debounce window must be >=300ms for feed mutation callbacks
- Rule regex must be pre-compiled at module load time, never compiled during detection
- Avoid `IntersectionObserver` in V1 (deferred to V2 with explicit opt-in)
- Avoid `chrome.runtime.getURL` calls at scroll time (see `installGetUrlProbe` in debug.ts)
- Use `performance.now()` timing in debug mode only
- No `setInterval` — use chained `setTimeout` for retry scans
- No `requestAnimationFrame` in content scripts (it conflicts with LinkedIn's own rAF)

## Browser Compatibility

- Target: Chrome 120+, Firefox 120+, Edge 120+, Brave, Opera, Chromium
- Use `chrome` API directly for MV3; `src/core/browser/` provides a compatibility shim
- Firefox MV3 provides both `browser` and `chrome` — prefer `chrome` through the shim
- Test on Firefox using `browser_specific_settings.gecko` in manifest
- Do not use APIs that are MV3-only without a fallback path
- `chrome.storage.sync` is preferred; fall back to `chrome.storage.local`
- Avoid `chrome.scripting` API — inject via `content_scripts` in manifest
- Do not use optional permissions or permission requests in V1

## Naming Conventions

```
Files:          kebab-case.ts      (e.g., create-rule.ts, feed-observer.ts)
Directories:    kebab-case         (e.g., src/content/, src/core/)
Classes:        PascalCase         (avoid classes; use interfaces + functions)
Interfaces:     PascalCase         (e.g., DetectionRule, ExtensionSettings)
Types:          PascalCase         (e.g., ScoreBand, RuleCategory)
Functions:      camelCase          (e.g., extractPostText, computeScore)
Variables:      camelCase          (e.g., allRules, draftOverrides)
Constants:      UPPER_SNAKE_CASE   (e.g., SCANNED_ATTR, MIN_SCAN_LENGTH)
Rule IDs:       kebab-case         (e.g., "phrase-heres-the-thing")
CSS classes:    kebab-case         (e.g., slop-badge, slop-panel__header)
```

## TypeScript Guidelines

- `strict: true` in tsconfig — all strict checks enabled
- `noImplicitAny: true` — every parameter must be typed
- `noUnusedLocals: true` — dead code is a build error
- `noUnusedParameters: true` — prefix unused params with `_`
- `noFallthroughCasesInSwitch: true` — no implicit fallthrough
- Prefer `interface` over `type` for object shapes
- Use `type` for unions, intersections, and primitives
- No `any` — use `unknown` and narrow with type guards
- No classes unless DOM construction requires it (avoid in core logic)
- Pure functions preferred over methods
- All public functions must have JSDoc (parameters, return, purpose)
- Use `const` assertions for literal types (`as const`)
- Use `satisfies` operator for type validation without widening

## Regex Rules

- All rule patterns must use `createRule()` factory (not raw `RegExp` construction)
- Default flags: `gi` (global, case-insensitive)
- Use `flags` parameter only when `gi` is inappropriate
- All patterns must be tested against the example corpus
- Avoid catastrophic backtracking: no nested quantifiers on overlapping patterns
- Keep patterns readable — use non-capturing groups `(?:...)` by default
- Anchor patterns (`^`, `$`) only when the position is semantically meaningful
- Pattern must match at least one real post in the `tests/examples/ai/` corpus
- Pattern should NOT match posts in `tests/examples/human/` corpus
- Each rule needs a comment explaining why this pattern signals AI writing
- Avoid patterns longer than 120 characters

## Code Review Expectations

- Every PR must pass `npm run lint && npm run typecheck && npm run build`
- New rules must include their test corpus match results
- DOM selector changes must note the LinkedIn DOM version tested
- No PR should add a dependency (see dependency policy)
- No PR should add telemetry, analytics, or remote calls
- CSS changes must be tested in both light and dark mode
- Message type additions must update `ExtensionMessage` discriminated union
- Storage changes must increment `settingsVersion` and add a migration path

## Documentation Standards

- Every module must have a file-level JSDoc block explaining its purpose
- Every exported function must have JSDoc: `@param`, `@returns`, purpose
- JSDoc must explain *why*, not just *what*
- Keep JSDoc brief — one sentence for simple functions, up to 3 for complex ones
- Inline comments explain non-obvious decisions only (never restate the code)
- TODO comments must reference a version target: `TODO(v2): ...`
- Future rule notes use the `futureNotes` field on the rule object
- README changes must accompany any user-facing feature change
- Architecture decisions belong in `02_ARCHITECTURE.md`, not in code comments

## Error Handling

- No `try/catch` that swallows errors silently — log via `debugWarn` at minimum
- Storage operations must have fallback to defaults on error
- Content script errors must not propagate to the host page
- DOM queries that may fail (invalid selectors) must be wrapped in try/catch
- Message send failures to disconnected ports are expected — handle silently
- Use `void` for promises where result is intentionally discarded (with comment)
- Service worker message handler must return `true` for async responses
- `chrome.runtime.lastError` is not available in MV3 — use catch instead

## Logging Policy

- Production builds must have `DEBUG = false` in `src/utils/debug.ts`
- Debug logs use the `[SlopDetector]` prefix for easy filtering
- Timing logs must use `debugTime()` for consistent formatting
- Logs must not contain post content (privacy) — only metadata (score, count, IDs)
- Error logs may contain truncated text previews (max 80 chars) for diagnostics
- No `console.log` outside of `debug.ts` functions
- The `installGetUrlProbe` function exists only for diagnosing sourcemap issues

## Dependency Policy

- **Zero runtime dependencies.** The extension must work without any npm packages bundled into the output.
- Build-time dependencies are acceptable (Vite, TypeScript, ESLint, Prettier, CRXJS, test runners)
- No dependency should be added without team consensus — they are almost never needed
- If a runtime dependency is proposed, the author must justify why the browser API cannot suffice
- No analytics libraries, no telemetry SDKs, no error tracking services
- No UI frameworks (React, Vue, Svelte) in V1 content scripts (popup/options may use vanilla TS)

## Testing Philosophy

- Prefer smoke tests over unit tests for DOM-dependent code
- The `happy-dom` based smoke test (`scripts/smoke-dom.ts`) validates selectors, extraction, detection, and badge rendering against a fixture
- The Puppeteer-based smoke test (`scripts/smoke-chrome.ts`) validates end-to-end extension behavior in a real browser
- Rule changes must be validated against the example corpus (`tests/examples/`)
- No mocking framework — use real DOM fixtures for DOM tests
- Pure functions (detector, scorer, confidence, text utils) should be verifiable by inspection and corpus testing
- The test corpus is small and curated — maintain it as the source of truth for rule behavior
- Adding a test fixture is preferred over adding a test assertion
