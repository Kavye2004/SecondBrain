# Part 14.3 · Chapter notes and deeper explanations

## Install on your Mac

Start from the Part 14.2.1 checkout on develop, after PR #42. Stop the running app with Control+C. Keep the source ZIP outside your project. Save SecondBrain-14.3.sh to Downloads. Use Node 24 and Git.

```bash
cd ~/Desktop/SecondBrain
S="$HOME/Downloads/SecondBrain-14.3.sh"
bash "$S" plan && bash "$S" install
```

Plan verifies the affected files. Install backs up the originals under ~/Library/Application Support/SecondBrain/14.3, applies the update, checks types and lint, runs project tests and builds all workspaces. Keep the exact rollback command it prints. This release requires no SQL, credential changes, replacement models or reindexing. No changes are published by install.

If a file differs, use `git status --short` and `git diff -- path/to/file`. Compare untracked files with the supplied ZIP. Preserve local edits. If installation finishes applying but checks fail, fix the reported issue and run `bash "$S" check`. To undo before committing, use the printed rollback command. It refuses to overwrite later edits to the patched files.

## Try a chapter

1. Run `bash "$S" preview` or open the standalone HTML. The four-section lesson is prewritten and offline. Choose **Active recall**, expand a passage, then scroll to **Go deeper**.
2. Click **Explain this section**, answer the question and select **Reveal answer**. Click a numbered reference to open the matching original passage. **Passages** keeps the existing search and explanation tools.
3. In your normal app, open **Library → a ready file → Study this source**. Try the same steps with a short test document. Try two Markdown headings or numbered lines such as “Chapter 1” and “Chapter 2”. Check a long document, a scan and a video with saved cues.
4. **Copy** and **Download** include the current section's full excerpts and any generated lesson, including its answer. Downloads are plain text. Keep exports private. If clipboard access fails, use Download. Lessons are temporary and clear on navigation.

Source notes show the opening of each saved passage. Expand it for the rest. Headings are detected heuristically from extracted text. Extraction and OCR errors can cause missed or false headings. Unheaded material becomes numbered study sets. Each section holds up to five passages, each at most 640 UTF-16 units. Longer chapters continue in numbered parts. Use Previous and Next or the contents control. The outline shows 12 entries at a time. Paragraphs refer to extracted text. Time links require saved video cues. No printed page numbers are inferred.

## Check Ollama

Start Ollama and check that qwen3:4b and embeddinggemma:300m are present. The app uses the existing RAG_CHAT_ENABLED=1 backend setting for AI. Reading and exporting source excerpts work even when AI is off. These explicit smoke checks use invented examples directly on loopback and are independent of that setting.

```bash
S="$HOME/Downloads/SecondBrain-14.3.sh"
ollama list
bash "$S" model-test
bash "$S" study-test
```

The comparison should give oak 3 km and river 7 km, each with evidence. The 14.2.1 log reported review-quote-mismatch. Short comparisons now constrain quote choices to original sentences. Missing support can still lead to a refusal. Keep verification enabled. Record any decline code and the model versions for diagnosis.

The lesson check prints two passages and a question. Verify that blue means due today and that the atlas belongs on today's return cart. The checks validate structure and reference numbers. Read each cited excerpt to judge support for the explanation. No external reference checking is included.

For a phone test, run `bash "$S" phone-test` on trusted Wi-Fi after building. Open the printed URL in a private tab. Use only reader@example.invalid and sample-only-42 with this temporary demo. It uses fake data and has AI disabled. Stop with Control+C. Keep real credentials and files off this HTTP test.

## Git wrap

After testing, stop the app and run the following.

```bash
bash ~/Downloads/SecondBrain-14.3.sh wrap
```

Review files and checks. Enter cancels. Type PUBLISH to commit and push develop. [Review the pull request](https://github.com/Kavye2004/SecondBrain/compare/main...develop). Choose Create a merge commit, keep develop and run the same wrap command again to synchronize local main.

## Regression checks

With Python Playwright and the requested browser installed, run `python3 tests/phone/chapters.py ~/Downloads/SecondBrain-14.3.html chromium` and `bash tests/phone/run.sh chromium` after building. The second command uses local fixture services on ports 3182 and 4182. Repeat with webkit where available. Live accounts, real OCR quality, actual Ollama results and physical devices require local verification.

Part 14.4 is opt-in reference checking. [Part 15](part15-projects.md) retains projects with nested subprojects.
