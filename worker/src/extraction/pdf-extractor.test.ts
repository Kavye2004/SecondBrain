import assert from "node:assert/strict";
import { test } from "node:test";

import { extractPdfText, PdfContentError } from "./pdf-extractor.js";
import { makeTextPdf, passwordPdf } from "./pdf-fixture.js";
import { MAX_PDF_BYTES, MAX_PDF_PAGES } from "./pdf-limits.js";

test("extracts real PDF text in page order and skips blank pages", async () => {
  const text = await extractPdfText(makeTextPdf(["First page.", "", "Second page."]));
  assert.equal(text, "First page.\n\nSecond page.");
});

test("reports malformed and textless documents without returning empty text", async () => {
  await assert.rejects(extractPdfText(Buffer.from("%PDF-1.7\ninvalid")), /could not be parsed/);
  await assert.rejects(extractPdfText(makeTextPdf([""])), /no extractable text/);
});

test("enforces the input size and page limits", async () => {
  await assert.rejects(extractPdfText(Buffer.alloc(MAX_PDF_BYTES + 1)), /input size/);
  await assert.rejects(extractPdfText(makeTextPdf(Array(MAX_PDF_PAGES + 1).fill(""))), /200-page/);
});


test("rejects password-protected PDFs as a terminal document error", async () => {
  await assert.rejects(extractPdfText(passwordPdf), error =>
    error instanceof PdfContentError && /password-protected/i.test(error.message));
});
