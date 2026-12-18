# Part 8.2 · Recover supported answers

The Part 8.1 Mac log shows 15/24 grounding checks and 9/10 evidence checks. All ten failed checks reached review-rejected. The old diagnostics did not distinguish an explicit rejection from an empty or invalid selection. Browser output alone does not identify the failed stage. When no earlier answer contains a citation, a pronoun cannot safely identify a saved item.

Part 8.2 restores the local Part 8 review request, including passage labels and verbatim quotations. It keeps Part 8.1 direct calculations, scoped context recovery and independent property checks. It does not allow an unverified draft through when review fails. Quotation generation may cost more time. The original evaluation scripts and thresholds are unchanged.

## Mac

Stop the development processes. Keep Part 8 and Part 8.1 applied. Use the installer beside the ZIP. It checks the prior files and preserves pending work. No database change is needed. Use the printed reverse command before editing to return to 8.1.

```bash
cd ~/Desktop/SecondBrain
git diff --check
npm test && npm run typecheck && npm run lint --workspace=frontend && npm run build
SB_CHAT_TIMING=1 npm run eval:grounding --workspace=backend -- 6842
SB_CHAT_TIMING=1 npm run eval:evidence --workspace=backend
SB_CHAT_TIMING=1 npm run eval:grounding --workspace=backend -- 9694
SB_CHAT_TIMING=1 npm run eval:grounding --workspace=backend -- 9414
```

Use separate terminals with Redis and Ollama running.

```bash
cd ~/Desktop/SecondBrain && SB_CHAT_TIMING=1 npm run dev:backend
```
```bash
cd ~/Desktop/SecondBrain && npm run dev:worker
```
```bash
cd ~/Desktop/SecondBrain && npm run dev:frontend
```

In fresh chats, rerun both batches from Part 8.1. Check that the first location and colour responses cite the correct item before assessing follow-ups. The purchase date and switch manufacturer should remain unknown. Confirm bandwidth and both date answers. Test a different personal item and a missing fact as well. Compare elapsed time separately from answer correctness.

## Diagnostic stages

- retrieval-N reports how many eligible passages entered the current request. It cannot establish relevance by itself.
- no-eligible-source or missing-comparison-source means the required text was unavailable.
- generation-abstained means the draft stage returned no supported answer.
- property-rejected means a deterministic mismatch check rejected the answer.
- review-unsupported means the reviewer explicitly declined the draft.
- review-malformed, review-evidence-count, review-invalid-label or review-quote-mismatch indicate invalid evidence.
- review-missing-subject indicates incomplete comparison evidence.
- direct means an existing deterministic rule supplied the answer.

Timing lines are cumulative. They omit question text, model answers and saved passages. Share only the stage lines around a failure. If there is no timing line for a clarification, the history resolver may have stopped before retrieval.
