# Rule Design Guide — LinkedIn AI Slop Detector

> Read this before adding, modifying, or deleting any detection rule.
> This document is the constitution of the detection engine.

---

## 1. Philosophy

Rules measure **observable writing behaviour**. They never attempt to "guess" with magic or mimic intuition.

Every rule must answer:

> **"What evidence did I find?"**

Never:

> "I think AI wrote this."

Instead:

> "I observed these measurable patterns in the text."

A rule detects a **correlation**, not a **cause**. A post scoring high means it contains patterns that are statistically overrepresented in AI-generated content. It does not mean the post was written by AI. The UI must always communicate this distinction.

Rules are **heuristic evidence collectors**, not judges. The scoring engine aggregates evidence. The user decides.

---

## 2. Characteristics of a Good Rule

| Characteristic | Why It Matters |
|----------------|----------------|
| **Specific** | Targets a narrow, well-defined pattern. Avoids vague or broad matches. |
| **Measurable** | Produces a deterministic match count. Two scans of the same text give the same result. |
| **Explainable** | A human can read the rule description and immediately understand what it detects. |
| **Platform-independent** | Works on any text, not just LinkedIn. The rule should not reference platform UI elements. |
| **Lightweight** | A single regex pass over the text. No DOM queries, no async work, no external data. |
| **Deterministic** | Same input always produces same output. No randomness, no external state. |
| **Low false-positive rate** | Does not trigger on natural human writing in the same domain. |
| **Low computational cost** | O(n) time, O(1) memory relative to text length. No backtracking explosions. |
| **Evidenced** | Has a documented rationale and, ideally, a citation or study showing the pattern is overrepresented in AI text. |
| **Complementary** | Adds signal that other rules do not already capture. Avoids overlap. |

---

## 3. Characteristics of a Bad Rule

| Characteristic | Why It Fails |
|----------------|--------------|
| **Vague** | Matches too broadly (e.g., a single common word like "the"). Produces noise, not signal. |
| **Subjective** | Requires interpretation (e.g., "sounds like it was written by AI"). Not deterministic. |
| **Duplicates another rule** | Adds no new signal. Inflates scores through double-counting. |
| **Expensive DOM operations** | Queries the DOM during detection. Detection must be text-in, result-out. |
| **Requires network** | Fetches external data. Breaks offline operation and privacy guarantees. |
| **Impossible to explain** | The user cannot understand why it matched. Violates the explainability principle. |
| **Language-specific without intent** | Hardcodes English assumptions without noting it. Should specify `futureNotes` for i18n. |
| **Single-phrase certainty** | Claims AI authorship from one phrase alone. No single phrase is definitive. |
| **Catastrophic backtracking** | Regex with nested quantifiers on overlapping patterns. Can freeze the tab. |
| **Modifies global state** | Changes a module-level variable during detection. Makes results unpredictable. |

---

## 4. Rule Categories

Rules are organized into categories that reflect the type of writing behaviour they measure.

### Writing Structure
Patterns in how the text is organized:
- Repetitive openings (same sentence starter across multiple paragraphs)
- Rigid sentence length distribution (all sentences nearly identical length)
- Formulaic paragraph rhythm (intro-body-conclusion with fixed proportions)
- Repeated transition phrases (same connectors used mechanically)

### Formatting
Visual and typographic patterns:
- Emoji density and repetition (e.g., `✨`, `🚀`, `✅` repeated in list format)
- Bullet style patterns (same bullet character used uniformly across a list)
- Excessive spacing or structural whitespace
- Markdown-like formatting in a plain-text context
- Em dash overuse (LLMs favour em dashes over other punctuation)
- ALL CAPS line hooks
- Stacked rhetorical questions

### Language
Word-choice and phrase-level patterns:
- Corporate buzzwords (leverage, synergy, paradigm shift, holistic)
- Motivational clichés (dream big, you got this, believe in yourself)
- Overused AI transition words (furthermore, moreover, nevertheless, delve)
- Academic hedge phrases (it is worth noting, it goes without saying)
- False dichotomies (whether you're X or Y)
- Correlative constructions (not only... but also)

### Engagement
Patterns designed to provoke interaction:
- Comment bait (thoughts?, agree?, comment below)
- Call-to-action imperatives (save this post, follow for more, tag someone)
- Reaction farming (like if you agree, repost if...)
- Algorithm manipulation (save for later, bookmark this)

### Marketing
Promotional and branding patterns:
- Fake storytelling ("I remember the day when...", "3 years ago I...")
- Fake vulnerability ("I almost didn't post this...", "This is hard to share...")
- Fake success narratives ("I went from X to Y in Z days...")
- False scarcity (nobody talks about this, unpopular opinion)
- Overhyped results (the result? game-changer, life-changing)

### Information Density
Measurement of substantive content:
- Fact-to-fluff ratio (statements of fact vs. filler clauses)
- Citation presence (named sources, linked evidence)
- Concrete examples (specific names, dates, numbers vs. generalities)
- Statistical claims (actual numbers vs. "many", "most", "countless")

### Originality
Detection of recycled frameworks:
- Repeated template detection (same post structure seen across multiple posts)
- Copied hook detection (identical opening lines across different authors)
- Carousel thread formatting (rigid slide-by-slide structure)

### Platform-Specific
Patterns unique to a platform's culture or UI:

| Platform | Example Patterns |
|----------|-----------------|
| LinkedIn | "Excited to announce", "I'm hiring!", "Thought leadership" |
| Twitter/X | "🧵", "1/", engagement bait threads |
| Reddit | "EDIT:", "AITA", formulaic AITA judgement language |
| Medium | "Member-only story", paywall teaser patterns |
| Hacker News | "Show HN:", "Tell HN:", "Ask HN:" templates |
| Future | Defined per-platform adapter |

---

## 5. Rule Structure

Every rule should be defined with these fields:

```
id:            unique-kebab-case-identifier
name:          Human-readable short name
description:   Why this rule exists and what it detects
category:      One of the categories above
weight:        Signal strength (1–10)
regex:         Compiled RegExp pattern
complexity:    O(n) estimate (constant, linear, etc.)
enabled:       On by default (true/false)
examples:      2–3 matching text snippets
falsePositiveRisks:  When this rule might falsely trigger
falseNegativeRisks:  When this rule might miss AI text
futureNotes:   Planned improvements for future versions
```

In the current codebase, rules are created via `createRule()` in `src/rules/createRule.ts`. The `DetectionRule` interface in `src/types/rules.ts` defines the canonical shape.

```typescript
// Ideal rule definition — documented, evidenced, concise
createRule({
  id: 'phrase-delve',
  name: 'Delve',
  description: '"Delve" is statistically overrepresented in LLM output compared to human LinkedIn writing.',
  weight: 8,
  pattern: '\\bdelve[sd]?\\b',
  category: 'phrase',
  futureNotes: 'One of the strongest single-token LLM tells in English professional writing.',
})
```

Rules that need more context than a single file-level regex may span multiple patterns in a helper function, but must still produce a `DetectionRule[]` array.

---

## 6. Rule Weighting Philosophy

Weights represent **confidence in the signal**, not importance or severity.

| Weight | Meaning |
|--------|---------|
| 1–3 | Mild signal. Useful in clusters. Alone, barely moves the score. |
| 4–6 | Moderate signal. Noticeable effect. Statistically overrepresented. |
| 7–8 | Strong signal. Rare in human writing. Significant score impact. |
| 9–10 | Very strong signal. Almost never appears in authentic human writing. Use sparingly. |

### Principles

- **Multiple weak signals should outweigh one strong signal.** A post with 10 mild buzzword matches is more suspicious than a post with one very strong tell. The scoring formula's additive nature ensures this.

- **Avoid extreme weights.** Weights above 8 should be rare. They skew the sigmoid curve and reduce the contribution of all other rules.

- **Do not adjust weights to fix false positives.** If a rule triggers on human writing, refine the pattern first. Weight reduction is a last resort.

- **Weights are relative, not absolute.** The system normalizes via `raw / (raw + 40)`. Doubling all weights does not double the score. The sigmoid provides diminishing returns.

- **Repeat hits get diminishing returns.** The scorer adds `(matchCount - 1) * 0.35` bonus per rule. A phrase repeated 10 times does not count 10x.

- **Document weight justification.** Every non-default weight (1 or 10) needs a comment explaining why.

---

## 7. Rule Naming Convention

### Files

Rule files are grouped by category in `src/rules/`:

```
src/rules/
  phrases.ts        # AI stock phrases, transitions, openers
  buzzwords.ts      # Corporate and marketing buzzwords
  hooks.ts          # Engagement hooks, CTAs, clickbait
  emoji.ts          # Emoji density, repetition, formatting
  formatting.ts     # Structural formatting patterns
  tone.ts           # Motivational and inspirational tone
  templates.ts      # Sentence templates and rhetorical skeletons
  extra.ts          # Additional high-signal patterns
```

### Rule IDs

Format: `<category>-<descriptive-name>`

```
phrase-heres-the-thing
buzz-paradigm-shift
hook-save-this-post
emoji-sparkles-repeat
fmt-em-dash-repeat
tone-believe-in-yourself
tmpl-read-that-again
extra-tapestry
```

### Never use:
- Vague names like `rule1`, `test`, `misc`
- Categories that do not exist in the type definition
- IDs that collide with existing rules (check `rules/index.ts`)

---

## 8. Regex Guidelines

### Safety

- **Avoid catastrophic backtracking.** Never nest quantifiers on overlapping patterns. Bad: `(a+)+b`. Good: `a+b`.
- **Use atomic groups** `(?>...)` when backtracking is unnecessary but the pattern engine supports it.
- **Limit max character spans** in cross-pattern matches. Use `{0,80}` not `*` for wide searches.
- **Always test against long text inputs** (10,000+ chars) to ensure O(n) behaviour.

### Performance

- **Compile at module load time.** Regex is compiled once when the module is imported, not during detection.
- **Default flags: `gi`** (global, case-insensitive). Only override when the pattern requires specific behaviour.
- **Use non-capturing groups `(?:...)`** by default. Only use capturing groups `(...)` when you need the matched substring.
- **Avoid `.*` across large spans.** Prefer `[\\s\\S]{0,N}` with a capped N.
- **Anchor when possible.** Patterns near the start of text can use `^` to fail fast.

### Readability

- **Use named capture rarely.** Simple patterns do not need named groups.
- **Break long patterns into variables** or use comments explaining sections.
- **Prefer literal characters over escape sequences** when equivalent.
- **Use character classes over alternation** for single characters: `[aeiou]` not `(?:a|e|i|o|u)`.

### Testing

- Every regex must be tested against all `tests/examples/` fixtures
- Patterns must match at least one AI example
- Patterns should not match human examples
- Test edge cases: empty input, very long input, input with only special characters

---

## 9. Performance Guidelines

### Budget

| Operation | Budget |
|-----------|--------|
| Single rule evaluation | <0.5ms per post |
| Full detection (all rules) | <50ms per post |
| Memory per rule | <1KB (pattern source + compiled regex) |

### Rules

- **O(n) per rule.** The regex engine processes the text once per rule. No nested scans.
- **No repeated text scans.** Do not call `text.match()` in a loop. Use `exec()` in a single pass.
- **No allocations in hot paths.** Avoid constructing new strings or arrays during match collection when possible.
- **No DOM in rules.** Rules operate on extracted text only. DOM queries belong in `src/adapters/<platform>/dom.ts`.
- **No `eval` or dynamic code.** Rules are data, not code. Never construct functions from strings.

### Detection Pipeline

- All rules are evaluated in a single `for` loop — no async, no batching needed at this scale
- Normalized text is computed once, shared across all rules
- Match collection stops at the phrase limit (8), not after scanning all text
- Dead-simple rules (single word match) are checked first in the file to allow fast-path mental parsing

---

## 10. Explainability

Every matched rule must produce an explanation that answers:

> "Why did this rule fire?"

The explanation is constructed from the rule's `name` and `description` fields, combined with the specific phrases that matched.

### In the UI

```
Matched rule: Delve
Description: "Delve" is statistically overrepresented in LLM output
             compared to human LinkedIn writing.
Phrases:     ["delve", "delved"]
Weight:      8
```

### Explanation string

```typescript
"Strong AI indicators (score 76). 12 patterns matched. This is a heuristic check —
not a definitive proof of AI authorship."
```

### Principles

- **Do not say "AI wrote this".** Say "patterns associated with AI writing were detected."
- **Show the evidence.** The top phrases and matched rules panels exist so users can verify the result.
- **Explain confidence.** If the text is short and confidence is low, say so. The UI already shows both numbers.
- **No black-box scores.** Every point of the score is traceable through the matched rules and their weights.

---

## 11. False Positives

False positives are inevitable. The project acknowledges them explicitly in every explanation string.

### Strategies to Minimize False Positives

1. **Prefer specific patterns over broad ones.** A pattern matching "circle back" is better than one matching every two-word corporate phrase.

2. **Require multiple signals.** No single rule should push a post from 0 to 80. High scores require multiple rules firing.

3. **Weight by evidence strength.** A pattern with a known statistical basis (e.g., "delve") gets higher weight than a subjective pattern (e.g., "sounds motivational").

4. **Test against human-written marketing copy.** LinkedIn's culture includes many humans who write in a style that overlaps with AI. Test rules explicitly against this population.

5. **Document false-positive scenarios in the rule definition.** Every rule's `description` should note when it might fire on human text.

### When Humans Write Like AI

- Marketing professionals use corporate buzzwords intentionally
- Ghostwriters produce polished content for executives
- Some humans genuinely write in a structured, template-heavy style
- Non-native speakers may use formulaic transitions more frequently

The scoring system handles this via **confidence**: a high score on short, formulaic text will have lower confidence than the same score on long, diverse text.

### Handling in Code

- The explanation string reminds users: "This is a heuristic check — not a definitive proof of AI authorship."
- Users can disable individual rules that consistently false-positive for their feed
- The score bands use imprecise language ("Likely AI-generated", "Possibly AI-assisted")
- Future versions may add a "submit false positive" button

---

## 12. Platform Independence

### Separation of Concerns

```
┌──────────────────┐     ┌──────────────────┐
│  Platform        │     │  Detection       │
│  Adapter         │────►│  Engine          │
│                  │     │                  │
│  Extracts text   │     │  Scores text     │
│  Finds posts     │     │  No platform     │
│  Platform-aware  │     │  knowledge       │
└──────────────────┘     └──────────────────┘
```

Rules should operate on **text only**. They should not:

- Reference platform UI elements (buttons, containers, page structure)
- Assume a specific DOM structure or CSS class name
- Use platform-specific APIs
- Know about LinkedIn, Twitter, or any other platform

### When Platform-Specific Rules Are Necessary

Some patterns are inherently platform-specific:
- LinkedIn: "Excited to announce I'm starting a new position"
- Twitter: "🧵 1/" thread formatting
- Reddit: "AITA for..." judgement request format

These are acceptable but must be:
1. Flagged with `futureNotes: "Platform-specific: LinkedIn"` or similar
2. Grouped separately so platform adapters can filter them
3. Kept to a minimum — prefer text-only patterns

### Current State

In V1, all rules are applied to all LinkedIn posts without filtering. Platform-specific rules are mixed in with general ones. Starting in V1.5, the `DetectionRule` type should gain a `platforms?: Platform[]` field to support filtering.

---

## 13. Testing New Rules

### Required Test Passes

Before submitting a new rule, test against these categories:

| Category | Source | Expected |
|----------|--------|----------|
| AI examples (3+) | `tests/examples/ai/` | Should match |
| Human examples (3+) | `tests/examples/human/` | Should NOT match |
| Borderline (3+) | `tests/examples/borderline/` | May match but should not dominate |
| Long post (1000+ chars) | Create from an AI-generated article | Should match with moderate frequency |
| Short post (40–80 chars) | "Great post, thanks for sharing!" | Should match rarely or not at all |
| Empty/near-empty | "" or "a b c" | Must not crash or infinite loop |
| Pure marketing copy | A real human-written marketing post | Should be checked for false-positive risk |

### Validation Process

1. Run the rule against all existing fixtures
2. Document match results in the PR description
3. Run `npm run build && npm run smoke:dom`
4. If the rule is a new category, update `src/rules/index.ts`
5. Add any new test fixtures that represent a gap in coverage

### Automated Checks (Future)

The project should eventually add:
- A rule test harness that validates every rule against a standard corpus
- Regression detection for weight changes
- Cross-rule overlap detection
- Performance benchmarking for each rule

---

## 14. Future Evolution

The rule system is designed to evolve without rewriting the engine.

### Heuristics

Rules may add heuristic scoring beyond simple regex:
- Sentence-length variance computation
- Readability index calculation (Flesch-Kincaid, etc.)
- Part-of-speech distribution analysis
- N-gram frequency comparison against corpora

These should remain **pure functions** that accept text and return evidence — no ML, no cloud.

### Semantic Features

As browser APIs evolve (Chrome built-in AI, WebNN, ONNX runtime), the scoring pipeline may include an optional ML pass:

```
text → regex rules → heuristic rules → [optional ML] → aggregate score
```

The ML pass must:
- Be strictly optional (user-enabled)
- Never send data off-device
- Produce results that are mappable to the existing score bands
- Preserve explainability (output importance weights for features)

### Language Packs

Rules are language-specific. Future versions should support:
- `languages?: string[]` field on `DetectionRule`
- Locale-specific rule files (`rules/fr/`, `rules/de/`, `rules/es/`)
- Language detection via browser API to load relevant rules

### User and Community Rule Packs

The `DetectionRule` interface is designed to serialize to JSON. This enables:
- User-created rules via the options UI (planned for V1.5)
- Import/export of rule packs as JSON files
- A community registry of reviewed, signed rule packs
- In-extension rule pack browser (planned for V3)

### ML-Assisted Calibration

Future ML may help calibrate weights by analyzing large corpora, but:
- The calibration must be transparent (show distribution statistics)
- The calibrated weights must be explainable
- Users must be able to override and revert

### Benchmark Datasets

A community-maintained benchmark dataset should emerge for:
- Regression testing across rule versions
- Cross-platform performance comparison
- False-positive rate tracking
- Weight optimization targets

The project should publish:
- A standard test corpus (anonymized, consented)
- A scoring benchmark script
- Per-rule precision/recall reports

---

## 15. Things Never To Do

These apply to all rules, all versions, all contributors.

| Never | Why |
|-------|-----|
| **Hide why a score exists.** | Every score point must be traceable to specific matched rules. |
| **Use cloud inference.** | Breaks the core privacy guarantee. Non-negotiable. |
| **Add telemetry to rule matching.** | No tracking what users see, what matches, or what they click. |
| **Silently change weights.** | Weight changes alter scores. They must be documented in commit messages and migration notes. |
| **Create duplicate rules.** | Two rules that match the same pattern double-count evidence. Check `rules/index.ts` for existing patterns. |
| **Create "magic" scores.** | No hardcoded score adjustments. No fudge factors. No "if score > 80, add 10." |
| **Optimize prematurely.** | Do not optimize a rule until you have benchmark data showing it is a bottleneck. |
| **Remove a rule without migration.** | Users may have toggled it. Removal must be communicated. |
| **Hardcode platform assumptions in core logic.** | Platform concerns belong in adapters, not in `core/detector.ts` or `rules/`. |
| **Use `eval()` or `new Function()` for rules.** | Rules are data. Dynamic code execution is a security risk and prevents serialization. |
| **Ignore false-positive reports.** | The community is the best source of rule quality data. Every report is an opportunity to improve. |
| **Add a rule without a clear rationale.** | Every rule needs a documented "why" in its `description` field. "Because I saw it in an AI post" is not sufficient. |
