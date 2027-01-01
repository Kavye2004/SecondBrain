# Behaviour Engine command foundation

[Part 16.1](part16-1.md) adds Reply style to the composer. The UI and API both use shared/src/reply-style.mjs. An explicit command overrides the matching field. Other fields come from the current send choice or the account default.

Phases 1 and 2 of the Behaviour Engine resolve slash commands into a message and typed response settings. The authenticated chat route calls `resolveBehaviour` from `backend/src/services/behaviour.ts` with explicit user input and optional, validated preferences. The resolver returns response settings to the chat prompt composer. Retrieval receives the question with the commands removed. Citations and insufficient-context handling use the existing RAG contract.

| Command | Aliases | Result |
| --- | --- | --- |
| `/auto` | | Choose a mode per question |
| `/direct` | | Give the requested fact first |
| `/teach` | | Explain the connections supported by the sources |
| `/brief` | `/short` | Concise response |
| `/deep` | `/detailed` | Detailed response |
| `/format bullets` | `/fmt bullets` | Bullet points |
| `/format paragraphs` | `/fmt paragraphs` | Paragraphs |

[Part 16.2](part16-2.md) uses the mode for this send only. A command overrides the picker. Combine commands from different fields, such as `/teach /brief /format bullets`. Combining `/direct` and `/teach` produces a conflict.

Commands begin at the first character of the input and stay on its first line. Put the message after the last command on the same line or on the following line. Names and parameter values are case-insensitive. A command in the body, quoted text, or a code block stays literal. Use a leading quote or a preceding phrase when referring to a command at the start of a message. A leading slash token with an unrecognized command name returns an error.

- `/brief /format bullets Explain pgvector.` resolves to the message `Explain pgvector.` with brief detail and bullet formatting.
- `/brief /short Explain pgvector.` resolves to one brief setting because both commands mean the same thing.
- `/brief /deep Explain pgvector.` returns `CONFLICTING_COMMANDS`.
- `/format table Explain pgvector.` returns `INVALID_PARAMETER`.
- `/format /brief Explain pgvector.` returns `MISSING_PARAMETER`.
- `/brief` returns `EMPTY_MESSAGE`.

An explicit command overrides the same preference from a profile. Other profile preferences still apply. Incompatible explicit commands require the user to choose one. The shared resolution type exposes stable error codes for the future API and UI.

## Run the verification

From the repository root:

```bash
npm test && npm run typecheck && npm run build
```

For a quick preview after the build:

```bash
node --input-type=module -e '
  import { resolveBehaviour } from "./backend/dist/services/behaviour.js";
  console.log(resolveBehaviour("/brief /format bullets Explain pgvector."));
  console.log(resolveBehaviour("/brief /deep Explain pgvector."));
'
```

The first call prints a successful resolution with `detail: "brief"` and `format: "bullets"`. The second prints `CONFLICTING_COMMANDS`. The preview runs without Ollama, Redis, Supabase, or an API key. The authenticated `POST /chat` endpoint accepts the same slash-prefixed text in its `question` field. An invalid command returns HTTP 400 with the resolver’s error code. Ollama receives detail and paragraph preferences. If it abstains with those preferences, chat retries the original grounding prompt once with the same passages and within the same timeout. The backend applies bullet formatting to the validated answer. If Ollama abstains with the original prompt, chat asks it to select a verbatim answer from one of the same passages. The backend verifies the selected phrase against the cited passage. A selection of label 0 and an empty phrase preserves insufficient context. All generation attempts share the existing deadline.

## Live test

Use the existing RAG migration and settings. Ensure Ollama is running with `qwen3:4b` and `embeddinggemma:300m` available. Build and restart the backend.

From the repo root, run the included smoke script as the owner of the umbrella note:

```bash
/bin/bash "$HOME/Downloads/SecondBrain-Chat-Commands/smoke-chat-commands.sh" test_user@gmail.com owner
```

Expect a bullet answer about the entryway closet, the umbrella citation, a conflict error for `/brief /deep`, and insufficient context for an unrelated question. Repeat with `test_user2@gmail.com other` to verify that the command-prefixed umbrella question still respects ownership.
