"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, useTransition } from "react";
import { UploadFile } from "./upload-file";
import { SemanticSearch } from "./semantic-search";
import type { capture as saveItem, searchLibrary, library } from "./session";

type ReadyLibrary = Extract<Awaited<ReturnType<typeof library>>, { state: "ready" }>;
type Items = ReadyLibrary["items"];

export function AccountMenu({ profile, signOutAction }: {
  profile: ReadyLibrary["profile"];
  signOutAction: () => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  return <div className="account">
    <button className="accountTrigger" type="button" popoverTarget="accountPanel"
      aria-label={profile ? "Account for " + profile.email : "Account"}>
      <span className="avatar" aria-hidden="true">{profile?.initials ?? "?"}</span>
      <span className="accountLabel">{profile?.email ?? "Account"}</span>
      <span className="caret" aria-hidden="true" />
    </button>
    <div popover="auto" id="accountPanel" onToggle={event => {
      if (event.newState === "closed") setExpanded(false);
    }}>
      {profile ? <>
        <div className="identity">
          <span className="avatar" aria-hidden="true">{profile.initials}</span>
          <div><strong dir="auto">{profile.name}</strong><div>{profile.email}</div></div>
        </div>
        <button className="profileToggle" type="button" aria-expanded={expanded}
          aria-controls="profileDetails" onClick={() => setExpanded(!expanded)}>
          Profile <span className="caret" aria-hidden="true" />
        </button>
        <dl id="profileDetails" hidden={!expanded}>
          <dt>Display name</dt><dd dir="auto">{profile.name}</dd>
          <dt>Email address</dt><dd>{profile.email}</dd>
          {profile.since && <><dt>Member since</dt><dd>{profile.since}</dd></>}
        </dl>
      </> : <p>Account details unavailable. Refresh to try again.</p>}
      <form action={signOutAction}><button type="submit">Sign out</button></form>
    </div>
  </div>;
}

export function Login({ action, expired }: {
  action: (previous: string, form: FormData) => Promise<string>;
  expired: boolean;
}) {
  const [email, setEmail] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, submit, pending] = useActionState(action, "");
  return <form action={submit} className="login">
    <h1>Welcome back</h1>
    <p>{expired ? "Your session expired. Sign in again." : "Sign in to your personal library."}</p>
    <label htmlFor="email">Email address</label>
    <input id="email" name="email" type="email" required autoComplete="email"
      placeholder="you@example.com" value={email} onChange={event => setEmail(event.target.value)} />
    <label htmlFor="password">Password</label>
    <div className="password">
      <input id="password" name="password" type={visible ? "text" : "password"}
        required autoComplete="current-password" placeholder="Enter your password" />
      <button type="button" onClick={() => setVisible(!visible)}>{visible ? "Hide" : "Show"}</button>
    </div>
    {error && <div className="error" role="alert">{error}</div>}
    <button className="primary" disabled={pending}>{pending ? "Signing in…" : "Sign in"}<span aria-hidden="true">→</span></button>
  </form>;
}

type Kind = "text" | "article" | "file";

function Composer({ save, onSaved }: { save: typeof saveItem; onSaved: () => void }) {
  const [kind, setKind] = useState<Kind>("text");
  const [drafts, setDrafts] = useState({ text: "", article: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const router = useRouter();
  const isNote = kind === "text";

  function submit(form: FormData) {
    if (busy || kind === "file") return;
    setError("");
    setNotice("");
    start(async () => {
      try {
        const result = await save(form);
        if ("error" in result) {
          setError(result.error);
          return;
        }
        setDrafts(current => ({ ...current, [kind]: "" }));
        setNotice(isNote ? "Note saved" : "Link saved");
        onSaved();
      } catch {
        setError("Save unconfirmed. Refresh the library before retrying.");
      }
    });
  }

  function edit(value: string) {
    setDrafts({ ...drafts, [kind]: value });
    setNotice("");
    setError("");
  }

  return <div className="composer">
    <div className="modes" role="group" aria-label="Capture type">
      {(["text", "article", "file"] as const).map(mode =>
        <button type="button" key={mode} disabled={busy || uploading} aria-pressed={kind === mode}
          onClick={() => { setKind(mode); setError(""); setNotice(""); }}>
          {mode === "text" ? "Note" : mode === "article" ? "Link" : "File"}
        </button>)}
    </div>
    {kind === "file" ? <UploadFile setUploading={setUploading} onSaved={() => {
      onSaved();
      router.refresh();
    }} /> : <form action={submit}>
      <input type="hidden" name="kind" value={kind} />
      {isNote ?
        <textarea name="value" aria-label="New note" placeholder="What would you like to remember?"
          rows={3} required maxLength={100000} readOnly={busy}
          value={drafts.text} onChange={event => edit(event.target.value)} /> :
        <input type="url" name="value" aria-label="Article URL" placeholder="https://example.com/article"
          required maxLength={8192} readOnly={busy}
          value={drafts.article} onChange={event => edit(event.target.value)} />}
      <div className="savebar">
        <span role="status" className={error ? "error" : "notice"}>{error || notice}</span>
        <button type="submit" className="primary" disabled={busy || !drafts[kind].trim()}>
          {busy ? "Saving…" : isNote ? "Save note" : "Save link"}
        </button>
      </div>
    </form>}
  </div>;
}

export function Shelf({ items, capture, search }: { search: typeof searchLibrary; items: Items; capture: typeof saveItem }) {
  const [semantic, setSemantic] = useState(false);
  const [type, setType] = useState("all");
  const [activeTag, setActiveTag] = useState("");
  const [query, setQuery] = useState("");
  const [refreshing, refresh] = useTransition();
  const router = useRouter();
  const pending = items.filter(item => item.status === "processing").map(item => item.id).join(",");
  useEffect(() => {
    if (!pending) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      router.refresh();
      if (++attempts >= 20) window.clearInterval(timer);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [pending, router]);
  const term = query.trim().toLowerCase();
  const matches = items.filter(item => (type === "all" || item.type === type) &&
    (!activeTag || item.tags.some(tag => tag.toLowerCase() === activeTag.toLowerCase())) &&
    [item.title, item.text, item.url, item.summary, ...item.tags].some(field => field?.toLowerCase().includes(term)));

  function clearFilters() {
    setSemantic(false);
    setActiveTag("");
    setType("all");
    setQuery("");
  }

  return <section className="shelf">
    <div className="intro">
      <h1>Library</h1>
      <div className="landscape" aria-hidden="true">
        <i className="sun" /><i className="ridge far" /><i className="ridge middle" />
        <i className="ridge near" /><i className="ridge shore" />
      </div>
    </div>
    <Composer save={capture} onSaved={clearFilters} />
    <div className="sectionTitle">
      <div className="modes" role="group" aria-label="Find saved items">
        <button type="button" aria-pressed={!semantic} onClick={() => setSemantic(false)}>Filter</button>
        <button type="button" aria-pressed={semantic} onClick={() => setSemantic(true)}>Semantic search</button>
      </div>
      {!semantic && <button disabled={refreshing} onClick={() => refresh(() => router.refresh())}>
        {refreshing ? "Refreshing…" : "Refresh"}
      </button>}
    </div>
    {semantic ? <SemanticSearch search={search} items={items} /> : <>
    <div className="tools">
      <input aria-label="Filter your library" type="search" placeholder="Filter by title, text, URL or tag"
        value={query} onChange={event => setQuery(event.target.value)} />
      <select aria-label="Item type" value={type} onChange={event => setType(event.target.value)}>
        <option value="all">All types</option>
        {Array.from(new Set(items.map(item => item.type))).sort().map(value =>
          <option key={value} value={value}>{value === "pdf" ? "PDF" : value[0].toUpperCase() + value.slice(1)}</option>)}
      </select>
    </div>
    {activeTag && <div className="topics">
      <button type="button" aria-label={`Clear tag ${activeTag}`} onClick={() => setActiveTag("")}>
        Tag: {activeTag} ×
      </button>
    </div>}
    <h2>Saved items <span aria-live="polite">{matches.length}</span></h2>
    {!items.length ? <p>Save your first note, link or file above.</p> :
      !matches.length && <p>No matches. <button onClick={clearFilters}>Clear filters</button></p>}
    {matches.map(item => <details key={item.id}>
      <summary>
        <small data-type={item.type}>{item.type === "text" ? "Note" : item.type}</small>
        <strong>{item.title}</strong>
        {item.status !== "ready" && <em data-status={item.status}>{item.status}</em>}
        <time dateTime={item.date}>{item.date}</time><span aria-hidden="true">+</span>
      </summary>
      <article>
        {item.url && <a href={item.url} target="_blank" rel="noopener noreferrer">{item.url} ↗</a>}
        {item.summary && <section className="digest">
          <h3>AI summary</h3>
          {item.summary}
        </section>}
        {item.tags.length > 0 && <div className="topics">
          {item.tags.map(tag => <button type="button" key={tag}
            aria-pressed={activeTag.toLowerCase() === tag.toLowerCase()}
            onClick={() => setActiveTag(current => current.toLowerCase() === tag.toLowerCase() ? "" : tag)}>{tag}</button>)}
        </div>}
        {item.summary ? item.text && <details className="original">
          <summary>{item.type === "audio" ? "Read transcript" : "Read original text"}</summary>{item.text}
        </details> : item.text || (item.status === "processing" ? "Processing. Refresh to check again." : "No extracted text available.")}
      </article>
    </details>)}
    </>}
  </section>;
}
