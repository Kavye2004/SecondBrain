import { spawn } from "node:child_process";

import { MAX_PDF_TEXT_LENGTH } from "./pdf-limits.js";

const OCR_TIMEOUT_MS = 12_000;

export class OcrError extends Error {}

export function recognizeImage(image: Uint8Array, dpi: number): Promise<string> {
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
      reject(new OcrError("Tesseract timed out on an image."));
    }, OCR_TIMEOUT_MS);

    // An early CLI failure can close stdin before all pixels are written.
    child.stdin.on("error", () => {});
    child.stdout.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_PDF_TEXT_LENGTH * 4) {
        child.kill("SIGKILL");
        reject(new OcrError("OCR exceeds the extracted text limit."));
      } else {
        output.push(chunk);
      }
    });
    child.once("error", (error: NodeJS.ErrnoException) => {
      clearTimeout(timeout);
      reject(new OcrError(error.code === "ENOENT"
        ? "Tesseract is required for local OCR. Install Tesseract with English language data (eng)."
        : "Could not start Tesseract for OCR."));
    });
    child.once("close", (code) => {
      clearTimeout(timeout);
      if (code !== 0) {
        reject(new OcrError("Tesseract could not read the image or the English language data. Check that English language data (eng) is installed."));
        return;
      }
      resolve(Buffer.concat(output).toString("utf8").replaceAll("\0", "").trim());
    });
    child.stdin.end(image);
  });
}
