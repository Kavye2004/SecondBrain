import type { ProcessItemJobData } from "@second-brain/shared";
import { itemsRepository, type ItemsRepository } from "../../db/items.js";
import { downloadStoredFile } from "../../db/pdf-storage.js";
import { AudioContentError, transcribeAudio, transcribeVideo } from "../../extraction/local-transcription.js";

const AUDIO_BUCKET = "secondbrain-audio";
const MAX_AUDIO_BYTES = 1024 * 1024;

export async function extractAudioText(
  job: ProcessItemJobData,
  repo: Pick<ItemsRepository, "getItem" | "updateItemExtraction"> = itemsRepository,
  download = downloadStoredFile,
  transcribe = transcribeAudio,
  video = transcribeVideo,
): Promise<void> {
  const { data: item, error } = await repo.getItem(job.itemId, job.userId);
  if (error || !item || item.user_id !== job.userId) {
    throw new Error("Could not load the owner-scoped item.");
  }

  const size = item.file_size_bytes;
  if (item.extracted_text !== null || size == null) return;
  if (item.source_type !== "audio" && item.source_type !== "video") return;

  const path = item.raw_file_ref;
  const prefix = `${job.userId}/${job.itemId}`;
  const result = await (async () => {
    if (item.source_type === "video") {
      if ((path !== prefix + ".mp4" && path !== prefix + ".mov") ||
          !Number.isInteger(size) || size < 1 || size > 16 * 1024 * 1024)
        throw new AudioContentError("Video upload metadata is invalid or unconfirmed.");
      return video(await download("secondbrain-videos", path, size, "Video"));
    }
    if ((path !== prefix + ".wav" && path !== prefix + ".m4a") ||
        !Number.isInteger(size) || size < 1 || size > MAX_AUDIO_BYTES) {
      throw new AudioContentError("Audio upload metadata is invalid or unconfirmed.");
    }

    const text = await transcribe(await download(AUDIO_BUCKET, path, size, "Audio"),
      path.endsWith(".m4a") ? "m4a" : "wav");
    return { extracted_text: text };
  })();
  const saved = await repo.updateItemExtraction(job.itemId, {
    title: item.title,
    ...result,
  }, job.userId, true);
  if (saved.error) throw new Error("Could not save the transcript.");
  if (!saved.data) {
    const current = await repo.getItem(job.itemId, job.userId);
    if (current.error || !current.data?.extracted_text) {
      throw new Error("Could not save the transcript.");
    }
  }
}
