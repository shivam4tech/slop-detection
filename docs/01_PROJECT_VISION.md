# Project Vision — LinkedIn AI Slop Detector

## Mission

To give people a lightweight, privacy-respecting tool that helps them decide whether online content is worth their attention. We detect patterns commonly associated with low-value AI-generated text ("AI slop") using entirely local heuristics — no cloud APIs, no LLM inference, no telemetry.

This project exists because social media feeds (especially LinkedIn) have become saturated with formulaic, chatbot-generated "thought leadership" that wastes readers' time and degrades trust in the platform. Current solutions either require sending content to a cloud API or rely on opaque ML models. We reject both approaches.

## Why It Exists

- LinkedIn feeds contain an increasing volume of AI-generated posts that follow predictable templates
- Existing detection approaches compromise privacy or require paid subscriptions
- Users deserve a transparent, explainable tool that works entirely in their browser
- The problem spans multiple platforms; LinkedIn is just the first target

## Core Philosophy

### Privacy First

Everything runs locally. The extension never sends content to any server. No analytics, no telemetry, no tracking. Detection happens entirely in the browser using static pattern matching.

### Explainability

Every score is decomposable into the specific rules that produced it. Users can see exactly which phrases triggered a detection, why each pattern was chosen, and how much weight it carried. There are no black boxes.

### Speed

Detection runs instantly on page load and during feed scrolling. The observer is debounced. Rules are evaluated with fast regex operations. No round trips, no async inference.

### Lightweight

The extension affects browser performance as little as possible. One MutationObserver with a 400ms debounce. No continuous DOM watching. No heavyweight dependencies. Zero runtime dependencies beyond the browser's own APIs.

### Humility

This project does **not** claim to detect AI-generated content with certainty. It surfaces patterns that **correlate** with AI authorship. False positives happen (humans who write in marketing-speak, AI content that breaks templates). The UI makes this clear in every explanation string.

## Design Goals

| Goal | Priority | Rationale |
|------|----------|-----------|
| Local-only detection | P0 | Core differentiator; non-negotiable |
| Explainable scores | P0 | Users must understand why a post scored as it did |
| Sub-100ms detection | P0 | Detection must feel instant during feed scroll |
| Privacy (no telemetry) | P0 | Trust requires verifiable privacy |
| LinkedIn compatibility | P0 | V1 target platform |
| Cross-browser support | P1 | Chrome, Firefox, Edge, Brave, Opera |
| Modular rule system | P1 | Rules are data, not code; enables community packs |
| ~160 built-in rules | P1 | Broad coverage of known AI writing patterns |
| User-configurable rules | P2 | Individual rules can be toggled in options |
| Multi-platform support | P2 | Reddit, X/Twitter, Medium, others |
| Platform-agnostic engine | P3 | Core detector should not know about platforms |
| Community rule packs | P3 | User-contributed detection categories |

## Success Metrics

### V1 Success Criteria
- Extension installs and runs on LinkedIn without errors
- Posts with known AI patterns score >50 consistently
- Human-written posts score <20 consistently (low false positive rate)
- No performance degradation on LinkedIn feed (scroll, load, infinite scroll)
- No `chrome-extension://invalid/` console errors
- All detection runs <50ms per post on average hardware

### Long-Term Quality Metrics
- False positive rate below 10% on a curated test set
- Community submit rate for new rules
- Platform adapter coverage (6+ platforms)
- User opt-in rate for analytics (if ever added)

## What This Project Is Not

- Not a cloud service
- Not a subscription product
- Not a "this was written by AI" verification tool
- Not an LLM-output classifier
- Not a content moderation system
- Not a replacement for critical thinking

## Future Aspirations

Long term, this project should evolve from a LinkedIn-specific AI detector into a **universal content quality engine** — a transparent, composable system that scores content across multiple dimensions:

- AI-likelihood
- Clickbait score
- Marketing density
- Information density
- Originality
- Readability
- Engagement bait detection
- Corporate buzzword density

These are aspirational. V1 does exactly one thing: surface AI writing patterns on LinkedIn.
