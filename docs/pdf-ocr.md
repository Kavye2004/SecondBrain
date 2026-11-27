# OCR for scanned PDFs, Part 3

The worker reads each PDF page in order. On a page with embedded text it uses that text. Otherwise it renders the page with PDF.js, skips an effectively white page, or sends the image through a pipe to local Tesseract. The worker saves the combined text in the existing `extracted_text` field. A successful scan follows the same status and optional enrichment flow as a text PDF.

The first release uses English recognition. OCR quality depends on scan clarity and orientation. A scanned image on the same page as embedded text, such as a footer, does not trigger fallback. Mixed documents uploaded before Part 3 with text already saved can be tested by uploading a fresh copy. A PDF with no recognized text is marked `failed` and its original remains in private Storage.

## macOS setup

Install Tesseract on the machine running the worker and check that it lists English:

```sh
brew install tesseract
tesseract --list-langs
```

The output should include `eng`. The worker finds `tesseract` on its executable search path. If it runs under a different path, set `PDF_OCR_TESSERACT_PATH` to the absolute executable path in the worker's environment. An image-only page requiring OCR reports an actionable error if the executable or language data is unavailable. The existing PDF.js installation provides the native canvas used to render images. Part 3 uses the existing database schema.

## Development smoke test

From the repository root, run `npm test`, `npm run typecheck`, and `npm run build` after applying the patch. The two real OCR tests require Tesseract and `eng` and report their skip status when either is missing.

You can create a mixed PDF fixture with an embedded first page and a JPEG-only second page:

```sh
node --input-type=module -e '
import { writeFileSync } from "node:fs";
import { makeTextPdf } from "./worker/dist/extraction/pdf-fixture.js";
writeFileSync(process.env.HOME + "/Downloads/secondbrain-ocr-smoke.pdf",
  makeTextPdf(["Embedded first page.", { image: "Scanned middle page" }]),
  { flag: "wx" });
'
```

Restart the worker on the new build with `LLM_API_KEY= npm run start --workspace=worker`, keeping development Supabase and Redis configured. Upload the fixture using the [PDF upload test](pdf-upload.md#upload-and-check). Confirm the item reaches `ready` and contains both phrases in order. To reprocess a previously failed scan with its stored object intact, run:

```sh
npm run requeue:pdf --workspace=backend -- <item-id>
```

OCR renders a page at up to 220 DPI, 4096 pixels per side, and 6 million total pixels. Each PDF may have up to 12 pages that need fallback, including blank pages. There is a 12-second Tesseract limit per page and a 120-second document deadline when fallback starts. Part 2's upload, document page count, and combined-text limits still apply. The parser runs separately from the queue worker. Local OCR sends no documents to an OCR provider. If an LLM key is configured, the existing enrichment step can send the extracted text to that provider.
