type Auth = { api: string; token: string };

export function validTitle(value: unknown): value is string {
  return typeof value === "string" && value.length <= 120 && !/\p{Cc}/u.test(value);
}

export async function updateTitle(auth: Auth, id: string, title: string | null, request = fetch) {
  if (typeof id !== "string" || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) return false;
  if (title !== null && (!validTitle(title) || !title.trim())) return false;
  try {
    const response = await request(auth.api + "/items/" + id + "/title", {
      method: "PATCH", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10000),
      headers: { Authorization: "Bearer " + auth.token, "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    return response.ok && (await response.json()).title === title;
  } catch {
    return false;
  }
}

// Capture already succeeded. Never invite a duplicate save if labelling failed.
export async function labelCapture(auth: Auth, response: Response, title: string) {
  if (!title.trim()) return true;
  const item = await response.json().catch(() => null);
  return updateTitle(auth, item?.id, title.trim());
}
