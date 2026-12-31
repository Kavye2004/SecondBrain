> Historical 15.8 instructions. Use the [15.8.1 guide](part15-8-1.md) for current installation and drag behavior.

# Part 15.8 · Combine chats

The Part 15.7 Mac log confirms PR #48 and the read-only collection drop connectivity check. This update uses one new database migration. Use Node 24 and Git on the existing develop checkout. Leave the ZIP outside it. Stop local servers with Control+C.

## Install and check

```bash
cd ~/Desktop/SecondBrain
S="$HOME/Downloads/SecondBrain-15.8.sh"
bash "$S" plan && bash "$S" install && bash "$S" preflight
```

Keep the backup path and code rollback command. The installer checks file hashes and preserves affected originals under ~/Library/Application Support/SecondBrain/15.8. Preserve any conflicting edits. A build failure after applying can be rechecked with the check command.

## Supabase

The preflight command copies a read-only query to your Mac clipboard. Select the correct SecondBrain project, open SQL Editor, choose New query, paste with Command+V and click Run. Check next_step.

- DONE means skip migration.
- STOP or an error means pause and inspect the result. Keep existing tables, data and IDs.
- Only for 0024, verify your database backup first. Run the command below, paste into a new query and run once.

```bash
bash ~/Downloads/SecondBrain-15.8.sh sql
```

Repeat preflight in a fresh query. Expect DONE. The installer never applies SQL. Code rollback leaves database objects and saved entries intact. Allow the REST schema cache to refresh, then check connectivity with a random empty owner. The check makes no writes.

```bash
bash ~/Downloads/SecondBrain-15.8.sh context-test
```

## Try it with two sample chats

Start SecondBrain with npm run dev:backend and npm run dev:frontend in separate Terminal tabs. Use the usual local Ollama setup and a test account with indexed Library notes. Start the worker if uploading.

1. Type an unsent question. Drag a Recent conversation onto another chat with a mouse or trackpad at desktop width above 960 pixels. On touch or keyboard choose ⋯ → Use as context, then choose the destination. Escape, outside click and the close button cancel the review.
2. Repeat, choose New chat and use Add chat to include up to three distinct earlier conversations. Expand a row to inspect the sampled questions. The app keeps your existing new-chat draft. For a saved destination, Save context updates future replies immediately.
3. Review or edit the combined title. Suggest with AI asks local qwen3:4b for a title. If unavailable the app offers an extractive topic label. Only the checkbox authorizes a title change. Source titles stay intact.
4. Choose Use in draft and send. A successful first send saves the new conversation, title, attachments and first exchange together. On a network error recheck Recent before retrying. Each question in a batch commits separately.
5. Click a turn number to inspect the earlier question and reply. Reopen the chat and use Chat context to remove links. Confirm old exchanges, citations and original chats remain. Deleting a source removes active references. Previously saved replies retain their historical title and turn references.
6. Try a self-link, duplicate, cycle or different project. All must be blocked. A new linked conversation inherits the source project. Project retrieval uses that exact active project. Clear any individual file selection before sending in a project. After moving an attached chat, review and clear invalid links.

## How much context is included

Links are live. Each send rechecks direct source chats and the destination. Long conversations use up to 36 sampled turns spanning the beginning, middle and recent discussion. The app extracts topics and selects up to two relevant turns per conversation by term overlap and recency. Each selected question and reply is shortened. Linked chats are never recursively expanded. Important details can be missed, so include essential facts in your question. Earlier replies supply background. Answers still require current Library evidence. No supported passage means the model must abstain.

The context-test command checks read-only RPC access with a random owner. Use a test account to check real saving, concurrent edits and local Qwen quality. The shell backup covers code only.

The HTML demo opens with sample data and simulated replies. Reload resets sample conversations. Production browser tests use a local fixture server. Optional browser checks require Python Playwright and installed Chromium and WebKit.

```bash
python3 tests/phone/chat-context.py ~/Downloads/SecondBrain-15.8.html
bash tests/phone/run.sh chromium webkit
```

The disposable database test in tests/context/database.mjs uses PGlite and its pgvector extension in an isolated test environment. It does not connect to a live project.

## Publish after verification

Stop local servers. Run the following and review the status before typing PUBLISH.

```bash
bash ~/Downloads/SecondBrain-15.8.sh wrap
```

Open the printed GitHub comparison. Merge develop into main using Create a merge commit and keep develop. Run the same wrap command again after merging to synchronize both local branches.
