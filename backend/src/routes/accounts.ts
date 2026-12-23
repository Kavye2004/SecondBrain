import { providerLogin } from "../services/provider-login.js";
import { verifyMicrosoft } from "../services/microsoft-access.js";
import { githubLogin } from "../services/github-access.js";
import { challenges as googleChallenges, exchange } from "../services/google-access.js";
import { challenges, verifiedSession, type Purpose } from "../services/web-check.js";
import { timingSafeEqual } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { createAuthPreHandler, type AuthPreHandler } from "../plugins/auth.js";

type Profile = { first_name: string; last_name: string | null; username: string };

async function own(id: string): Promise<Profile | null> {
  const { supabase } = await import("../db/supabase.js");
  const { data, error } = await supabase.from("account_profile")
    .select("first_name,last_name,username").eq("user_id", id).maybeSingle();
  if (error) throw error;
  return data;
}

async function insert(id: string, profile: Profile) {
  const { supabase } = await import("../db/supabase.js");
  const identity = await supabase.auth.admin.getUserById(id);
  if (identity.error || !identity.data.user?.email_confirmed_at) throw Error("Unverified");
  const { error } = await supabase.from("account_profile").insert({ ...profile, user_id: id });
  if (error?.code === "23505") return false;
  if (error) throw error;
  return true;
}

async function edit(id: string, fields: Profile) {
  const { supabase } = await import("../db/supabase.js");
  const { data, error } = await supabase.from("account_profile")
    .update(fields).eq("user_id", id).select("username").maybeSingle();
  if (error?.code === "23505") return "conflict";
  if (error) throw error;
  return data ? "saved" : "missing";
}

async function lookup(username: string) {
  const { supabase } = await import("../db/supabase.js");
  const { data, error } = await supabase.from("account_profile")
    .select("user_id").eq("username", username).maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const result = await supabase.auth.admin.getUserById(data.user_id);
  const user = result.data.user;
  return user?.email_confirmed_at && user.email ? { id: user.id, email: user.email } : null;
}

export async function accountsRoute(app: FastifyInstance, deps: {
  authenticate?: AuthPreHandler; own?: typeof own; insert?: typeof insert;
  edit?: typeof edit; lookup?: typeof lookup; secret?: string;
} = {}) {
  const secret = deps.secret ?? process.env.SB_ACCOUNT_SECRET ?? "";
  if (!/^[a-f0-9]{64}$/.test(secret) || process.env.AUTH_ALLOWED_EMAIL) return;
  const auth = deps.authenticate ?? createAuthPreHandler();
  const unavailable = { error: { code: "PROFILE_UNAVAILABLE", message: "Try again later." } };
  app.get("/account/profile", { onRequest: auth }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    try { return { profile: await (deps.own ?? own)(req.user!.id) }; }
    catch { return reply.code(503).send(unavailable); }
  });
  app.route<{ Body: Profile }>({ method: ["POST", "PATCH"], url: "/account/profile", onRequest: auth, bodyLimit: 2048,
    async handler(req, reply) {
      reply.header("Cache-Control", "no-store");
      const { first_name, last_name, username } = req.body ?? {};
      const valid = (s: unknown) => typeof s === "string" && s.trim() && s.length <= 60 && !/\p{Cc}/u.test(s);
      if (!valid(first_name) || (last_name !== null && !valid(last_name)) ||
          typeof username !== "string" || !/^[A-Za-z0-9_]{3,30}$/.test(username))
        return reply.code(400).send({ error: { code: "INVALID_PROFILE", message: "Check your details." } });
      try {
        const fields = { first_name: first_name.trim(), last_name: last_name?.trim() ?? null, username };
        if (req.method === "PATCH") {
          const result = await (deps.edit ?? edit)(req.user!.id, fields);
          if (result === "missing") return reply.code(404).send({ error: { code: "PROFILE_MISSING" } });
          if (result === "conflict") return reply.code(409).send({ error: { code: "USERNAME_TAKEN" } });
          return { saved: true };
        }
        const ok = await (deps.insert ?? insert)(req.user!.id, fields);
        if (!ok) return reply.code(409).send({ error: { code: "PROFILE_CONFLICT", message: "Profile or username exists." } });
        return reply.code(201).send({ created: true });
      } catch { return reply.code(503).send(unavailable); }
    }
  });

  // Only the colocated Next server may resolve a handle. Never forward this response to a browser.
  const guard: AuthPreHandler = async (req, reply) => {
      const value = req.headers.authorization ?? "";
      if (!["127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(req.socket.remoteAddress ?? "") ||
          !/^Bearer [a-f0-9]{64}$/.test(value) ||
          !timingSafeEqual(Buffer.from(value.slice(7)), Buffer.from(secret)))
        return reply.code(404).send({});
  };
  app.post<{ Body: { username: string } }>("/internal/account", { bodyLimit: 256, onRequest: guard }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const name = req.body?.username;
    if (typeof name !== "string" || !/^[A-Za-z0-9_]{3,30}$/.test(name)) return reply.code(400).send({});
    try { return { identity: await (deps.lookup ?? lookup)(name) }; }
    catch { return reply.code(503).send(unavailable); }
  });

  for (const [name, origin] of [
    ["github", process.env.SB_GITHUB_ORIGIN], ["microsoft", process.env.SB_MICROSOFT_ORIGIN],
  ] as const) {
    if (!origin || !/^(?:http:\/\/(?:localhost|127\.0\.0\.1)|https:\/\/[A-Za-z0-9.-]+)(?::[0-9]+)?$/.test(origin)) continue;
    const login = name === "github" ? githubLogin(origin) : providerLogin(origin, "azure", verifyMicrosoft);
    app.post<{ Body: { op: string; flow: string; code: string; next: string } }>("/internal/" + name, {
      bodyLimit: 2048, onRequest: guard,
    }, async (req, reply) => {
      reply.header("Cache-Control", "no-store");
      const { op, flow, code, next } = req.body ?? {};
      try {
        if (op === "start" && typeof next === "string") return await login.start(next);
        const pair = op === "finish" && await login.finish(flow, code);
        if (!pair) return reply.code(403).send({});
        return pair;
      } catch { return reply.code(503).send(unavailable); }
    });
  }

  const google = process.env.SB_GOOGLE_CLIENT_ID ?? "";
  if (/^[0-9]+-[a-z0-9_-]+\.apps\.googleusercontent\.com$/i.test(google)) {
    const states = googleChallenges();
    app.post<{ Body: { op: string; nonce: string; credential: string } }>("/internal/google", {
      bodyLimit: 16384, onRequest: guard,
    }, async (req, reply) => {
      reply.header("Cache-Control", "no-store");
      const { op, nonce, credential } = req.body ?? {};
      try {
        if (op === "start") return { nonce: states.issue() };
        if (op !== "finish" || !states.consume(nonce)) return reply.code(403).send({});
        const session = await exchange(credential, nonce, google);
        if (!session) return reply.code(403).send({});
        return session;
      } catch { return reply.code(503).send({}); }
    });
  }

  const pending = challenges();
  type Request = { op: string; purpose: Purpose; id: string; email: string; owner: string; token: string };
  app.post<{ Body: Request }>("/internal/check", { bodyLimit: 16384, onRequest: guard }, async (req, reply) => {
    reply.header("Cache-Control", "no-store");
    const { op, purpose, id, email, owner, token } = req.body ?? {};
    try {
      if (op === "password" && typeof token === "string" && typeof owner === "string") {
        const { supabase } = await import("../db/supabase.js");
        const { data, error } = await supabase.auth.getUser(token);
        if (error || !data.user?.email_confirmed_at || data.user.id !== owner)
          return reply.code(403).send({});
        const session_id = verifiedSession(token, owner, true);
        if (!session_id) return reply.code(403).send({});
        const saved = await supabase.from("web_login").insert({ session_id, user_id: owner });
        if (saved.error) throw saved.error;
        return { ok: true };
      }
      if (!["reset", "signup"].includes(purpose)) return reply.code(400).send({});
      if (op === "attempt") return { entry: pending.attempt(id, purpose) };
      if (op === "begin" && typeof email === "string" && email.length <= 254) {
        if (purpose === "reset") {
          const { supabase } = await import("../db/supabase.js");
          const result = await supabase.rpc("sb_recovery_owner", { address: email });
          if (result.error) throw result.error;
          if (!result.data) return { id: null };
          if (!/^[a-f0-9]{64}$/.test(id)) return reply.code(400).send({});
          return { id: pending.start(purpose, email.toLowerCase(), result.data, Date.now(), id) };
        }
        return { id: pending.start(purpose, email.toLowerCase(), "") };
      }
      if (op === "finish" && typeof token === "string") {
        const { supabase } = await import("../db/supabase.js");
        const result = await supabase.auth.getUser(token);
        const user = result.data.user;
        if (result.error || !user?.email_confirmed_at || !user.email ||
            !pending.finish(id, purpose, user.email.toLowerCase(), user.id)) return reply.code(403).send({});
        if (purpose === "signup") {
          const { first_name, last_name, username } = user.user_metadata ?? {};
          if (typeof username === "string" && /^[A-Za-z0-9_]{3,30}$/.test(username) &&
              typeof first_name === "string" && first_name.trim() && first_name.length <= 60 &&
              (last_name == null || (typeof last_name === "string" && last_name.length <= 60))) {
            await insert(user.id, { first_name, last_name: last_name || null, username }).catch(() => false);
          }
        }
        return { ok: true };
      }
      return reply.code(400).send({});
    } catch { return reply.code(503).send(unavailable); }
  });
}
