import type { ProcessItemJobData } from "@second-brain/shared";

import { itemsRepository, type ItemsRepository } from "../../db/items.js";
import { downloadStoredFile } from "../../db/pdf-storage.js";
import { OcrError, recognizeImage } from "../../extraction/local-ocr.js";
import { MAX_PDF_BYTES, MAX_PDF_TEXT_LENGTH } from "../../extraction/pdf-limits.js";

const IMAGE_BUCKET = "secondbrain-images";

export async function extractImageText(
  job: ProcessItemJobData,
  repo: Pick<ItemsRepository, "getItem" | "updateItemExtraction"> = itemsRepository,
  download = downloadStoredFile,
  recognize = recognizeImage,
): Promise<void> {
  const { data: item, error } = await repo.getItem(job.itemId, job.userId);
  if (error || !item || item.user_id !== job.userId) {
    throw new Error("Could not load the owner-scoped item.");
  }
  if (item.source_type !== "image" || item.extracted_text !== null) return;

  const path = item.raw_file_ref;
  const prefix = `${item.user_id}/${item.id}`;
  const size = item.file_size_bytes;
  if ((path !== prefix + ".png" && path !== prefix + ".jpg") ||
      typeof size !== "number" || !Number.isInteger(size) || size <= 0 || size > MAX_PDF_BYTES) {
    throw new OcrError("Image upload metadata is invalid or unconfirmed.");
  }

  const text = await recognize(await download(IMAGE_BUCKET, path, size, "Image"), 150);
  if (text.length > MAX_PDF_TEXT_LENGTH) throw new OcrError("Image exceeds the extracted text limit.");

  // An image without recognizable text is still a usable captured item.
  const saved = await repo.updateItemExtraction(job.itemId, {
    title: item.title,
    extracted_text: text,
  }, job.userId, true);
  if (saved.error) throw new Error("Could not save extracted image text.");
  if (!saved.data) {
    const current = await repo.getItem(job.itemId, job.userId);
    if (current.error || !current.data || current.data.extracted_text === null) {
      throw new Error("Could not save extracted image text.");
    }
  }
}
