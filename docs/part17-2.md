# SecondBrain 17.2 · Mobile sharing

## Install on macOS

Start on develop after 17.1.1 with Node 24 and Git. Stop local dev servers. Keep your existing checkout and environment.

```bash
cd ~/Desktop/SecondBrain
S="$HOME/Downloads/SecondBrain-17.2.sh"
bash "$S" plan && bash "$S" install && bash "$S" share-test
```

The installer checks file versions, backs up affected files under ~/Library/Application Support/SecondBrain/17.2, applies the patch and runs checks. It stops on conflicting edits. Keep the backup path for `bash "$S" rollback "/path/to/backup"` before committing. No migration, Ollama download, account linking or Git push is part of installation.

## Try it with sample data

Run `bash "$S" preview` to open the offline demo. Choose Note, Link, Image or Manual, edit the title, save and open the sample Library. Reload to clear the demo. File records in the demo are placeholders.

For a phone on the same trusted private Wi-Fi, run `bash "$S" phone-test` after installation. Open the printed address in a private tab. Use only the displayed test email and password. Open New item → Share to Library, type a sample note with a unique title, save, and find the title in Library. This temporary HTTP fixture can be reached by other devices on that network. Use made-up content only. Sample files retain no bytes. Control+C stops the fixture and clears sample changes. The fixture stops automatically after 15 minutes.

## Test the real app

Start `npm run dev:backend`, `npm run dev:frontend` and `npm run dev:worker` in separate terminals in the project directory. Manual sharing is available under New item → Share to Library or at /share. When clipboard permission is unavailable, press and hold the text box and choose Paste.

For native Android sharing, use a trusted HTTPS installation of SecondBrain with its working backend. Open the app in a supported Android browser such as Chrome, install it, open it once and sign in. Choose a non-sensitive page in another app, tap Share and choose SecondBrain. Verify the account, edit the title and save once. If the app is missing from the chooser, check that the installation uses the new manifest and supports Web Share Target. The Mac's private HTTP address only tests manual entry. Use manual entry on iPhone and in unsupported browsers.

A URL alone creates an article. A passage and URL create one note with the source appended. If a sender provides both a file and text, only the file and its title are saved. Remove the file to use the accompanying text instead. Verify the link and remove private tokens. Share only content you are allowed to save.

| File | Maximum |
| --- | --- |
| JPEG, PNG, PDF | 6 MiB |
| WAV, M4A | 1 MiB |
| MP4, MOV | 16 MiB |

## Review and recovery

The share target accepts one file and at most 17 MiB total multipart data. The service worker intercepts only navigation POSTs to /share/incoming. It holds up to three pending shares in memory for delivery, for up to 60 seconds each. A random fragment is consumed once and removed. After handoff, keep the review open until you save or discard. Closing, reloading, signing out, or losing the worker can require sharing again. There is no persistent offline queue. If the worker misses the navigation, the incoming request can reach the web server. The fallback ignores the body and redirects to manual entry. Nothing is saved to the Library automatically.

Save checks the current session. An account change or renewed session may require sharing again. If offline after review, keep the page open and reconnect. For an unconfirmed save, check Library before retrying. If only the title failed, use Rename on the saved item. A queued file can take time to become searchable.

## Verification and Git

Run `bash "$S" check` for the release checks. The optional `bash tests/share/run.sh chromium webkit` requires a completed frontend build, Python Playwright and local browsers. It uses isolated sessions and a fake API on loopback. Chromium exercises the actual worker via multipart navigation. WebKit exercises manual entry. These tests cannot confirm device installation, OS share-sheet registration or production ingestion. Check a real phone, a signed-out share, a dropped connection and a sample upload before publishing.

Stop dev servers, run `bash "$S" wrap` and review the changes before entering PUBLISH. Open the develop → main PR, choose a merge commit, retain develop and run wrap again after merge.
