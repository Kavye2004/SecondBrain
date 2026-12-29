# Part 14.2 · Chat with selected sources

Start on your existing develop checkout at ~/Desktop/SecondBrain. The last confirmed merge is 13.2E, PR #39. This cumulative package recognizes both 13.2E and the prepared 14.1 files. It includes 14.1 when missing. Keep the source ZIP outside the checkout.

## On your Mac

Stop the running project servers with Control+C. Use Git and Node 24. Save SecondBrain-14.2.sh in Downloads and run this command.

```bash
bash "$HOME/Downloads/SecondBrain-14.2.sh" install
```

Installation checks compatible hashes, saves affected originals and a reversible patch in ~/Library/Application Support/SecondBrain/14.2, applies it and runs checks and production builds. There is no new SQL after 0019. This installer leaves .env, saved items, models and database contents alone. Keep the printed rollback command. It restores code before a commit only if the files still match. An unrecognized edit or staged work stops application. Review git status --short and git diff for any named file. The plan command shows proposed changes, apply patches without builds and check runs validation again.

For a local model check start Ollama and run the following.

```bash
bash "$HOME/Downloads/SecondBrain-14.2.sh" model-test
```

This tests the local embedding, generation and review calls on two synthetic trails. It supplies fixed retrieval candidates, so a pass cannot verify Supabase indexing. The test never downloads models or sends library data. The live backend uses the existing SEMANTIC_SEARCH_ENABLED=1 and RAG_CHAT_ENABLED=1 settings, embeddinggemma:300m and qwen3:4b. Run your usual dependencies and start npm run dev:backend, npm run dev:worker and npm run dev:frontend in three tabs inside the repository.

## Use and verify

1. Open Chat and choose **Choose sources**. Search titles or use a tag to narrow the list. Select the exact files to include. Ask allows one to five. Compare requires two to five.
2. Click **Use selected sources**. In Compare mode try **Compare the main ideas** or enter your own question. Click Compare to send. Each comparison requires verified support from every selected file. Ask may cite a subset.
3. Expand citations to review the saved excerpt and open the current item. **Use all** explicitly switches back to normal Library chat. Cancel discards picker changes. A new chat starts with ordinary library access. Check the scope shown above the composer before sending.
4. Reopen a saved chat. The last saved scope is restored after loading its messages. Previous turns keep their own selection. Deleted or unavailable sources require reselection. Changed tags never pull extra files into an existing selection.
5. For a local acceptance check save three disposable notes about routes of 3 km, 7 km and 99 km. Wait for indexing. Select the first two and ask for the lengths. Ensure only those two are cited. Ask about a fact unique to the third and check for abstention. Repeat with different account-owned items. Test a stale index and a deleted item. Never use personal data for destructive checks.

The actual server checks ownership and readiness, then passes only those IDs to the existing rank_passages RPC. That function filters before ranking and returns one best passage per indexed item. A missing index results in an error without a broader retry. A question requiring multiple distant passages in a single book can still lack evidence. Review checks include exact quotes and coverage. They cannot guarantee semantic accuracy.

## Offline and phone checks

The preview command opens an HTML demo with sample data and fixed excerpt responses. It includes the interactive Projects preview. Changes there reset on reload. The phone-test command uses the isolated production UI and a mock server. Use the printed sample account in a private tab on trusted Wi-Fi. This fixture is for delivery and navigation. Use the HTML demo for simulated comparisons and your actual Mac app for live model and database acceptance.

With Python Playwright and its browsers available, after a production build run the following from the project root.

```bash
node scripts/preview/build.mjs /tmp/SecondBrain-Selected.html
python3 tests/phone/selected.py /tmp/SecondBrain-Selected.html
bash tests/phone/run.sh chromium webkit
```

## Git wrap

After testing, stop project servers. Run the following and review the printed paths.

```bash
bash "$HOME/Downloads/SecondBrain-14.2.sh" wrap
```

Press Enter to cancel before staging. Type PUBLISH to commit and push develop. Review [the comparison with main](https://github.com/Kavye2004/SecondBrain/compare/main...develop), use Create a merge commit, keep develop and repeat wrap to fast-forward local main. It never pushes main or force-pushes. Part 14.3 remains chapter notes and deeper explanations. See [Part 15](part15-projects.md) for the hierarchy plan.
