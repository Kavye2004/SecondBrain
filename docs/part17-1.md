## Part 17.1.1 · Teach evidence check

Use SecondBrain-17.1.1.sh after installing 17.1. Run its fix command to back up the affected files, patch the backend, run focused tests and run the real modes-live check. Keep Ollama running with qwen3:4b. No ChatGPT login or SQL is needed. If the command fails, retain the trace and pause publication. Restart the backend after a successful check and use the 17.1.1 script for wrap. This script accepts 17.1 before or after the Git wrap-up.

# SecondBrain 17.1 · Browser Clipper

## Install on macOS

Start in the confirmed Part 16.2 develop checkout with Node 24. Stop running servers with Control+C. Keep the source and extension ZIPs outside the checkout. The installer includes both the web changes and extension files.

```bash
cd ~/Desktop/SecondBrain
S="$HOME/Downloads/SecondBrain-17.1.sh"
bash "$S" plan && bash "$S" install && bash "$S" clip-test && bash "$S" extension
```

Keep the printed code backup and rollback command. Preserve local edits if the installer stops. No new SQL or database backup operation is performed.

## Connect Chrome

1. Start `npm run dev:backend`, `npm run dev:frontend` and the usual worker in separate Terminal tabs from the project root. Use the existing local configuration. Start Ollama for AI processing.
2. Sign in to http://localhost:3000 in a normal Chrome window. Only this exact app origin receives clips. A different port, 127.0.0.1, LAN URL or cloud deployment will not work.
3. Open chrome://extensions, enable Developer mode and choose Load unpacked. Select the extension folder inside SecondBrain. The installer opens Finder at its manifest. Choose the folder containing manifest.json. Pin SecondBrain Clipper. If you use the extracted stand-alone ZIP, keep the folder in place and avoid loading a second copy.
4. On an ordinary HTTP or HTTPS page, use the pinned icon. Page link prepares an article. Highlighted text requires a selection in the main document. Screenshot captures the visible tab area only. Check the account, edit the title and inspect the content before saving.
5. Confirm the new item in Library. Article extraction and image processing still depend on the worker. A successful save alone does not confirm indexing.

## Privacy and limits

The extension requests temporary activeTab access, scripting, session storage and alarms. It has no always-on page scripts. It never requests SecondBrain credentials. Only use it on content you may save. Page URLs can contain private tokens. Edit them out before saving. A screenshot can contain sensitive information. Discard it if needed. Incognito, browser-internal pages, Chrome store pages and selections inside embedded frames or form fields are outside this version.

An extension draft is bound to a review tab and expires for delivery after two minutes. The clip itself is absent from the URL. After one successful claim the draft is removed from extension storage. The opened review stays in that page until you leave. Reopening a consumed link or reloading it requires clipping again. Sign in first. If the app was offline, restart it and clip again. A long selection is limited to 50,000 characters. Reduce the visible window for a screenshot over about 4 MiB.

Only the reviewed URL is captured as an article. A selected passage becomes a note followed by the source address. Screenshots use the existing image path and store the picture and title, without the page address. On an uncertain result, check Library before trying again. Switching accounts requires a new review. Remove the unpacked extension in Chrome if you roll the app back.

## Verification

Run `bash "$S" clip-test` for offline extension and Teach checks. The optional `bash tests/clip/run.sh` uses a built frontend, Python Playwright, simulated Chrome messages and isolated accounts on ports 3000 and 4185. Stop other servers first. The offline HTML preview uses demonstration items and resets on reload.

On your Mac, try a non-sensitive page. Check all three saves, discard, closing the review, and reopening after sign-out. Verify the exact text and link, then check that only the visible screenshot is stored.

Run `bash "$S" modes-live` with Ollama and qwen3:4b. In 16.2 the sample recovered the opening time and abstained on the missing closing time, but declined the reason for opening the reading room first. The new trace distinguishes draft and review failures. A single-source Teach retry can propose a unique, matching causal sentence to the existing reviewer. Unsupported evidence still results in abstention. The final missing closing time must remain unanswered.

## Publish

Stop dev servers. Run `bash "$S" wrap`, review the changes and type PUBLISH to commit and push develop. Create a develop → main pull request, use a merge commit, keep develop and run wrap again. Repeat the first two setup lines in any new Terminal tab.
