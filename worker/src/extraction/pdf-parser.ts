import { createRequire } from "node:module";
import { dirname, join, sep } from "node:path";
import { getDocument, InvalidPDFException, PasswordException, VerbosityLevel } from "pdfjs-dist/legacy/build/pdf.mjs";

import { MAX_PDF_BYTES, MAX_PDF_PAGES, MAX_PDF_TEXT_LENGTH } from "./pdf-limits.js";

class PdfContentError extends Error {}

async function parsePdf(bytes: Uint8Array): Promise<string> {
  const pdfjsDir = dirname(createRequire(import.meta.url).resolve("pdfjs-dist/package.json"));
  const loading = getDocument({
    data: bytes,
    cMapUrl: join(pdfjsDir, "cmaps") + sep,
    standardFontDataUrl: join(pdfjsDir, "standard_fonts") + sep,
    useWorkerFetch: false,
    useWasm: false,
    disableFontFace: true,
    useSystemFonts: false,
    enableXfa: false,
    stopAtErrors: true,
    verbosity: VerbosityLevel.ERRORS,
  });

  try {
    const document = await loading.promise;
    if (document.numPages > MAX_PDF_PAGES) {
      throw new PdfContentError(`PDF exceeds the ${MAX_PDF_PAGES}-page extraction limit.`);
    }

    const pages: string[] = [];
    let length = 0;
    for (let number = 1; number <= document.numPages; number++) {
      const page = await document.getPage(number);
      const reader = page.streamTextContent().getReader();
      const parts: string[] = [];
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;
          for (const item of chunk.value.items) {
            if (!("str" in item)) continue;
            const text = item.str.replaceAll("\0", "");
            length += text.length + Number(item.hasEOL);
            if (length > MAX_PDF_TEXT_LENGTH) {
              throw new PdfContentError("PDF exceeds the extracted text limit.");
            }
            parts.push(text);
            if (item.hasEOL) parts.push("\n");
          }
        }
      } finally {
        await reader.cancel().catch(() => {});
        reader.releaseLock();
        page.cleanup();
      }
      const text = parts.join("").replace(/[ \t]+$/gm, "").trim();
      if (text) pages.push(text);
    }

    const text = pages.join("\n\n");
    if (!text) throw new PdfContentError("PDF has no extractable text. It may require OCR.");
    if (text.length > MAX_PDF_TEXT_LENGTH) throw new PdfContentError("PDF exceeds the extracted text limit.");
    return text;
  } finally {
    await loading.destroy();
  }
}

process.once("disconnect", () => process.exit(1));
process.once("message", async (bytes: unknown) => {
  try {
    if (!(bytes instanceof Uint8Array) || bytes.length === 0 || bytes.length > MAX_PDF_BYTES) {
      throw new PdfContentError("Invalid PDF input size.");
    }
    // PDF.js takes ownership of a plain Uint8Array.
    process.send?.({ text: await parsePdf(Uint8Array.from(bytes)) });
  } catch (error) {
    const message = error instanceof PasswordException
      ? "Password-protected PDFs are not supported."
      : error instanceof PdfContentError
        ? error.message
        : "The uploaded PDF could not be parsed.";
    const terminal = error instanceof PdfContentError ||
      error instanceof PasswordException || error instanceof InvalidPDFException;
    process.send?.({ error: message, terminal });
  }
});
