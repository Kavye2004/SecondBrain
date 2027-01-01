# SecondBrain 17.3 · Mobile controls and large libraries

## Install

Stop local servers and use your existing develop checkout with Node 24 and Git. This installer includes the mobile sharing changes and accepts 17.2 even if it has not been committed yet. Keep any unrelated edits. If preflight reports an unexpected file, compare it before continuing.

```bash
cd ~/Desktop/SecondBrain
S="$HOME/Downloads/SecondBrain-17.3.sh"
bash "$S" plan && bash "$S" install
```

Installation includes a backup, checks and a production build. The installer prints the exact rollback command. Use it before committing and only on the same checkout. A rollback restores the code present immediately before installation. No SQL, database reset, model change or extension reinstall is required.

## Check the phone

Run `bash "$S" phone-test` on trusted private Wi-Fi. Open the printed address in a private tab, using only the printed test credentials and made-up sample data. The temporary server is accessible to others on that network. Control+C ends the session and clears the sample changes.

1. Open New item → Share to Library. Leave the form empty. Repeated taps on Save should keep it grey, stay on the page and add no item.
2. Try a title, spaces and a line break. Save must remain disabled. Repeat in dark mode.
3. Enter a sentence. Save note should turn blue. Clear it and it should become grey immediately. Add a sample sentence again and save once. Verify one item in the sample Library.
4. Open Files. Select a file, try the three dots, change the reading size and enter and leave focus mode.

The disabled control had inherited the secondary button hover background, which can persist after a touch. Enabled secondary controls now use hover only on fine pointing devices. The disabled primary button has explicit colours and the submit handler checks the same conditions as the button. The original form already prevented a blank write in the reproduced case.

## Large-library preview

Run `bash "$S" preview` and select Browse 1,200 sample files. On a phone, tap Browse files. The preview is local and uses generated sample data. Reload the file to reset it. No sign-in is needed.

- Files shows 20 entries per category at a time. Use the arrows under a group for more. Grid and List show 48 entries per page.
- Use Ctrl/⌘ K for Quick open, which searches the whole catalog by title and tag. Each page shows up to 40 results. Arrow keys continue across pages. Try Page Up, Page Down and Enter. Home and End jump to the first and last result with an empty query.
- With a file focused, Up and Down move between visible rows. Right focuses the actions button. Left returns to the category. Tab reaches paging controls. Escape closes the top panel. Skip to content provides a shortcut past the sidebar.
- The catalog response and account boundary remain unchanged. Paging reduces UI work. Body search still uses the existing server path. Full source content is loaded separately.

## Automated checks and wrap

`bash "$S" access-test` runs the new offline rules. `bash "$S" check` repeats the full validation. With a completed production build, Python Playwright and local browser binaries, run `bash tests/access/run.sh chromium webkit`. The loopback fixture creates 1,200 generated entries and uses no production account. It checks touch states and requests, paging, focus, filtering, the last result and narrow readers. Earlier sharing checks remain in `tests/share/run.sh`.

Stop servers before `bash "$S" wrap`. Review the changes and type PUBLISH to commit and push develop. Merge the develop → main PR with a merge commit, retain develop, then run wrap again. No live GitHub operation happens during installation.
