import type { PDFPageProxy } from "pdfjs-dist";

import { OcrError, recognizeImage } from "./local-ocr.js";

const MAX_RENDER_PIXELS = 6_000_000;
const MAX_RENDER_SIDE = 4096;
const TARGET_DPI = 220;

type OcrCanvas = {
  canvas: { toBuffer(mime: "image/png"): Buffer };
  context: NonNullable<Parameters<PDFPageProxy["render"]>[0]["canvasContext"]>;
};

type OcrCanvasFactory = {
  create(width: number, height: number): OcrCanvas;
  destroy(canvas: OcrCanvas): void;
};

export async function ocrPdfPage(page: PDFPageProxy, canvasFactory: object): Promise<string> {
  const { width, height } = page.getViewport({ scale: 1 });
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) {
    throw new OcrError("PDF page has invalid dimensions for OCR.");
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
    throw new OcrError("PDF page exceeds the OCR render limit.");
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
        return await recognizeImage(canvas.canvas.toBuffer("image/png"), Math.max(1, Math.round(scale * 72)));
      }
    }
    return "";
  } finally {
    factory.destroy(canvas);
  }
}
