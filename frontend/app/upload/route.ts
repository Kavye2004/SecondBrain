import { labelCapture, validTitle } from "../item-title";
import { apiSession, workspaceKey } from "../session";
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
  if (request.headers.get("x-sb-renewal") === "offline") return failure(503, "Session renewal unavailable. Try again.");
  const session = await apiSession();
  if (!session) return failure(401, "Sign in again to upload.");
  const expected=request.headers.get("x-sb-workspace");
  if(expected!==null&&expected!==workspaceKey(session.token))return failure(409,"Account changed. Open a fresh clip before saving.");
  const size = Number(request.headers.get("content-length"));
  if (!Number.isSafeInteger(size) || size <= 0) return failure(411, "Missing upload size.");
  if (size > 16 * megabyte + 65536) return failure(413, "Upload exceeds 16 MiB.");
  if (!request.headers.get("content-type")?.startsWith("multipart/form-data;")) {
    return failure(415, "Choose a file.");
  }
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  const title = form?.get("title") ?? "";
  if (!validTitle(title)) return failure(400, "Check the file title.");
  if (!(file instanceof File) || !form || form.getAll("file").length !== 1 || form.getAll("title").length > 1 ||
      Array.from(form.keys()).some(key => key !== "file" && key !== "title")) {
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
    return Response.json({ labelled: await labelCapture(session, response, title), queued: response.headers.get("X-Processing-Queue") !== "unconfirmed" }, { status: 201 });
  }
  if (response?.status === 401) return failure(401, "Session expired. Sign in again.");
  if (response?.status === 429) return failure(429, "Uploads are busy. Try again shortly.");
  if (response && [400, 413, 415].includes(response.status)) {
    const detail = await response.json().catch(() => null);
    return failure(response.status, detail?.error?.message || "Check file format and size.");
  }
  return failure(503, "Upload unconfirmed. Refresh your library before retrying.");
}
