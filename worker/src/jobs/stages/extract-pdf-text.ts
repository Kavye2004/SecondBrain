import type { ProcessItemJobData } from "@second-brain/shared";

import { itemsRepository, type ItemsRepository } from "../../db/items.js";
import { downloadPdf } from "../../db/pdf-storage.js";
import { extractPdfText as parsePdf } from "../../extraction/pdf-extractor.js";
import { MAX_PDF_BYTES } from "../../extraction/pdf-limits.js";

export async function extractPdfText(
  job: ProcessItemJobData,
  repo: Pick<ItemsRepository, "getItem" | "updateItemExtraction"> = itemsRepository,
  download = downloadPdf,
  extract = parsePdf,
): Promise<void> {
  const { data: item, error } = await repo.getItem(job.itemId, job.userId);
  if (error || !item || item.user_id !== job.userId) throw new Error("Could not load the owner-scoped item.");
  if (item.source_type !== "pdf" || item.extracted_text !== null) return;

  const path = `${item.user_id}/${item.id}.pdf`;
  const size = item.file_size_bytes;
  if (item.raw_file_ref !== path || typeof size !== "number" ||
      !Number.isInteger(size) || size <= 0 || size > MAX_PDF_BYTES) {
    throw new Error("PDF upload metadata is invalid or unconfirmed.");
  }

  const text = await extract(await download(path, size));
  const saved = await repo.updateItemExtraction(job.itemId, {
    title: item.title,
    extracted_text: text,
  }, job.userId, true);
  if (saved.error) throw new Error("Could not save extracted PDF text.");
  if (!saved.data) {
    const current = await repo.getItem(job.itemId, job.userId);
    if (current.error || !current.data?.extracted_text?.trim()) {
      throw new Error("Could not save extracted PDF text.");
    }
  }
}
