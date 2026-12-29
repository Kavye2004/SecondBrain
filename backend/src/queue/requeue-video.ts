import { closeItemProcessingQueue, requeueUploadJob } from "./item-processing.js";

async function main() {
  const id = process.argv[2];
  if (!id || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(id)) {
    throw new Error("Usage: npm run requeue:video -w backend -- <item UUID>");
  }

  const { supabase } = await import("../db/supabase.js");
  const { data: item, error } = await supabase.from("item")
    .select("id,user_id,raw_file_ref,file_size_bytes,status")
    .eq("id", id).eq("source_type", "video").single();
  if (error) throw error;
  if (item.status === "ready") {
    console.info("The video is already ready.");
    return;
  }
  const prefix = `${item.user_id}/${item.id}`;
  if (!item.user_id || !item.file_size_bytes ||
      (item.raw_file_ref !== prefix + ".mp4" && item.raw_file_ref !== prefix + ".mov")) {
    throw new Error("The video upload is unconfirmed. Inspect its reservation and Storage.");
  }
  const { data: object, error: objectError } = await supabase.storage.from("secondbrain-videos").info(item.raw_file_ref);
  if (objectError || object?.size !== item.file_size_bytes) throw new Error("Could not verify the stored video.");

  const signal = AbortSignal.timeout(5_000);
  const result = await Promise.race([
    requeueUploadJob({ itemId: item.id, userId: item.user_id }, "video"),
    new Promise<never>((_resolve, reject) => {
      signal.addEventListener("abort", () => reject(new Error("Redis did not confirm the request.")), { once: true });
    }),
  ]);
  console.info(result);
}

try {
  await main();
} catch (error) {
  console.error("Could not requeue video:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await closeItemProcessingQueue();
}
