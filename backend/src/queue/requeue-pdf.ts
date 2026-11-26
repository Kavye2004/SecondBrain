import { PDF_BUCKET } from "../db/pdf-upload.js";
import { closeItemProcessingQueue, requeuePdfJob } from "./item-processing.js";

async function main() {
  const itemId = process.argv[2];
  if (!itemId || !/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(itemId)) {
    throw new Error("Usage: npm run requeue:pdf -w backend -- <item UUID>");
  }

  const { supabase } = await import("../db/supabase.js");
  const { data: item, error } = await supabase.from("item")
    .select("id,user_id,raw_file_ref,file_size_bytes,status,extracted_text")
    .eq("id", itemId).eq("source_type", "pdf").single();
  if (error) throw error;
  if (item.status === "ready" && item.extracted_text !== null) {
    console.info("The PDF is already ready.");
    return;
  }

  const expectedPath = `${item.user_id}/${item.id}.pdf`;
  if (!item.user_id || item.raw_file_ref !== expectedPath || !item.file_size_bytes) {
    throw new Error("The PDF upload is unconfirmed. Inspect the reservation and Storage before retrying.");
  }
  const { data: object, error: objectError } =
    await supabase.storage.from(PDF_BUCKET).info(expectedPath);
  if (objectError || object?.size !== item.file_size_bytes) {
    throw new Error("Could not verify the stored PDF and its expected size.");
  }

  // A ready row with null text was stored by the Part 1 worker.
  if (item.status === "ready") {
    const { data: updated, error: updateError } = await supabase.from("item")
      .update({ status: "processing" })
      .eq("id", item.id).eq("user_id", item.user_id).eq("source_type", "pdf")
      .eq("status", "ready").is("extracted_text", null)
      .select("id").maybeSingle();
    if (updateError) throw updateError;
    if (!updated) throw new Error("The PDF changed during recovery. Check its current status.");
  }

  const timeout = AbortSignal.timeout(5_000);
  const result = await Promise.race([
    requeuePdfJob({ itemId: item.id, userId: item.user_id }),
    new Promise<never>((_resolve, reject) => {
      timeout.addEventListener("abort", () => reject(new Error("Redis did not confirm the request.")), { once: true });
    }),
  ]);
  console.info(result);
}

try {
  await main();
} catch (error) {
  console.error("Could not requeue PDF:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await closeItemProcessingQueue();
}
