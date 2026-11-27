import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";

import { MAX_PDF_BYTES, MAX_PDF_TEXT_LENGTH } from "./pdf-limits.js";

const PARSE_TIMEOUT_MS = 20_000;
const OCR_TIMEOUT_MS = 120_000;

export class PdfContentError extends Error {}

export async function extractPdfText(bytes: Uint8Array): Promise<string> {
  if (bytes.length === 0 || bytes.length > MAX_PDF_BYTES) throw new Error("Invalid PDF input size.");
  const fromSource = import.meta.url.endsWith(".ts");
  const entry = fileURLToPath(new URL(fromSource ? "./pdf-parser.ts" : "./pdf-parser.js", import.meta.url));
  return new Promise((resolve, reject) => {
    const start = performance.now();
    const processGroup = process.platform !== "win32";
    const child = fork(entry, {
      // The separate POSIX process group lets the deadline stop both PDF.js and Tesseract.
      detached: processGroup,
      env: {
        PATH: process.env.PATH,
        PDF_OCR_TESSERACT_PATH: process.env.PDF_OCR_TESSERACT_PATH,
      },
      execArgv: ["--max-old-space-size=192", ...(fromSource ? ["--import=tsx"] : [])],
      serialization: "advanced",
      stdio: ["ignore", "ignore", "ignore", "ipc"],
    });

    let ocr = false;
    let settled = false;
    let timer: ReturnType<typeof setTimeout>;
    const finish = (error?: Error, text?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (processGroup && child.pid) {
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch (signalError) {
          if ((signalError as NodeJS.ErrnoException).code !== "ESRCH") child.kill("SIGKILL");
        }
      } else {
        child.kill("SIGKILL");
      }
      if (error) reject(error);
      else resolve(text ?? "");
    };
    const onTimeout = () => finish(new PdfContentError(ocr
      ? "PDF OCR exceeded its document time limit."
      : "PDF text extraction timed out."));

    timer = setTimeout(onTimeout, PARSE_TIMEOUT_MS);
    child.on("message", (message: { phase?: unknown; text?: unknown; error?: unknown; terminal?: unknown }) => {
      if (settled) return;
      if (message?.phase === "ocr") {
        if (!ocr) {
          ocr = true;
          clearTimeout(timer);
          timer = setTimeout(onTimeout, Math.max(0, OCR_TIMEOUT_MS - (performance.now() - start)));
        }
        return;
      }
      if (typeof message?.text === "string" && message.text.trim() && message.text.length <= MAX_PDF_TEXT_LENGTH) {
        finish(undefined, message.text);
      } else {
        const detail = typeof message?.error === "string" ? message.error : "Invalid PDF parser result.";
        finish(message?.terminal === true ? new PdfContentError(detail) : new Error(detail));
      }
    });
    child.once("error", () => finish(new Error("Could not start the PDF parser.")));
    child.once("exit", () => finish(new Error("PDF parser exited without a result.")));
    child.send(bytes, error => {
      if (error) finish(new Error("Could not send the PDF to the parser."));
    });
  });
}
