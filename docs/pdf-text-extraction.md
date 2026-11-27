# PDF text extraction, Part 2

Authenticated uploads use the Part 1 API and private `secondbrain-pdfs` bucket. The worker downloads the confirmed object and checks its byte count, extracts embedded text with PDF.js, and stores it in the existing `extracted_text` field. The filename stays the display title. Existing optional enrichment runs after extraction only when its key is configured.

The worker reads pages in document order. Reading order inside complex tables, columns, or layouts follows PDF.js text items and can differ from the visual layout. The Part 3 worker can recognize text from [scanned pages with local OCR](pdf-ocr.md). Password-protected, malformed, textless and over-limit files can fail extraction while their original objects remain private in Storage. The worker log records the reason. Limits per job are 6 MiB, 200 pages, 500,000 UTF-16 code units, 15 seconds for download, and 20 seconds for parsing when OCR is unnecessary. Parsing runs in a child process with a V8 old-space limit. The heap flag is not a process-wide memory cap or a sandbox.

## Verify on a development checkout

Start with a checkout that contains PDF Upload Part 1 and a development database with migration 0002 and the private bucket already configured. This patch requires Node.js 24 or newer and a fresh `npm ci`. There is no Part 2 migration.

From the repo root, run `npm test`, `npm run typecheck`, and `npm run build`. Restart the worker on the new code and keep its Redis and Supabase configuration pointed at development. Stop any Part 1 workers on that same queue before uploading or requeueing PDFs. For the keyless test, start the worker with `LLM_API_KEY= npm run dev:worker`.

1. Upload a small non-sensitive PDF with selectable text using the [Part 1 upload commands](pdf-upload.md#upload-and-check). The upload returns the item, and the worker should change it to `ready`. Confirm that `GET /items` returns non-empty `extracted_text` for that item. With the test worker's empty LLM key, `summary` is null and `tags` is an empty array.
2. Upload a visually blank document. Confirm that the item becomes `failed`, its original remains in the private bucket, and the log identifies the lack of extractable text. Follow the [OCR smoke test](pdf-ocr.md) for scanned and mixed PDFs.
3. Reprocess one Part 1 item with a confirmed object and null text:

   ```sh
   npm run requeue:pdf --workspace=backend -- <item-id>
   ```

   The command can move a legacy `ready` PDF to `processing` before enqueueing. If Redis delivery is unconfirmed, run the same command after Redis recovers. Once text is saved and the item is `ready`, repeating the command leaves it alone.
