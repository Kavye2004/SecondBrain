import type { User } from "@supabase/supabase-js";
import { providerLogin } from "./provider-login.js";
export { providerFlows as githubFlows } from "./provider-login.js";

export function matchesGithub(user: Pick<User, "email" | "email_confirmed_at" | "identities">,
  id: number, emails: { email?: string; primary?: boolean; verified?: boolean }[]) {
  if (!user.email_confirmed_at || !user.email || !Number.isSafeInteger(id) || id <= 0) return false;
  const email = user.email.toLowerCase();
  return !!user.identities?.some(i => i.provider === "github" &&
    String(i.identity_data?.sub) === String(id)) &&
    Array.isArray(emails) && emails.some(e => e.primary === true && e.verified === true &&
      typeof e.email === "string" && e.email.toLowerCase() === email);
}

async function github(path: "/user" | "/user/emails?per_page=100", token: string) {
  const res = await fetch("https://api.github.com" + path, {
    redirect: "error", signal: AbortSignal.timeout(7000),
    headers: { Authorization: "Bearer " + token, Accept: "application/vnd.github+json", "User-Agent": "SecondBrain" },
  });
  if (!res.ok) throw Error("Provider unavailable");
  return res.json();
}

export function githubLogin(origin: string) {
  return providerLogin(origin, "github", async (user, token) => {
    const [identity, emails] = await Promise.all([
      github("/user", token), github("/user/emails?per_page=100", token),
    ]);
    return matchesGithub(user, identity.id, emails);
  });
}
