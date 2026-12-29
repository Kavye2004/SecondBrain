"use server";

import { randomBytes } from "node:crypto";
import { after } from "next/server";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { workspaceKey } from "./session";
import { destination } from "./routes";
import { accountSecret, config, cookieName, sessionCookies } from "./web-session";
import { limiter, profileFields } from "./account-policy";
import { readProfile } from "./account-service";

const allowed = limiter();
const busy = "Too many attempts. Please wait a minute.";
const unavailable = "Could not reach the account service. Please try again.";
const invalid = "Check your sign-in details and try again.";
const badCode = "This code is invalid or expired. Use your latest code or start again.";
const options = { cache: "no-store", redirect: "error" } as const;

async function send(path: string, body: unknown, token?: string) {
  const { url, key } = config();
  if (!key || !url) throw Error("Configuration");
  return fetch(new URL("/auth/v1/" + path, url), {
    ...options, method: path === "user" ? "PUT" : "POST",
    headers: { apikey: key, "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}) },
    body: JSON.stringify(body), signal: AbortSignal.timeout(15000),
  });
}

async function save(token: string, profile: NonNullable<ReturnType<typeof profileFields>>) {
  const result = await fetch(config().api + "/account/profile", {
    ...options, method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
    body: JSON.stringify(profile), signal: AbortSignal.timeout(10000),
  });
  return result.status;
}

async function check(body: Record<string, string>) {
  const result = await fetch(config().api + "/internal/check", {
    ...options, method: "POST", headers: { "Content-Type": "application/json",
      Authorization: "Bearer " + accountSecret() },
    body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
  });
  if (!result.ok) throw Error("Account check failed");
  return result.json();
}

export async function submitAccount(_previous: string, form: FormData): Promise<string> {
  const field = (key: string) => String(form.get(key) ?? "").trim();
  const mode = field("mode");
  const secret = accountSecret();
  if (!secret && mode !== "login") return "Account setup is disabled on this installation.";
  const next = destination(field("next"));
  const suffix = "?next=" + encodeURIComponent(next);
  const email = field("email");
  const password = String(form.get("password") ?? "");
  const code = field("code");
  const profile = profileFields(Object.fromEntries(form));
  let target = next;
  try {
    const jar = await cookies();
    const secure = (await headers()).get("origin")?.startsWith("https://") ?? true;
    function remember(purpose: string, id: string) {
      if (!/^[a-f0-9]{64}$/.test(id)) throw Error("Missing request");
      jar.set("sb-check-" + purpose, id, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 300 });
    }
    if (mode === "complete") {
      const token = jar.get(cookieName)?.value;
      if (!token) return "Sign in again to finish your profile.";
      if (!profile) return "Check your name and username.";
      if (!allowed("profile:" + token)) return busy;
      const status = await save(token, profile);
      if (status === 409 && !await readProfile(token)) return "Choose another username. This one is already taken.";
      if (status !== 409 && status !== 201) return unavailable;
    } else {
      const purpose = mode === "verify" ? "signup" : mode === "reset" ? "reset" : "";
      if (!purpose && (!email || email.length > 254 || (mode !== "login" && !/^[^\s@]+@[^\s@]+$/.test(email))))
        return "Enter a valid sign-in address.";
      if (!purpose && !allowed(email)) return busy;
      if (["signup", "reset"].includes(mode)) {
        if (password.length < 12 || password.length > 128) return "Use a password with 12 to 128 characters.";
        if (password !== form.get("confirm")) return "Passwords do not match.";
      }
      if (mode === "forgot") {
        // Identical redirect and cookie for unknown addresses. Do the private check after responding.
        const id = randomBytes(32).toString("hex");
        remember("reset", id);
        after(async () => {
          try {
            const request = await check({ op: "begin", purpose: "reset", email, id });
            if (request.id === id && !(await send("recover", { email })).ok) throw Error("Delivery");
          } catch { console.warn("Recovery request unavailable. Check Auth and mail delivery logs."); }
        });
        target = "/reset-password" + suffix;
      } else if (mode === "signup" || mode === "resend") {
        if (mode === "signup" && !profile) return "Check your name and username.";
        const response = mode === "signup" ? await send("signup", { email, password, data: profile })
          : await send("resend", { email, type: "signup" });
        if (response.status === 429) return busy;
        const result = await response.json().catch(() => null);
        if (result?.access_token) return "Email confirmation must be enabled. Contact the administrator.";
        if (result?.error_code === "weak_password") return "Choose a stronger password.";
        if (!response.ok && !["user_already_exists","email_exists","user_not_found"].includes(result?.error_code))
          return "Could not send a code. Check your details and try again later.";
        remember("signup", (await check({ op: "begin", purpose: "signup", email })).id);
        target = "/verify" + suffix;
      } else if (mode === "login") {
        if (!password || password.length > 4096) return invalid;
        let address = email;
        let expected: string | undefined;
        if (!email.includes("@")) {
          if (!secret || !/^[A-Za-z0-9_]{3,30}$/.test(email)) return invalid;
          const lookup = await fetch(config().api + "/internal/account", {
            ...options, method: "POST", signal: AbortSignal.timeout(8000),
            headers: { Authorization: "Bearer " + secret, "Content-Type": "application/json" },
            body: JSON.stringify({ username: email }),
          });
          if (!lookup.ok) return unavailable;
          const { identity } = await lookup.json();
          expected = identity?.id ?? "";
          address = identity?.email ?? "unknown@example.invalid";
        }
        const started=performance.now();
        const response = await send("token?grant_type=password", { email: address, password });
        if (response.status === 429) return busy;
        if(process.env.SB_STARTUP_TIMING==="1")console.info("Password exchange",{status:response.status,ms:Math.round(performance.now()-started)});
        if (!response.ok) return response.status >= 500 ? unavailable : invalid;
        const pair = await response.json();
        const updates = sessionCookies(pair, secure);
        if (secret) {
          jar.delete("sb-check-login");
          let approved = false;
          try {
            if (!pair.user?.id || !pair.user.email_confirmed_at ||
                (expected !== undefined && expected !== pair.user.id)) return invalid;
            const result = await check({ op: "password", owner: pair.user.id, token: pair.access_token });
            if (result.ok !== true) return invalid;
            approved = true;
          } finally {
            if (!approved) await send("logout?scope=local", {}, pair.access_token).catch(() => null);
          }
          if (await readProfile(pair.access_token) === null) target = "/complete-profile" + suffix;
        }
        for (const item of updates) jar.set(item);
        // A short-lived UI hint only. Never use it to authorize a request.
        jar.set("sb-password-arrival", workspaceKey(pair.access_token), {
          secure, sameSite: "lax", path: "/", maxAge: 900, httpOnly: false,
        });
      } else if (purpose) {
        const key = "sb-check-" + purpose;
        const id = jar.get(key)?.value;
        if (!id || !/^\d{6,10}$/.test(code)) return badCode;
        if (!allowed(id)) return busy;
        const { entry } = await check({ op: "attempt", purpose, id });
        if (!entry) return badCode;
        const response = await send("verify", { email: entry.email, token: code,
          type: purpose === "reset" ? "recovery" : "signup" });
        if (response.status === 429) return busy;
        if (!response.ok) return badCode;
        const pair = await response.json();
        sessionCookies(pair, secure);
        if (entry.owner && pair.user?.id !== entry.owner) return badCode;
        const finished = await check({ op: "finish", purpose, id, token: pair.access_token });
        if (!finished.ok) return badCode;
        jar.delete(key);
        try {
          if (purpose === "reset" && !(await send("user", { password }, pair.access_token)).ok)
            return "Password update failed. Request a new code and choose a different password.";
        } finally {
          await send("logout?scope=local", {}, pair.access_token).catch(() => null);
        }
        target = "/login" + suffix + (purpose === "reset" ? "&reset=1" : "&confirmed=1");
      } else return invalid;
    }
  } catch { return unavailable; }
  redirect(target);
}
