"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { accountSecret, config, cookieName } from "./web-session";
import { profileFields } from "./account-policy";
import { workspaceKey } from "./session";

export async function saveProfile(scope: string, form: FormData) {
  const token = (await cookies()).get(cookieName)?.value;
  if (!token || !accountSecret() || workspaceKey(token) !== scope)
    return "Session changed. Reload before editing.";
  const fields = profileFields(Object.fromEntries(form));
  if (!fields) return "Check your name and username.";
  try {
    const result = await fetch(config().api + "/account/profile", {
      method: "PATCH", redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000),
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(fields),
    });
    if (result.status === 409) return "Username taken. Choose another.";
    if (result.status === 401) return "Please sign in again.";
    if (!result.ok) return "Could not save. Refresh and try again.";
  } catch { return "Could not confirm the change. Refresh to check."; }
  revalidatePath("/", "layout");
  return "";
}
