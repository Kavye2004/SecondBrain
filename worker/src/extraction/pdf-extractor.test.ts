import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";

import { extractPdfText, PdfContentError } from "./pdf-extractor.js";
import { makeTextPdf, passwordPdf } from "./pdf-fixture.js";
import { MAX_PDF_BYTES, MAX_PDF_OCR_PAGES, MAX_PDF_PAGES } from "./pdf-limits.js";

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

const installedLanguages = spawnSync(process.env.PDF_OCR_TESSERACT_PATH || "tesseract", ["--list-langs"], {
  encoding: "utf8",
  timeout: 3000,
});
const hasEnglishOcr = installedLanguages.status === 0 && /^eng$/m.test(installedLanguages.stdout);

test("recognizes an image-only PDF using local Tesseract", { skip: !hasEnglishOcr }, async () => {
  const text = await extractPdfText(makeTextPdf([{ image: "Scanned page text" }]));
  assert.match(text, /Scanned page text/i);
});

test("keeps embedded and recognized text in order in a mixed PDF", { skip: !hasEnglishOcr }, async () => {
  const text = await extractPdfText(makeTextPdf([
    "First embedded page.", { image: "Scanned middle page" }, "", "Last embedded page.",
  ]));
  assert.match(text, /^First embedded page\.\s+Scanned middle page\s+Last embedded page\.$/i);
});

test("reports missing Tesseract for a scan and leaves embedded text extraction usable", async () => {
  const command = process.env.PDF_OCR_TESSERACT_PATH;
  process.env.PDF_OCR_TESSERACT_PATH = "/nonexistent/secondbrain/tesseract";
  try {
    assert.equal(await extractPdfText(makeTextPdf(["Text", ""])), "Text");
    await assert.rejects(extractPdfText(makeTextPdf([{ image: "Scanned page text" }])), /Install Tesseract/);
  } finally {
    if (command === undefined) delete process.env.PDF_OCR_TESSERACT_PATH;
    else process.env.PDF_OCR_TESSERACT_PATH = command;
  }
});


test("rejects a document exceeding the OCR fallback page budget", async () => {
  await assert.rejects(
    extractPdfText(makeTextPdf(Array<string>(MAX_PDF_OCR_PAGES + 1).fill(""))),
    /OCR fallback limit/,
  );
});
