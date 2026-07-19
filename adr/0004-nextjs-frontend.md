# ADR-0004: Next.js as the Frontend Framework

## Status

Accepted

## Date

2026-07-18

## Context

`AI_MEMORY/DECISIONS.md` Decision #1 already settled the broader question
of web app versus native macOS app, choosing a web app (installable as a
PWA) specifically for cross-device reach — desktop and mobile browser from
one codebase — over a native SwiftUI app that would have leveraged the
developer's existing Swift experience (from an earlier desktop-pet
project) at the cost of losing phone/browser access. That decision named
Next.js as part of the recommended path (PRD Section 12) but didn't examine
it against other web frameworks on its own merits. Given
[ADR-0002](0002-api-first-architecture.md) already establishes that the
frontend is a UI layer calling an external API rather than owning data
access itself, the frontend framework choice is narrower than it might
otherwise be — it doesn't need to double as a backend framework.

## Problem

Given a web app was already chosen over a native app, which specific web
frontend framework should `frontend/` be built with?

## Decision

Next.js (App Router) with Tailwind CSS, installable as a PWA. This matches
the path PRD Section 12 recommended and is the framework `frontend/` is
scaffolded with.

## Alternatives Considered

### Vite + plain React (SPA, no framework opinions)

Lighter than Next.js — no server-component model to learn, no framework
routing conventions, just React and a bundler. This was a real contender
given [ADR-0002](0002-api-first-architecture.md) means the frontend doesn't
need Next.js's server-side data-fetching machinery at all — every real data
access already goes through the `backend/` API, not through Next.js server
components reaching a database. It was set aside rather than ruled out
because Next.js's built-in routing, PWA-friendly conventions (app manifest,
service worker support), and larger ecosystem outweighed the simplicity
gain at this project's scale, and switching later — if the App Router's
data-fetching machinery ever turns out to be pure overhead this project
never uses — is a realistic, low-cost option precisely because
[ADR-0002](0002-api-first-architecture.md) keeps the frontend thin.

### Remix

A close cousin of Next.js with strong conventions around data loading and
mutations (loaders/actions) and good alignment with API-first backends.
Considered seriously, but has a smaller ecosystem and hiring pool than
Next.js, and — per the PRD's note that the developer's existing experience
is JS/React-adjacent from prior game projects — offered no concrete
advantage over Next.js specific to this project's needs that would justify
picking the less widely-documented option.

### SvelteKit

Smaller runtime bundles and, for many, a simpler mental model than React.
Rejected primarily because it's a different UI language (Svelte, not
React/JSX) — per PRD Section 12, the developer's existing experience is
JavaScript and React-adjacent, and this project is explicitly MVP-first
(`.meta/PROJECT_PRINCIPLES.md`, "MVP First"). Learning a new component
language at the same time as building the first working version of the
product works against that principle, for a bundle-size benefit that
doesn't matter yet at this project's scale.

## Consequences

The frontend gets file-based routing, an established PWA path (app
manifest plus a service-worker strategy), and Tailwind for styling, with a
large enough ecosystem that most problems the developer hits solo will
already have documented answers. Because [ADR-0002](0002-api-first-architecture.md)
keeps `frontend/` from owning any data access, Next.js's server-component
and server-action machinery is mostly unused surface area — a deliberate
tradeoff, since it costs nothing to ignore but would have cost real
migration effort to add later if a lighter tool had been chosen and this
project later wanted it. Vercel becomes the natural deploy target once
deployment is in scope (`AI_MEMORY/ARCHITECTURE.md` Section 9, currently
deferred), since Next.js is built and best-supported by Vercel.

## Tradeoffs

**Benefits:**
- Matches the developer's existing JS/React-adjacent experience (PRD
  Section 12) — no new UI language to learn while also building the MVP.
- File-based routing and built-in PWA-friendly patterns reduce boilerplate
  for a small, MVP-scale set of screens (capture, browse, chat).
- Large ecosystem and community — the practical benefit of a mainstream
  choice for a solo developer without a team to ask.
- Clear, well-supported deploy path (Vercel) for when deployment becomes
  relevant.

**Drawbacks:**
- The App Router's server-component model adds a real learning curve and
  some ambiguity about client-vs-server boundaries, most of which this
  project doesn't strictly need given [ADR-0002](0002-api-first-architecture.md).
- Heavier and more opinionated than a bare Vite SPA for what is, at MVP, a
  fairly small set of screens.
- Framework version churn (App Router itself was a significant, somewhat
  disruptive change from Next.js's earlier Pages Router) is an ongoing
  maintenance consideration future upgrades will need to account for.

## Related ADRs

Assumes [ADR-0002](0002-api-first-architecture.md) — this framework is
chosen as a UI layer calling an external API, which is why its
data-fetching/server-component features matter less here than they might
in a different architecture. Complements [ADR-0001](0001-use-monorepo.md)
(lives as the `frontend/` package) and [ADR-0005](0005-typescript-everywhere.md)
(written in TypeScript throughout).

## References

`AI_MEMORY/DECISIONS.md` Decision #1 (web app vs. native app — the broader
decision this ADR narrows). PRD Section 12 (Tech Stack Recommendation) and
Section 15 (UI/UX Guidelines). `AI_MEMORY/ARCHITECTURE.md` Section 2 and
Section 9. Next.js documentation: https://nextjs.org/docs
