import { randomUUID } from "node:crypto";
import type { Item } from "@second-brain/shared";

import { pdfCaptureRepository, pdfStorage, type PdfCaptureRepository, type PdfStorage } from "../db/pdf-upload.js";
import { itemProcessingQueue, type ItemProcessingQueue } from "../queue/item-processing.js";

export interface PdfUpload {
  filename: string;
  bytes: Buffer;
}

export type PdfCaptureResult =
  | { ok: true; item: Item; enqueueError?: string }
  | { ok: false; stage: "database" | "storage"; itemId: string; diagnostics: string[] };

const errorMessage = (error: unknown) => error instanceof Error ? error.message : String(error);

export async function capturePdf(
  upload: PdfUpload,
  userId: string,
  repo: PdfCaptureRepository = pdfCaptureRepository,
  storage: PdfStorage = pdfStorage,
  queue: ItemProcessingQueue = itemProcessingQueue,
): Promise<PdfCaptureResult> {
  return captureFile(upload, userId, "pdf", "pdf", repo, storage, queue);
}

export async function captureFile(
  upload: PdfUpload,
  userId: string,
  sourceType: "pdf" | "image" | "audio" | "video",
  extension: "pdf" | "png" | "jpg" | "wav" | "m4a" | "mp4" | "mov",
  repo: PdfCaptureRepository,
  storage: PdfStorage,
  queue: ItemProcessingQueue = itemProcessingQueue,
): Promise<PdfCaptureResult> {
  const itemId = randomUUID();
  const path = `${userId}/${itemId}.${extension}`;

  // Reserve a row first so any object can be traced to its owner and item,
  // even if the upload succeeds just as the API loses its connection.
  try {
    await repo.reserve(itemId, userId, upload.filename, upload.bytes.length);
  } catch (error) {
    return { ok: false, stage: "database", itemId, diagnostics: [errorMessage(error)] };
  }

  try {
    await storage.upload(path, upload.bytes);
  } catch (error) {
    const diagnostics = [errorMessage(error)];
    try {
      await repo.markUploadFailed(itemId, userId);
      try {
        await storage.remove(path);
      } catch (cleanupError) {
        diagnostics.push(`Storage cleanup: ${errorMessage(cleanupError)}`);
      }
    } catch (updateError) {
      // A failed transition might leave a reservation that an operator can
      // recover. Never remove the object unless the failed state was confirmed.
      diagnostics.push(`Failed to record upload failure: ${errorMessage(updateError)}`);
    }
    return { ok: false, stage: "storage", itemId, diagnostics };
  }

  let item: Item;
  try {
    const confirmed = await repo.confirmUpload(itemId, userId, path);
    if (confirmed.error || !confirmed.data) {
      throw new Error(confirmed.error ?? "Upload confirmation returned no item.");
    }
    item = confirmed.data;
  } catch (error) {
    // The DB write may have committed despite a lost response. Preserve the
    // private object and use the reservation to recover it.
    return { ok: false, stage: "database", itemId, diagnostics: [errorMessage(error)] };
  }

  try {
    await enqueueFile(queue, itemId, userId, sourceType);
    return { ok: true, item };
  } catch (error) {
    return { ok: true, item, enqueueError: errorMessage(error) };
  }
}

async function enqueueFile(
  queue: ItemProcessingQueue, itemId: string, userId: string, sourceType: "pdf" | "image" | "audio" | "video",
) {
  let deadline: ReturnType<typeof setTimeout> | undefined;
  try {
    const deadlineExceeded = new Promise<never>((_resolve, reject) => {
      deadline = setTimeout(() => reject(new Error("Queue acknowledgement timed out.")), 5_000);
    });
    const result = await Promise.race([
      queue.enqueueProcessItem({ itemId, userId }, `${sourceType}-${itemId}`),
      deadlineExceeded,
    ]);
    if (!result.ok) throw new Error(result.error ?? "Queue rejected the job.");
  } finally {
    clearTimeout(deadline);
  }
}
