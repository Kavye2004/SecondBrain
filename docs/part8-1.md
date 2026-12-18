# Part 8.1 · Local timing and evidence recovery

## Install

Stop all three dev processes. Run the verified installer from Downloads. It accepts the reviewed Part 8 changes on develop, checks SHA-256 before and after patching and prints the backup, reverse command and staging manifest. The reverse command restores Part 8 before further editing. No dependency, schema, model or credential change is needed.

## Run on the Mac

```bash
cd ~/Desktop/SecondBrain
git status --short --branch
git diff --check
npm test && npm run typecheck && npm run lint --workspace=frontend && npm run build
redis-cli ping
ollama list
SB_CHAT_TIMING=1 npm run eval:grounding --workspace=backend -- 6842
SB_CHAT_TIMING=1 npm run eval:evidence --workspace=backend
SB_CHAT_TIMING=1 npm run eval:grounding --workspace=backend -- 9694
SB_CHAT_TIMING=1 npm run eval:grounding --workspace=backend -- 9414
```

Start each service in a separate terminal.

```bash
cd ~/Desktop/SecondBrain && SB_CHAT_TIMING=1 npm run dev:backend
```
```bash
cd ~/Desktop/SecondBrain && npm run dev:worker
```
```bash
cd ~/Desktop/SecondBrain && npm run dev:frontend
```

Open http://localhost:3000. Keep each batch in a fresh chat. The backend timing lines contain stage names and cumulative milliseconds from entry into the answer service. They exclude browser, session history and database save overhead. A direct answer skips Qwen generation and review, while retrieval can still use the local embedding model. For an ordinary answer, subtract generated time from reviewed time to estimate review cost. A retrieval line alone may mean missing sources, missing named subjects or another early return.

## Acceptance

- Repeat the five key questions. Check the location, colour, shelf, identification mark and missing date. Test a missing attribute before another valid pronoun question. Repeat with an unrelated question in between and confirm the old topic is not silently reused.
- Repeat the switch and discovery batch. Expect no manufacturer, 2.5 Gbps, the earlier settlement and a 54-year gap. Verify both dates and both citations. For one document covering both dates, one citation can suffice.
- Retest 6842 and the two-instrument total. Confirm the requested unit and operands. Check that unsupported company and species questions still abstain.
- Create two fresh notes on unrelated launches in different years. Reverse the question order. Then test another pair with a missing date. An incomplete source must not produce an invented date. Try negation and conflicting facts.
- Compare at least three warm runs of the same five questions. Record total wall time and per-stage times separately. Check live citations as well as scores. The ten-case suite supplies evidence directly and cannot measure database recall.

Direct extraction is intentionally limited to particular English constructions, unambiguous ordinals in a single follow-up source, explicit durations, two coordinated same-unit counts and a few named event types with year-only dates. It does not perform arbitrary math or unrestricted pronoun resolution. Ordinary cases still depend on the local model and can fail. Numeric sentence IDs select source text. Correct identification of text alone does not prove an inference.

## After review

Use the staging command printed by the installer to include pending Part 8 files. Inspect git diff --cached --check and git diff --cached before your own commit. Follow the post-merge synchronization commands in part8.md. Keep backups outside the repository.
