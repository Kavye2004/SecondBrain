# Part 14.4 · References

The supplied 14.3 log ends with PR #43 merged, main at a5f4384 and develop at 026724c. The chapter check passed. The comparison was declined with review-quote-mismatch. This release targets that checkout.

## Install

Keep your existing repository on develop. Stop running SecondBrain processes with Control+C. Save the shell installer in Downloads. Keep the ZIP outside the checkout. Use Git and Node 24.

```bash
cd ~/Desktop/SecondBrain
S="$HOME/Downloads/SecondBrain-14.4.sh"
bash "$S" plan && bash "$S" install
```

Plan checks file versions. Install backs up affected files, applies the patch, runs tests and builds the workspaces. Backups are under ~/Library/Application Support/SecondBrain/14.4. Keep the exact rollback command printed in Terminal. No SQL, reindex, new API keys, new models or database changes. Installation never runs an online publication lookup.

If a local version differs, use git status --short and git diff -- path/to/file. Compare untracked files with the ZIP. Preserve edits. Run check after resolving a build problem. The printed rollback command works before commit if the affected files and checkout are unchanged. It reverses the code patch only.

## Try the preview

Run `bash "$S" preview`. The standalone HTML opens References with one built-in publication. Select **Review DOI → Show sample**. Search for **before checking your notes** in Check a quote and select the paragraph to highlight it. Try a different title, cancel an approval and switch to Chapter notes. The preview never contacts Crossref.

## In your app

1. Open Library, a ready item, Study this source, then References. The normal app opens Chapter notes by default.
2. Enter a short exact quote. Find matches case and internal whitespace literally, including Hindi. It searches the current extracted text or individual video cues. Click the paragraph number or timestamp to inspect it. This works with Ollama off and needs no public lookup.
3. Inspect DOI candidates found in the file. Review DOI opens a confirmation. You can also enter a public DOI, a doi.org link or a publication title. If OCR damaged the identifier, correct it manually.
4. Check the displayed query. Cancel or change it to discard approval. **Send to Crossref** makes a single lookup. The app sends only the displayed DOI or title as search content. Crossref also sees the server IP and routine HTTP details. A title or DOI can reveal a sensitive topic. Avoid private text. Closing a panel can cancel waiting but cannot retract a request already sent.
5. Inspect the title, authors, year, venue, listed publisher and any update warning. Compare them with the saved text. Copy citation creates a short plain-text reference. Opening the DOI leaves SecondBrain and may redirect to a publisher website. No online result is written to the library, chat history, embeddings or model context.

## What a match means

A quote match establishes that the exact string appears in the loaded extraction. OCR can be wrong. The scanner displays up to 100 occurrences, five at a time. It recognizes common ASCII DOIs and may miss unusual suffixes or line wraps. Video searches stay within one cue. Long sources are scanned in the browser when the tab opens or a search is submitted.

A DOI match requires the returned identifier to match after normalization. A title search shows up to three possible records. Title matched means equal after case, Unicode NFC and whitespace normalization. No match can mean limited registry coverage. Publisher names come from deposited metadata. There is no official-publisher badge. Metadata and update fields can be incomplete. Read the original work to evaluate a claim or check a retraction. [Crossref REST API](https://www.crossref.org/documentation/retrieve-metadata/rest-api/)

## Test on your Mac

The first command below explicitly contacts Crossref for the fixed public DOI 10.1126/science.1152408. Skip it to stay local. Expect the 2008 publication about retrieval for learning.

```bash
bash ~/Downloads/SecondBrain-14.4.sh reference-test
```

Start Ollama. Run these checks separately. They use invented examples and your existing local models.

```bash
bash ~/Downloads/SecondBrain-14.4.sh model-test
bash ~/Downloads/SecondBrain-14.4.sh study-test
```

Expect oak 3 km and river 7 km with two citations. Check that the lesson says the blue card means due today. Short comparison reviewers select IDs from exact source sentences. Incorrect references, unsupported claims or missing coverage can still lead to a refusal. Keep verification enabled and record the decline code if this happens.

For a phone trial use `bash ~/Downloads/SecondBrain-14.4.sh phone-test` on trusted Wi-Fi. Enter only the displayed sample credentials. This temporary app uses a fixture API. Use the sample DOI above. Press Control+C to stop. Avoid real data and passwords over HTTP.

For browser regression tests after building, use Python Playwright with the installed browser binaries.

```bash
python3 tests/phone/references.py ~/Downloads/SecondBrain-14.4.html chromium webkit
bash tests/phone/run.sh chromium webkit
```

## Publish after acceptance

Stop the app and run the following.

```bash
bash ~/Downloads/SecondBrain-14.4.sh wrap
```

Review the checks and paths. Enter cancels. Type PUBLISH to commit and push develop. [Compare with main](https://github.com/Kavye2004/SecondBrain/compare/main...develop), use Create a merge commit and keep develop. Run wrap again after merging to synchronize local main.

Next is [Part 15](part15-projects.md) with nested subprojects, direct and recursive browsing. Keep the selected-source boundary in all future project queries.
