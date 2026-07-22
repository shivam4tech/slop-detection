# Contributing — LinkedIn AI Slop Detector

## Repository Structure

```
├── docs/
│   ├── 01_PROJECT_VISION.md       # Mission, philosophy, long-term vision
│   ├── 02_ARCHITECTURE.md          # Architecture, lifecycle, data flow
│   ├── 03_ENGINEERING_GUIDELINES.md # Coding standards, performance, compatibility
│   ├── 04_PRODUCT_ROADMAP.md       # Version timeline, milestones, future plans
│   ├── 05_AI_AGENT_CONTEXT.md      # Context for AI coding agents (read first)
│   ├── 06_CONTRIBUTING.md          # This file
│   └── 07_RULE_DESIGN_GUIDE.md     # Rule design standards
├── src/
│   ├── adapters/
│   │   └── linkedin/            # LinkedIn DOM selectors and extraction
│   ├── background/             # Service worker message hub
│   ├── content/                # Content script: observer, scanner, UI
│   ├── core/
│   │   ├── browser/            # Browser API compatibility shim
│   │   ├── detector.ts         # Detection pipeline
│   │   ├── scorer.ts           # Score aggregation and banding
│   │   └── storage.ts          # Settings persistence
│   ├── rules/                  # Detection rule definitions (~160)
│   ├── popup/                  # Extension popup
│   ├── options/                # Settings page
│   ├── types/                  # Shared TypeScript interfaces
│   ├── utils/                  # Pure utility functions
│   └── styles/                 # Injected CSS
├── manifests/
│   ├── shared.ts               # Shared manifest config
│   ├── chrome.ts               # Chrome-specific manifest
│   └── firefox.ts              # Firefox-specific manifest
├── tests/
│   ├── fixtures/               # Static HTML fixtures for DOM tests
│   └── examples/               # Sample posts (human/ai/borderline)
├── scripts/                    # Smoke tests and diagnostics
├── manifest.config.ts          # Manifest entry (re-exports chrome)
├── vite.config.ts              # Build configuration (CRXJS)
├── package.json                # Dependencies and scripts
└── tsconfig.json               # TypeScript configuration (strict)
```

## Branch Strategy

- `main` — stable, released code. Must pass `npm run build`.
- `develop` — integration branch for feature work. Must pass lint + typecheck.
- Feature branches: `feat/<short-description>` (e.g., `feat/reddit-adapter`)
- Bug fix branches: `fix/<short-description>` (e.g., `fix/linkedin-selector-regression`)
- Rule branches: `rules/<category>-<description>` (e.g., `rules/extra-phrases-wave2`)
- No direct commits to `main`. All changes come through pull requests.

## Commit Style

Use conventional commits:

```
<type>: <short description>

[optional body]
```

Types:
- `feat:` — New feature (rule additions, platform adapters, UI improvements)
- `fix:` — Bug fix
- `rules:` — Detection rule changes only (new rules, weight adjustments)
- `perf:` — Performance improvements
- `docs:` — Documentation only
- `chore:` — Build, CI, tooling, dependency updates
- `refactor:` — Code restructuring without behavior change
- `test:` — Test fixtures or smoke test changes

Examples:
```
feat: add Reddit platform adapter
rules: add 12 new phrase patterns for marketing-speak
fix: handle missing data-urn in post id extraction
docs: update architecture diagram for platform adapter flow
```

Commit messages should be in the imperative mood ("add" not "added" or "adds").

## Setting Up Development

```bash
git clone <repository-url>
cd linkedin-ai-slop-detector
npm install
npm run dev          # Vite HMR — extension reloads as you edit
```

After `npm run dev`, load the `dist/` folder in Chrome via chrome://extensions (Developer mode). Open LinkedIn to see the extension in action.

### Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Vite dev server with HMR |
| `npm run build` | Typecheck + production build |
| `npm run lint` | ESLint check (flat config) |
| `npm run format` | Prettier formatting |
| `npm run typecheck` | `tsc --noEmit` (strict mode) |
| `npm run package` | Build + zip for distribution |
| `npm run smoke:dom` | DOM smoke test against fixture |
| `npm run smoke:chrome` | E2E Chrome smoke test (requires Chrome) |

## Testing

### Smoke Tests (Required Before PR)

Run `npm run build && npm run smoke:dom` at minimum.

The DOM smoke test validates:
- LinkedIn post selectors find expected elements
- Text extraction returns content
- Detection produces scores
- Badges and panels render correctly

The Chrome smoke test validates:
- Extension loads in a real browser
- Content script injects badges
- No `chrome-extension://invalid/` console errors
- Dynamic post additions trigger correct rescans

### Rule Validation

When adding or modifying rules:
1. Check detection against all `tests/examples/ai/` posts — patterns should match
2. Check detection against all `tests/examples/human/` posts — patterns should NOT match
3. Check `tests/examples/borderline/` — patterns may match but should not cause extreme scores alone
4. Document match results in your PR description

To validate manually, paste sample posts into a LinkedIn draft or evaluate via a scratch script.

## Bug Reports

Include:
- Extension version (from popup footer)
- Browser and version
- LinkedIn page URL where the bug occurs
- Expected behavior vs actual behavior
- Screenshot if visual
- Console errors (filter by `[SlopDetector]` prefix)
- Whether the bug reproduces on the DOM smoke test

For false positives: include the post text (anonymized) and the detected rules.

For false negatives: include the post text and which patterns you expected to match.

## Feature Requests

Feature requests are welcome. Before submitting:
1. Check the roadmap (`04_PRODUCT_ROADMAP.md`) — your feature may already be planned
2. Check existing issues
3. Explain the problem, not just the solution

Feature requests should describe:
- What problem it solves
- How it aligns with the project philosophy (privacy-first, local-only, explainable)
- Whether it requires any cloud dependency (if yes, it will likely be rejected)
- Which version milestone it fits best

## Documentation Expectations

- Code changes that add or modify selectors must include a comment noting the LinkedIn DOM version tested
- New rules must include a `futureNotes` field if the pattern has known limitations or future potential
- JSDoc is required on all exported functions
- README changes are required for any user-facing feature addition
- Architecture changes must update `02_ARCHITECTURE.md`

## Coding Expectations

- Follow the guidelines in `03_ENGINEERING_GUIDELINES.md`
- Rules are data, not code — `DetectionRule` objects only
- No runtime dependencies (see dependency policy in guidelines)
- No telemetry, analytics, or remote calls
- TypeScript strict mode — no `any` types, no `@ts-ignore`
- Pure functions preferred everywhere
- Keep files small: <300 lines (rules files may be larger as they are data)

## How to Propose New Rule Packs

Rule packs are collections of related detection rules. To propose one:

1. **Document the detection category.** What patterns does it detect? Why are they associated with AI/low-quality content? What is the behavioral evidence?

2. **Provide examples.** At least 5 positive examples (posts that should match) and 3 negative examples (posts that should not match).

3. **Create rules.** Each rule must have:
   - A unique `id` following the naming convention
   - A clear `name` and `description`
   - A `weight` reflecting the pattern's signal strength (1–10)
   - A `regex` pattern tested against your examples
   - A `category` from the existing set (or propose a new category)

4. **Submit as a PR.** Include the rule file in `src/rules/` and register it in `src/rules/index.ts`. Add example posts to `tests/examples/` if they represent a new pattern category.

5. **Community rule packs** (planned for V1.5+) will have their own submission process involving review, testing, and optional signing.

## PR Review Process

1. Automated checks: `npm run lint && npm run typecheck && npm run build` must pass
2. Manual review: at least one maintainer reviews the PR
3. Smoke tests: the reviewer runs `npm run smoke:dom` on the PR branch
4. Rule changes: the reviewer checks rule patterns for correctness, false-positive risk, and regex safety
5. Merge: squashed into `develop`, then merged to `main` at release time

## Code of Conduct

- Be respectful and constructive
- Assume good faith
- Keep discussions focused on the code and product
- This is an open-source project run by volunteers — be patient with response times

## License

By contributing, you agree that your contributions will be licensed under the MIT License (see [LICENSE](./LICENSE)).
