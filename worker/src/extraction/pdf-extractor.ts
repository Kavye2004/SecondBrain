import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";

import { MAX_PDF_BYTES, MAX_PDF_TEXT_LENGTH } from "./pdf-limits.js";

const PARSE_TIMEOUT_MS = 20_000;

export class PdfContentError extends Error {}

export async function extractPdfText(bytes: Uint8Array): Promise<string> {
  if (bytes.length === 0 || bytes.length > MAX_PDF_BYTES) throw new Error("Invalid PDF input size.");
  const fromSource = import.meta.url.endsWith(".ts");
  const entry = fileURLToPath(new URL(fromSource ? "./pdf-parser.ts" : "./pdf-parser.js", import.meta.url));
  return new Promise((resolve, reject) => {
    const child = fork(entry, {
      // Separate process so blocking PDF parsing can't stop the BullMQ lock renewal.
      env: {},
      execArgv: ["--max-old-space-size=192", ...(fromSource ? ["--import=tsx"] : [])],
      serialization: "advanced",
      stdio: ["ignore", "ignore", "ignore", "ipc"],
    });

    const timeout = setTimeout(() => {
      child.kill("SIGKILL");
      reject(new Error("PDF text extraction timed out."));
    }, PARSE_TIMEOUT_MS);

    child.once("message", (message: { text?: unknown; error?: unknown; terminal?: unknown }) => {
      clearTimeout(timeout);
      child.kill("SIGKILL");
      if (typeof message?.text === "string" && message.text.trim() && message.text.length <= MAX_PDF_TEXT_LENGTH) {
        resolve(message.text);
      } else {
        const detail = typeof message?.error === "string" ? message.error : "Invalid PDF parser result.";
        reject(message?.terminal === true ? new PdfContentError(detail) : new Error(detail));
      }
    });
    child.once("error", () => {
      clearTimeout(timeout);
      child.kill("SIGKILL");
      reject(new Error("Could not start the PDF parser."));
    });
    child.once("exit", () => {
      clearTimeout(timeout);
      reject(new Error("PDF parser exited without a result."));
    });
    child.send(bytes, error => {
      if (error) {
        clearTimeout(timeout);
        child.kill("SIGKILL");
        reject(new Error("Could not send the PDF to the parser."));
      }
    });
  });
}
