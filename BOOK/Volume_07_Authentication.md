# Volume 07 — Authentication

*(started and completed in one session — August 6, 2026)*

---

## 7.1 Sessions vs. Tokens: Why This Backend Needs Neither of the "Usual" Answers

If you've built a login system before, you've probably reached for one of
two default tools: **sessions** (the server remembers who you are, using a
cookie as the lookup key) or **tokens** (the client holds a signed piece of
proof, and sends it with every request). Second Brain uses tokens — but not
in the way you'd build them from scratch. Understanding why means first
understanding what each approach actually does.

A **session** works like a coat check. You hand the server your
credentials once; it stores "this session ID belongs to this user" in its
own memory (or a database, or Redis), and gives you back a ticket — a
cookie containing just that session ID. Every future request, your browser
automatically attaches the cookie, and the server looks up who you are.
The server has to *remember* something for every logged-in user.

A **token** — specifically a JWT (JSON Web Token) — works differently. The
server doesn't remember anything. Instead, it hands you a self-contained,
cryptographically signed document: "this is user X, issued at time Y,
expires at time Z, signed by me." Every future request, you attach that
document (usually as `Authorization: Bearer <token>`), and the server
checks the signature. If the signature is valid, the server trusts
everything inside without having to look anything up — the token *is* the
proof, not a pointer to proof stored elsewhere.

Second Brain's PRD (Section 4) and `AI_MEMORY/DECISIONS.md` Decision #6
settled the *shape* of this early: single user, keep it simple, "email/
password or magic link... not a full multi-tenant system." What they left
open — and what this volume covers — is the *mechanism*. And here's the
first genuinely interesting decision this project made: **we didn't build
either a session store or our own JWT signing.** We used Supabase Auth for
both halves — issuing the token, and checking it — because Decision #4
(back in Volume 01) already put Supabase in the stack specifically to
avoid building an identity system from scratch. Building our own JWT logic
here would have quietly undone that decision without ever writing it down
as a new one.

## 7.2 What Actually Happens When a Token Gets Checked

Here's the flow, end to end (full diagram also lives in
`AI_MEMORY/ARCHITECTURE.md` Section 8):

```
Client                          This backend                    Supabase Auth
  |                                   |                                |
  | 1. sign in directly against      |                                |
  |    Supabase                      |                                |
  |---------------------------------------------------------------->  |
  |                    <---- access_token (JWT) --------------------- |
  |                                   |                                |
  | 2. GET /items                    |                                |
  |    Authorization: Bearer <token> |                                |
  |---------------------------------->|                                |
  |                                   | 3. supabase.auth.getUser(token)|
  |                                   |------------------------------->|
  |                                   |     <---- { id, email } -------|
  |                                   | 4. request.user = {...}        |
  |    <---- 200 + JSON --------------|                                |
```

Notice step 1 never touches this backend at all. The developer (or,
eventually, the frontend via `supabase-js`) talks to Supabase directly to
get a token. This backend's entire job starts at step 2: it receives a
token it didn't issue, and has to decide whether to trust it.

There are two ways to do that. You could **verify the signature locally**
— Supabase signs every token with a project-specific secret, and if you
have that secret, you can check the signature yourself, entirely offline,
no network call needed. Or you could **ask Supabase directly** — hand the
token back to Supabase's own servers and say "is this still good, and
whose is it?" That's `supabase.auth.getUser(token)`, and it's what this
project uses.

Why the slower option? Because the faster one has a cost this project
would rather not pay yet: you'd need the JWT secret itself sitting in
`.env`, as a *second* secret to keep in sync with whatever's in the
Supabase dashboard, and you'd need a library (`jsonwebtoken` or `jose`) to
do the actual signature math. `.meta/PROJECT_PRINCIPLES.md`'s Dependency
Policy asks for a stated reason before adding weight like that — and for a
single developer's own request volume, one extra network round-trip per
request isn't a cost worth avoiding yet. If this backend ever needs to
handle real traffic at scale, *that's* the moment to revisit this and
switch to local verification — not before. (Full alternatives-and-tradeoffs
treatment: `adr/0008-single-user-authentication.md`.)

## 7.3 The Same Three Layers, Applied to a New Problem

Volume 03 walked through why items got split into `db/`, `services/`, and
`routes/` — narrow repository interface, business logic with the
repository injected, thin routing on top. Authentication uses the
*identical* shape, and that's not a coincidence:

- **`backend/src/db/auth.ts`** — the only file in the entire codebase that
  calls `supabase.auth.getUser()`. It exposes exactly one method,
  `verifyToken`, returning `{ data, error }` just like `db/items.ts` does.
  Nothing above this layer knows or cares that Supabase is involved at
  all — it just sees "did this token check out, and if so, who is it."

- **`backend/src/services/auth.ts`** — takes the raw `Authorization`
  header, pulls the token out of `Bearer <token>` (a small, easy-to-get-
  wrong string operation, which is exactly why it's its own function,
  `extractBearerToken`, with its own tests rather than being inlined), and
  decides what "authenticated" actually means for this app — including the
  single-user check covered in 7.5.

- **`backend/src/plugins/auth.ts`** — the only file that knows anything
  about Fastify. It turns the service layer's plain result into an actual
  HTTP response: set `request.user` and let the request continue, or reply
  `401` and stop it there.

Why keep repeating this pattern instead of just calling
`supabase.auth.getUser()` straight from the route? The same reason Volume
03 gave for items: `db/supabase.ts` throws at *import time* if credentials
aren't configured, and every layer above it needs to be testable without a
live Supabase project. Chase that requirement down and you land on exactly
this shape, every time — which is a good sign it's a pattern worth having,
not just a habit.

## 7.4 Protecting a Route: The `preHandler` Pattern

Fastify runs a route through several stages before your handler ever sees
the request — routing, then request-body validation, then a stage called
`preHandler`, and only then your actual handler function. A `preHandler`
can inspect the request and, if it wants, stop everything right there by
sending a reply — the handler function underneath never runs.

That's exactly what authentication is: a check that either lets the
request through or ends it early. `plugins/auth.ts` exports
`createAuthPreHandler()`, and `routes/items.ts` registers it like this:

```ts
app.get("/items", { preHandler: authenticate }, async (request, reply) => {
  const result = await list(request.user!.id);
  // ...
});
```

That `request.user!` — the exclamation mark tells TypeScript "trust me,
this is set." Is that actually safe? Yes, and it's worth understanding
*why* it's safe rather than just accepting it: the `preHandler` either sets
`request.user` and returns normally (letting Fastify move on to the
handler), or it replies with `401` itself and returns — and when a
`preHandler` sends a reply, Fastify stops the request right there. The
handler function literally cannot run without `request.user` already being
set. The non-null assertion isn't a shortcut around a real risk; it's a
precise description of a guarantee the code above it actually provides.

One subtlety worth knowing about, not fixing: Fastify validates the
request body *before* running `preHandler` hooks. So a `POST /items` with
both a missing `text` field *and* no `Authorization` header gets back
`400`, not `401` — the body-shape problem gets caught first. For a
single-developer local tool, that's a fine default (documented explicitly
in `AI_MEMORY/API_SPEC.md` rather than left as a silent surprise). A
public, multi-tenant API might prefer checking identity before ever
looking at the body, so it doesn't confirm anything about a request's
shape to a caller it hasn't authenticated yet — worth remembering as a
design knob that exists, even though this project doesn't need to turn it
this time.

## 7.5 Single-User, For Real: Two Layers, Not One

Decision #6 says this app is single-user. But *how* does the system
actually know there's only one user? Nothing about Supabase Auth itself
enforces that — by default, anyone could sign up for a new account on your
project, and that account would authenticate just fine.

The real control is a setting in the Supabase dashboard: disabling public
sign-ups, so the only account that can ever exist is the one you create
yourself. That's outside this codebase entirely — no amount of backend
code can see or enforce a dashboard toggle.

Which is exactly why there's a second, smaller check *inside* the code:
`AUTH_ALLOWED_EMAIL`, an optional environment variable. If it's set,
`services/auth.ts` rejects any token belonging to an account whose email
doesn't match — even if that token is perfectly valid. Think of it as a
seatbelt, not the steering wheel: the dashboard setting is what actually
prevents a second account from existing; the email check is what happens
if that prevention ever quietly stops being true (someone toggles the
dashboard setting back, or forgets it was ever set) and nothing else would
have noticed.

It's deliberately *optional*, not required — an empty `AUTH_ALLOWED_EMAIL`
just skips the check. That was a real design choice, not laziness: making
it mandatory would mean a brand-new local setup can't authenticate *at
all* until the developer has both created their Supabase Auth account
*and* copied its exact email into `.env` — one more thing that can block a
first run, for a check whose real job is defense-in-depth on top of a
dashboard setting, not the primary mechanism itself.

## 7.6 What This Sets Up, and What's Deliberately Left Undone

Two things are worth naming explicitly, because leaving them unstated
would look like an oversight rather than a decision.

**No backend login endpoint.** There's no `POST /auth/login` anywhere in
`backend/src/routes/`. That's on purpose (full reasoning:
`adr/0008-single-user-authentication.md`) — Phase 1's frontend will use
Supabase's own client library (`supabase-js`) to handle login directly,
which is the pattern `supabase-js` is actually built for. Building a
backend proxy for that now would mean testing and maintaining a second
path into the exact same flow, for a UI-less phase that doesn't need it.

**`item.user_id` stays nullable in the database, for now.** Every new item
gets a real `user_id`, and `GET /items` filters by it — but the database
column itself still allows `null`, per the original migration. Tightening
that to `not null references auth.users(id)` is a real, planned next step
(tracked in `AI_MEMORY/TASK_CONTEXT.md` and
`AI_MEMORY/DATABASE_SCHEMA.md`), deliberately *not* done in this same
session — it needs an actual row in Supabase's `auth.users` table to
reference, which only exists after the developer has actually signed up,
plus a decision about what to do with any items inserted before
authentication existed. Rushing that into this step would have meant
guessing at both.

What this volume's work *does* unlock: Phase 1's frontend has a clear,
already-proven contract to build against — get a token from `supabase-js`,
send it as a bearer token, done. No backend changes needed to support real
login UI when that day comes.

## Part 13.2D · Mobile startup and workspace actions

A phone has its own cookies. A login page returning 200 confirms HTML delivery alone. Check script execution, password exchange, session renewal, account access and the first catalog request separately. The API remains on the Mac at 127.0.0.1. Only the explicitly selected web listener should be reachable over trusted Wi-Fi. Use registered HTTPS for real credentials. [Installation and acceptance](../docs/part13-2d.md)
