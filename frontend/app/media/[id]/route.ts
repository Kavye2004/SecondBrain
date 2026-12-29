import { apiSession } from "../../session";
import { validId } from "../../routes";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const headers = new Headers({
    "Cache-Control": "private, no-store", "Cross-Origin-Resource-Policy": "same-origin",
    "X-Content-Type-Options": "nosniff",
  });
  const fail = (status: number) => new Response(null, { status, headers });
  if (!validId(id)) return fail(404);
  const session = await apiSession();
  if (!session) return fail(401);
  const range = request.headers.get("range");
  const result = await fetch(session.api + "/items/video/" + id, {
    headers: { Authorization: "Bearer " + session.token, ...(range ? { Range: range } : {}) },
    cache: "no-store", redirect: "error", signal: AbortSignal.any([request.signal, AbortSignal.timeout(95000)]),
  }).catch(() => null);
  if (!result) return fail(503);
  const span = result.headers.get("content-range");
  if (span) headers.set("Content-Range", span);
  if (![200, 206].includes(result.status)) {
    await result.body?.cancel();
    return fail(result.status);
  }
  for (const name of ["Content-Length", "Content-Type", "Accept-Ranges"]) {
    const value = result.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(result.body, { status: result.status, headers });
}
