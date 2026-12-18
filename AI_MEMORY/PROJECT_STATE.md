# SecondBrain · Phase 1 · Part 8.1

The supplied Mac logs confirm PR #26 merged develop e65663c into main b66fd9e. Part 8 was installed over that baseline. Its 168 tests, typecheck, lint and build passed. The Mac grounding results were 8/8 for seeds 9694 and 9414 and repeatedly 7/8 for 6842. Evidence checks scored 9/10. Live failures included a missed ordinal followed by lost context, two rejected discovery comparisons and a reported 20–25 seconds per five-question batch.

Part 8.1 is pending live verification. Follow [the timing runbook](../docs/part8-1.md). Maintain migration 0011 and the existing local models. Confirm live Git state before starting another phase.

## Roadmap

- Measure false abstentions, retrieval misses and elapsed times separately. Use unseen subjects.
- Part 9 covers a subtle frontend redesign. Part 10 explores a 3D knowledge graph with a lightweight accessible alternative.
- Retain reels/video processing, improved transcription, Behaviour Engine expansion and UI refinement.

## 19 December · Part 8.2 verification pending

The Mac passed 175 automated tests on 8.1. Local grounding fell to 5/8 on each of 6842, 9694 and 9414. The supplied-evidence suite scored 9/10. Every failed automated case ended at review-rejected. The browser correctly answered both year comparisons but lost the initial location and colour answers. Part 8.2 restores the earlier review request. See [the repair guide](../docs/part8-2.md). Do not infer live quality from mock tests.
