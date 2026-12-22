import { randomBytes } from "node:crypto";
import { createClient, type User } from "@supabase/supabase-js";
import { verifiedSession } from "./web-check.js";

export function githubFlows<T>() {
  const pending = new Map<string, { value: T; until: number }>();
  return {
    start(value: T, now = Date.now()) {
      for (const [key, entry] of pending) if (entry.until <= now) pending.delete(key);
      if (pending.size >= 250) throw Error("Busy");
      const key = randomBytes(32).toString("hex");
      pending.set(key, { value, until: now + 600000 });
      return key;
    },
    take(key: string, now = Date.now()) {
      const entry = pending.get(key);
      pending.delete(key);
      return entry && entry.until > now ? entry.value : null;
    },
  };
}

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

function client() {
  return createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    auth: { flowType: "pkce", autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
    global: { fetch: (url, init) => fetch(url, { ...init, redirect: "error", signal: AbortSignal.timeout(10000) }) },
  });
}

// One isolated SDK client holds the verifier for each attempt. Never share it between tabs.
export function githubLogin(origin: string) {
  const flows = githubFlows<{ auth: ReturnType<typeof client>["auth"]; next: string }>();
  return {
    async start(next: string) {
      const { auth } = client();
      const { data, error } = await auth.signInWithOAuth({ provider: "github",
        options: { redirectTo: origin + "/auth/github", scopes: "user:email", skipBrowserRedirect: true } });
      if (error || !data.url) throw Error("Unavailable");
      const params = new URL(data.url).searchParams;
      if (!params.get("code_challenge") || params.get("code_challenge_method")?.toLowerCase() !== "s256")
        throw Error("PKCE required");
      return { flow: flows.start({ auth, next }), url: data.url };
    },
    async finish(flow: string, code: string) {
      const entry = flows.take(flow);
      if (!entry || typeof code !== "string" || !/^[a-zA-Z0-9._~-]{8,512}$/.test(code)) return null;
      const { data, error } = await entry.auth.exchangeCodeForSession(code);
      const pair = data.session;
      if (error || !pair) return null;
      const { supabase } = await import("../db/supabase.js");
      let approved = false;
      try {
        if (!pair.provider_token || !pair.refresh_token) return null;
        const [identity, emails, check] = await Promise.all([
          github("/user", pair.provider_token), github("/user/emails?per_page=100", pair.provider_token),
          supabase.auth.getUser(pair.access_token),
        ]);
        const user = check.data.user;
        if (check.error || !user || user.id !== pair.user.id || !matchesGithub(user, identity.id, emails)) return null;
        const session_id = verifiedSession(pair.access_token, user.id);
        if (!session_id) return null;
        const saved = await supabase.from("web_login").insert({ session_id, user_id: user.id });
        if (saved.error) throw saved.error;
        approved = true;
        return { next: entry.next, access_token: pair.access_token, refresh_token: pair.refresh_token,
          expires_in: pair.expires_in };
      } finally {
        if (!approved) await supabase.auth.admin.signOut(pair.access_token, "local").catch(() => null);
      }
    },
  };
}
