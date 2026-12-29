# SecondBrain 14.1 · Study one saved source

The supplied Mac logs show Part 13.2E on develop at 6827ee0, merged into main through PR #39 at 5176d11. Both branches were synchronized. This patch targets that release. It requires no database migration, new model, vector rebuild or API key.

## Install

Stop the running project servers with Control+C. Keep the existing checkout at ~/Desktop/SecondBrain on develop. Download SecondBrain-14.1.sh into Downloads. Use Node 24 and Git in Terminal.

```bash
bash "$HOME/Downloads/SecondBrain-14.1.sh" install
```

Install checks file hashes and the Git index, backs up affected files under ~/Library/Application Support/SecondBrain/14.1, applies the code and runs validation and production builds. The default without a mode only backs up and applies. Use plan for a dry run or check to repeat validation. Keep the exact rollback command printed by Terminal. Before committing it can restore this code change if the patched files and checkout still match. No migration or data backup runs. Unknown edits stop the patch. Preserve them and check the named paths with git diff and git status --short. Keep the source ZIP outside the working tree.

## Try it

1. Use your normal local services. From ~/Desktop/SecondBrain run npm run dev:backend, npm run dev:worker and npm run dev:frontend in separate tabs. Visit http://localhost:3000/library on the Mac.
2. In Library, use Explorer and select a ready source with readable text. Grid and list readers have an Open in Explorer link. Click **Study this source**.
3. Try an overview line. It returns to the original paragraph or video time. Reopen the guide to search or browse the next six passages.
4. **Explain** is optional. It uses the existing RAG_CHAT_ENABLED=1 switch and qwen3:4b on local Ollama. It receives a single passage. Without the switch the guide and search work alone. If the model is offline or its quote fails validation, the source stays readable. Review generated teaching material for accuracy. A matching quote does not establish the correctness of an explanation.
5. To test the local model independently, start Ollama and run the command below. It sends a synthetic evaporation example to loopback and checks the result. It never pulls a model or reads a saved item.

```bash
bash "$HOME/Downloads/SecondBrain-14.1.sh" model-test
```

For a safe demo run preview instead of model-test. The offline HTML shares the passage engine and uses sample explanations. The phone-test command starts an isolated sample server on trusted Wi-Fi. Open the printed URL in a private tab on your phone, sign in with reader@example.invalid and sample-only-42, and use sample data only. Stop with Control+C. The phone fixture disables AI. Real sign-in and real uploads need your own local acceptance checks.

## What the results mean

At a glance selects up to three distinct lead excerpts across the source. Paragraphs split at blank lines and long paragraphs split near sentence or word boundaries within 640 UTF-16 units. Search is a case-insensitive literal substring within each passage. It does not match across two passages. Example and possible definition labels are text cues. A saved transcript with valid video cues uses the recorded start time. Extracted PDFs currently have no reliable stored page map. Plain text, PDF, article, OCR and audio use paragraph locations. An empty source has no guide. The backend rereads the selected owner-scoped row for each action and checks a revision on follow-ups. There is no persistent guide, generated lesson, history, internet lookup or official-reference badge.

## Test and wrap

The backend suite includes the study cases. Optional browser checks after the production build require Python Playwright and its browser binaries.

```bash
node scripts/preview/build.mjs /tmp/SecondBrain-Study.html
python3 tests/phone/study.py /tmp/SecondBrain-Study.html
bash tests/phone/run.sh chromium webkit
```

Check a real MP4 or MOV jump, confirm the timestamp and check permissions with disposable items owned by separate users. Test a real OCR or PDF passage near the end, the disabled-model fallback and the quality of the local teaching note.

After acceptance stop your project servers. Run the following and review changed paths. Type PUBLISH only when ready to commit and push develop. Enter cancels before staging.

```bash
bash "$HOME/Downloads/SecondBrain-14.1.sh" wrap
```

Open [the GitHub comparison](https://github.com/Kavye2004/SecondBrain/compare/main...develop), choose Create a merge commit, keep develop and run wrap again to sync local main. The script checks branch ancestry and refuses unrelated changes.

Next work includes richer chapter synthesis and scoped retrieval across selected items and tags. Project scope depends on project ownership and membership. Any web reference feature needs separate opt-in and publisher verification.
