import type { Item } from "@second-brain/shared";

import type { DbResult } from "./items.js";

export const PDF_BUCKET = "secondbrain-pdfs";

export interface PdfCaptureRepository {
  reserve(id: string, userId: string, filename: string, size: number): Promise<void>;
  confirmUpload(id: string, userId: string, path: string): Promise<DbResult<Item>>;
  markUploadFailed(id: string, userId: string): Promise<void>;
}

export const pdfCaptureRepository: PdfCaptureRepository = {
  async reserve(id, userId, filename, size) {
    const { supabase } = await import("./supabase.js");
    const { error } = await supabase.from("item").insert({
      id,
      user_id: userId,
      source_type: "pdf",
      title: filename,
      file_size_bytes: size,
    });
    if (error) throw new Error(error.message);
  },

  async confirmUpload(id, userId, path) {
    const { supabase } = await import("./supabase.js");
    const { data, error } = await supabase.from("item")
      .update({ raw_file_ref: path })
      .eq("id", id).eq("user_id", userId).eq("source_type", "pdf")
      .eq("status", "processing").is("raw_file_ref", null)
      .select().single();
    return { data: (data as Item) ?? null, error: error?.message ?? null };
  },

  async markUploadFailed(id, userId) {
    const { supabase } = await import("./supabase.js");
    const { error } = await supabase.from("item")
      .update({ status: "failed" })
      .eq("id", id).eq("user_id", userId).eq("source_type", "pdf")
      .eq("status", "processing").is("raw_file_ref", null)
      .select("id").single();
    if (error) throw new Error(error.message);
  },
};

export interface PdfStorage {
  upload(path: string, bytes: Buffer): Promise<void>;
  remove(path: string): Promise<void>;
}

export const pdfStorage: PdfStorage = {
  async upload(path, bytes) {
    const { supabase } = await import("./supabase.js");
    const { data: bucket, error: bucketError } = await supabase.storage.getBucket(PDF_BUCKET);
    if (bucketError) throw new Error(bucketError.message);
    if (bucket?.public !== false) throw new Error("PDF Storage bucket must be private.");

    const { error } = await supabase.storage.from(PDF_BUCKET).upload(path, bytes, {
      contentType: "application/pdf",
      cacheControl: "0",
      upsert: false,
    });
    if (error) throw new Error(error.message);
  },

  async remove(path) {
    const { supabase } = await import("./supabase.js");
    const { error } = await supabase.storage.from(PDF_BUCKET).remove([path]);
    if (error) throw new Error(error.message);
  },
};
