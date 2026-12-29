# SecondBrain 13.2 · Video uploads

For 13.2D use the [integrated installer](part13-2d.md). The earlier installation workflow below is historical.

## 1. Install on the Mac

Stop the running frontend, backend and worker. Keep the Part 13.1B checkout clean on develop. Run the installer once.

```bash
bash ~/Downloads/apply-secondbrain-part13-2.sh
```

Keep the printed backup path. The installer checks the merge, verifies file hashes, saves originals and applies the patch. It does not stage changes, edit .env, download models or change Supabase.

## 2. Configure Supabase

In the SecondBrain project, open Storage and create a **private** bucket named **secondbrain-videos**. Leave Public off. Use a file size limit of 16 MiB (16777216 bytes) or higher, and allow video/mp4 and video/quicktime. Check the project limit too. The app enforces 16 MiB even if the storage limit is higher. Keep access through the backend. Review any existing broad storage policies before testing with multiple users.

Copy migration 0017 to your clipboard.

```bash
cd ~/Desktop/SecondBrain && pbcopy < database/migrations/0017_video.sql
```

Paste into the project's SQL Editor, review and run once after 0016. It preserves previous upload paths and adds a nullable video_cues column. It does not create the bucket. Check both with a separate query.

```sql
select b.id, b.public, b.file_size_limit, b.allowed_mime_types,
       exists (select 1 from information_schema.columns
               where table_schema='public' and table_name='item' and column_name='video_cues') as migrated
from storage.buckets b where b.id='secondbrain-videos';
```

Expect one row with public false and migrated true.

## 3. Check the local setup

```bash
cd ~/Desktop/SecondBrain &&
command -v ffmpeg && command -v ffprobe && command -v whisper-cli &&
git diff --check && npm run typecheck && npm run lint -w frontend &&
npm test && npm run build
```

Use the existing multilingual Whisper configuration. To explicitly select Small and automatic language detection, run `node scripts/use-small.mjs` from the root. This Part 13.1 helper backs up .env before changing it. Medium can stay on disk. Start Redis and your existing local model services. In three fresh terminals run one command per terminal.

```bash
cd ~/Desktop/SecondBrain && npm run dev:backend
cd ~/Desktop/SecondBrain && npm run dev:worker
cd ~/Desktop/SecondBrain && npm run dev:frontend
```

## 4. Live acceptance

1. Open [Library](http://localhost:3000/library), choose New item → File, and select a short spoken MP4. The 63-second sample fits. Upload one file at a time. Wait for ready and refresh if processing outlasts automatic polling.
2. Open Videos in Explorer. Play the clip, search a spoken phrase, click a later caption and confirm playback jumps there. Check highlighting, native captions and Save captions. Refresh and try again.
3. Check AI summary and tags with enrichment enabled. Search a distinctive phrase, ask Chat about it, open the citation, and check the video in Brain Map. Similarity suggestions depend on the available indexed content.
4. Repeat with a MOV. Playback depends on browser codec support. Prefer H.264 and AAC in MP4 if a particular MOV fails. The original container is preserved.
5. In a signed-in owner tab try /media/ followed by the item's UUID. In a separate signed-out browser expect 401. With another authorized test account expect 404, and no title, captions or search results from the first account. Keep the project restricted until these live checks pass.
6. Confirm that a file over 16 MiB is refused. No audio or a duration over two minutes should fail during processing. Try an existing audio file for regression coverage.

A successful upload stores the original in private Supabase Storage. FFmpeg and Whisper run on the worker, using the first audio stream and up to four total streams. Search and summaries use speech only. Captions may contain recognition or timing errors. The adaptive preview stays CLI-only. The web worker uses the whole clip. YouTube and Reels links are outside this release.

## Troubleshooting

Check the worker terminal for failed files. For a confirmed upload with a transient failure, fix the cause and run `npm run requeue:video -w backend -- ITEM_UUID` with the saved item's UUID. If the upload is unconfirmed, inspect the reservation and storage before retrying. Avoid sharing secrets, session cookies, signed links or personal transcripts.

The installer's reverse command is for untouched local code before further edits. It leaves the database and objects intact. Do not run the old worker with pending video jobs.

[Supabase bucket setup](https://supabase.com/docs/guides/storage/buckets/creating-buckets) · [Bucket access](https://supabase.com/docs/guides/storage/buckets/fundamentals)
