import { MAX_PDF_BYTES } from "../extraction/pdf-limits.js";

const PDF_BUCKET = "secondbrain-pdfs";
const DOWNLOAD_TIMEOUT_MS = 15_000;

export async function downloadPdf(path: string, expectedSize: number): Promise<Uint8Array> {
  return downloadStoredFile(PDF_BUCKET, path, expectedSize, "PDF");
}

export async function downloadStoredFile(
  bucket: string, path: string, expectedSize: number, label: "PDF" | "Image" | "Audio" | "Video",
): Promise<Uint8Array> {
  if (!Number.isInteger(expectedSize) || expectedSize <= 0 || expectedSize > (label === "Video" ? 16 * 1024 * 1024 : MAX_PDF_BYTES)) {
    throw new Error(`${label} has invalid stored size metadata.`);
  }

  const { supabase } = await import("./supabase.js");
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, label === "Video" ? 60000 : DOWNLOAD_TIMEOUT_MS);
  try {
    const { data, error } = await supabase.storage.from(bucket)
      .download(path, {}, { signal: controller.signal })
      .asStream();
    if (error || !data) {
      throw new Error(`Could not download the ${label.toLowerCase()} from private Storage.`);
    }

    const reader = data.getReader();
    const bytes = new Uint8Array(expectedSize);
    let size = 0;
    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        if (size + chunk.value.byteLength > expectedSize) throw new Error(`${label} size does not match its stored metadata.`);
        bytes.set(chunk.value, size);
        size += chunk.value.byteLength;
      }
    } finally {
      // Abort the fetch on early exit before releasing the stream reader.
      controller.abort();
      reader.releaseLock();
    }
    if (size !== expectedSize) throw new Error(`${label} size does not match its stored metadata.`);
    return bytes;
  } catch (error) {
    if (timedOut) throw new Error(`${label} download timed out.`);
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
