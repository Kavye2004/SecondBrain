# Image upload and local OCR

Use authenticated `POST /items/image` with one multipart file field named `file`. This release accepts still PNG and grayscale or RGB JPEG files. The filename extension, declared media type and actual header must agree. The maximum upload size is 6 MiB, with a 20-megapixel budget and a limit of 8192 pixels per side. The worker verifies that the stored object matches its expected byte length and runs local English Tesseract OCR with a 12-second deadline.

A `201` response means capture succeeded. The database stores the original filename as the title and the private object key under `<user-id>/<item-id>.png` or `<user-id>/<item-id>.jpg`. `GET /items` lists the item for its owner. After OCR, `extracted_text` contains the recognized text, or an empty string for a successfully decoded image with no recognizable text. Both outcomes become `ready`. An OCR or decode failure can mark the item `failed` while leaving its original in private Storage. Optional LLM enrichment is skipped when the key is empty or OCR produced no text.

## Development setup

1. Confirm that the development project has migrations 0001 and 0002. Review and apply `database/migrations/0003_image_upload.sql` in the development project before testing the new route. It widens the PDF-only metadata check to include image rows and owner-scoped image paths.
2. Create a private Supabase Storage bucket named `secondbrain-images`, with a file-size limit of 6,291,456 bytes and allowed MIME types `image/png` and `image/jpeg`. Keep client access restricted. The server and worker use the existing service-role credentials.
3. Confirm `tesseract --list-langs` includes `eng`. Use `PDF_OCR_TESSERACT_PATH` if your worker does not find Tesseract on PATH.
4. Run `npm test`, `npm run typecheck` and `npm run build`. Stop any old worker consuming the same Redis queue, then start the updated worker with `LLM_API_KEY= npm run start --workspace=worker` for the no-key test. Start the updated API on localhost using the same approach as the PDF smoke test.

## Live smoke test

Sign in as your development test user and keep its access token in the local shell. From Bash, upload the provided PNG sample:

```bash
curl -sS -i \
  -H @<(printf 'Authorization: Bearer %s\n' "$SB_ACCESS_TOKEN") \
  -F "file=@$HOME/Downloads/SecondBrain-Image-OCR/samples/image-ocr-smoke.png;type=image/png" \
  http://127.0.0.1:4000/items/image
```

Expect `201`. Poll authenticated `GET /items` for the returned ID and verify the item reaches `ready` and that `extracted_text` includes `SecondBrain image OCR sample`. The archive also includes the same fixture in JPEG. Use `image/jpeg` for that file.

For an unconfirmed queue delivery, run `npm run requeue:image --workspace=backend -- <item-id>` after Redis recovers. It verifies the existing stored image and reuses the item’s deterministic queue ID.
