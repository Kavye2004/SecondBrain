import type { User } from "@supabase/supabase-js";

export function matchesMicrosoft(user: Pick<User, "email" | "email_confirmed_at" | "identities">,
  info: { sub?: unknown; email?: unknown } | null) {
  if (!user.email_confirmed_at || !user.email || typeof info?.sub !== "string" || !info.sub.trim() ||
      typeof info.email !== "string" || info.email.toLowerCase() !== user.email.toLowerCase()) return false;
  return !!user.identities?.some(identity => {
    const claims = identity.identity_data;
    return identity.provider === "azure" && claims?.sub === info.sub &&
      claims?.email_verified === true && typeof claims.email === "string" &&
      claims.email.toLowerCase() === user.email!.toLowerCase();
  });
}

// The access token is opaque. Ask Microsoft's fixed UserInfo endpoint for the active subject.
export async function verifyMicrosoft(user: User, token: string) {
  const res = await fetch("https://graph.microsoft.com/oidc/userinfo", {
    headers: { Authorization: "Bearer " + token, Accept: "application/json" },
    redirect: "error", signal: AbortSignal.timeout(7000),
  });
  return res.ok && matchesMicrosoft(user, await res.json());
}
