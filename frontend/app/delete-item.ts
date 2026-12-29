"use server";

import { apiSession, workspaceKey } from "./session";

export async function deleteItem(id: string, scope:string) {
  if (typeof id !== "string" || !/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) return "Invalid item.";
  const auth = await apiSession();
  if (!auth || workspaceKey(auth.token)!==scope) return "Please sign in again.";
  const response = await fetch(auth.api + "/items/" + id, {
    method: "DELETE", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(30000),
    headers: { Authorization: "Bearer " + auth.token },
  });
  if (response.status === 204) return null;
  if (response.status === 409) return "Upload in progress. Wait a moment and retry.";
  if (response.status === 404) return null; // Already gone for this owner.
  if (response.status === 422) return "Cannot verify the stored file. Deletion stopped.";
  if ([401, 403].includes(response.status)) return "Please sign in again.";
  return "Could not confirm deletion. Refresh and retry if the item remains.";
}
