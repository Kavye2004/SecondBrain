# Part 13.2A · Delete saved items and scroll independently

Apply over Part 13.2. Restart the API and frontend. No new SQL or environment changes.
Open an item in Explorer or in the grid/list reader. Delete item asks for confirmation.
A successful deletion reloads /library, so save unfinished work first. Historical chats
can retain quoted excerpts. Deletion is permanent. The installer backup covers code only.

DELETE /items/:id uses the verified owner for read and delete, with a fixed bucket and
exact owner/item path for each supported upload. Missing and foreign IDs return 404.
An unfinished upload reservation returns 409. Invalid references return 422.
Storage removal precedes row removal. If the database fails afterwards, the file may
already be gone. Refresh and retry the remaining row. Search rows cascade on deletion.
A job already running may log a missing item. This change does not alter Whisper settings.

## Check before publishing

1. Create a disposable note. Cancel deletion and check the note stays. Confirm deletion,
   refresh and check library and search. Repeat in grid or list with a disposable upload.
2. Check the disposable object is gone in Storage. Check a second account cannot delete
   the first account's disposable note. Keep private access until verified.
3. Open a long video transcript. Scroll Files to its end. The heading, filters and video
   should stay in place. Scroll the reader and confirm Files stays put. Check focus mode
   and mobile Files / Back. Very short screens allow controls to scroll within Files.
