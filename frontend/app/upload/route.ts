import { uploadSession } from "../session";
import { inspectFile, megabyte } from "../file-types";

function failure(status: number, error: string) {
  return Response.json({ error }, { status });
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (!host || origin !== new URL(request.url).protocol + "//" + host) {
    return failure(403, "Open your library and try again.");
  }
  const session = await uploadSession();
  if (!session) return failure(401, "Sign in again to upload.");
  const size = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(size) || size <= 0) return failure(411, "Missing upload size.");
  if (size > 6 * megabyte + 65536) return failure(413, "Upload exceeds 6 MB.");
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data;")) {
    return failure(415, "Choose a file.");
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || !form || Array.from(form.keys()).length !== 1) {
    return failure(400, "Choose one file at a time.");
  }
  const result = inspectFile(file);
  if (result.error) return failure(result.status, result.error);
  const body = new FormData();
  body.set("file", file.slice(0, file.size, result.mime), file.name);
  const response = await fetch(session.api + "/items/" + result.kind, {
    method: "POST", body, cache: "no-store", redirect: "error",
    headers: { Authorization: "Bearer " + session.token },
    signal: AbortSignal.timeout(60000),
  }).catch(() => null);
  if (response?.status === 201) {
    return Response.json({ queued: response.headers.get("X-Processing-Queue") !== "unconfirmed" }, { status: 201 });
  }
  if (response?.status === 401) return failure(401, "Session expired. Sign in again.");
  if (response?.status === 429) return failure(429, "Uploads are busy. Try again shortly.");
  if (response && [400, 413, 415].includes(response.status)) {
    const detail = await response.json().catch(() => null);
    return failure(response.status, detail?.error?.message || "Check file format and size.");
  }
  return failure(503, "Upload unconfirmed. Refresh your library before retrying.");
}
