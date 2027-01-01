# SecondBrain 16.2 · Answer modes and recall practice

## Install

Start on the Part 16.1 develop branch with Node 24. Stop dev servers with Control+C. Save the installer in Downloads. Keep the reference ZIP outside your working tree.

```bash
cd ~/Desktop/SecondBrain
S="$HOME/Downloads/SecondBrain-16.2.sh"
bash "$S" plan && bash "$S" install && bash "$S" modes-test
```

The installer checks the changed paths and prints a backup and rollback command. Keep these paths. Preserve local changes if it stops. No SQL is needed. Migration 0029 remains current. The mode test uses local fixtures.

## Try it

1. Open the HTML preview to try sample answers. It resets when reloaded. The real app is separate. Start it with `npm run dev:backend` and `npm run dev:frontend` in separate Terminal tabs at the project root.
2. In Chat, select Auto beside Reply style. Direct puts the fact first. Teach asks for a simple explanation using only available evidence. Choose Use Teach and send a question. The picker returns to Auto after a successful send. Temporary choices do not change your saved format or detail.
3. Type `When is the exam? Memory कैसे काम करती है?` in Auto. The two labels should read Direct and Teach. Each part uses its own cues. Inserting a chat title for one-time context preserves the single-message behaviour.
4. Try `/teach /brief Explain recall` and `/direct /teach What is recall?`. The first combines two settings. The second must stop before sending. A typed mode overrides the picker. The command is retained in the saved question and excluded from retrieval.
5. For a cited answer, click Practise recall. Answer in your own words and click Reveal answer. This only hides the reply in the current view. The original and citations remain available. There is no grading or extra model call.
6. Ask about a note, then ask `Iska example do`. Check that a reference uses the relevant cited item. To switch topics explicitly, start a new question with `New topic:` or `Naya topic,`. These cues prevent implicit library follow-up matching. They do not clear a deliberately selected project, file or chat link.

## Limits and verification

Auto uses wording cues, not a separate model. Ambiguous questions keep ordinary behaviour. Exact note lookups and verified facts can stay short even in Teach. A fallback may prioritize a supported quote over presentation. Insufficient evidence still permits abstention. The preview uses canned data. Verify real wording and citations with your local Qwen model, including Hindi and English.

With Ollama running and qwen3:4b available, run `bash "$S" modes-live` for a synthetic check. It uses a fictional reading room, fixed retrieval, local generation and evidence review. Read the results for factual accuracy. The final question asks for an unsupported closing time. The check expects abstention. A different correct wording can fail a literal sample check. No database connection is required.

For optional Playwright browser regression tests use `bash tests/phone/run.sh chromium webkit` after building. Test the real phone, account and app separately.

## Git wrap-up

After checking the app, stop the servers. Run `bash "$S" wrap`. Review the changes, then type PUBLISH to push develop. Create a develop → main pull request and merge with a merge commit. Keep develop and run wrap again after merging. Repeat the first two setup lines in each new Terminal tab.
