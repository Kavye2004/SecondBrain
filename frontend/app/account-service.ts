import "server-only";
import { config, accountSecret } from "./web-session";
import { profileFields } from "./account-policy";

export async function readProfile(token: string) {
  if (!accountSecret()) return undefined;
  try {
    const res = await fetch(config().api + "/account/profile", {
      headers: { Authorization: "Bearer " + token }, cache: "no-store",
      redirect: "error", signal: AbortSignal.timeout(5000),
    });
    if (res.ok) return profileFields((await res.json()).profile);
  } catch { /* Preserve access to existing libraries when profiles are unavailable. */ }
  return undefined;
}
