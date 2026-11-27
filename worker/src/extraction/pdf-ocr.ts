import { spawn } from "node:child_process";
import type { PDFPageProxy } from "pdfjs-dist";

import { MAX_PDF_TEXT_LENGTH } from "./pdf-limits.js";

const MAX_RENDER_PIXELS = 6_000_000;
const MAX_RENDER_SIDE = 4096;
const TARGET_DPI = 220;
const OCR_TIMEOUT_MS = 12_000;

type OcrCanvas = {
  canvas: { toBuffer(mime: "image/png"): Buffer };
  context: NonNullable<Parameters<PDFPageProxy["render"]>[0]["canvasContext"]>;
};

type OcrCanvasFactory = {
  create(width: number, height: number): OcrCanvas;
  destroy(canvas: OcrCanvas): void;
};

export class PdfOcrError extends Error {}

export async function ocrPdfPage(page: PDFPageProxy, canvasFactory: object): Promise<string> {
  const { width, height } = page.getViewport({ scale: 1 });
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    throw new PdfOcrError("PDF page has invalid dimensions for OCR.");
  }

  const scale = Math.min(
    TARGET_DPI / 72,
    (MAX_RENDER_SIDE - 1) / width,
    (MAX_RENDER_SIDE - 1) / height,
    Math.sqrt((MAX_RENDER_PIXELS - 2 * MAX_RENDER_SIDE - 1) / (width * height)),
  );
  const viewport = page.getViewport({ scale });
  const pixelWidth = Math.ceil(viewport.width);
  const pixelHeight = Math.ceil(viewport.height);
  if (pixelWidth < 1 || pixelHeight < 1 || pixelWidth * pixelHeight > MAX_RENDER_PIXELS ||
      pixelWidth > MAX_RENDER_SIDE || pixelHeight > MAX_RENDER_SIDE) {
    throw new PdfOcrError("PDF page exceeds the OCR render limit.");
  }

  // PDF.js supplies a Node canvas factory backed by its optional native canvas package.
  const factory = canvasFactory as OcrCanvasFactory;
  const canvas = factory.create(pixelWidth, pixelHeight);
  try {
    await page.render({
      canvas: null,
      canvasContext: canvas.context,
      viewport,
      background: "#ffffff",
    }).promise;

    const rgba = canvas.context.getImageData(0, 0, pixelWidth, pixelHeight).data;
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i] < 245 || rgba[i + 1] < 245 || rgba[i + 2] < 245) {
        return await recognizePage(canvas.canvas.toBuffer("image/png"), Math.max(1, Math.round(scale * 72)));
      }
    }
    return "";
  } finally {
    factory.destroy(canvas);
  }
}

function recognizePage(png: Buffer, dpi: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const executable = process.env.PDF_OCR_TESSERACT_PATH || "tesseract";
    const child = spawn(executable, ["stdin", "stdout", "-l", "eng", "--psm", "3", "--dpi", String(dpi)], {
      env: { PATH: process.env.PATH, OMP_THREAD_LIMIT: "1" },
      stdio: ["pipe", "pipe", "ignore"],
      shell: false,
    });
    const output: Buffer[] = [];
    let size = 0;

    const timeout = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new PdfOcrError("Tesseract timed out on a PDF page."));
    }, OCR_TIMEOUT_MS);

    // An early CLI failure can close stdin before all pixels are written.
    child.stdin.on("error", () => {});
    child.stdout.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_PDF_TEXT_LENGTH * 4) {
        child.kill("SIGKILL");
        reject(new PdfOcrError("PDF exceeds the extracted text limit."));
      } else {
        output.push(chunk);
      }
    });
    child.once("error", (error: NodeJS.ErrnoException) => {
      clearTimeout(timeout);
      reject(new PdfOcrError(error.code === "ENOENT"
        ? "Tesseract is required for scanned PDF pages. Install Tesseract with English language data (eng)."
        : "Could not start Tesseract for PDF OCR."));
    });
    child.once("close", (code) => {
      clearTimeout(timeout);
      if (code !== 0) {
        reject(new PdfOcrError("Tesseract could not read the page. Check that English language data (eng) is installed."));
        return;
      }
      resolve(Buffer.concat(output).toString("utf8").replaceAll("\0", "").trim());
    });
    child.stdin.end(png);
  });
}
