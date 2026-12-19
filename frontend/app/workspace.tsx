"use client";

import { forgetWorkspace, useTabField } from "./tab-state";
import { useRouter } from "next/navigation";
import { useRef, useActionState, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { Explorer } from "./explorer";
import { Icon } from "./art";
import { QuickOpen, Appearance } from "./workspace-tools";
import { Sky } from "./sky";
import { UploadFile } from "./upload-file";
import { KnowledgeMap } from "./knowledge-map";
import { ChatPanel } from "./chat-panel";
import { SemanticSearch } from "./semantic-search";
import type { renameItem, capture as saveItem, chat as sendChat, searchLibrary, library } from "./session";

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
      <form action={signOutAction} onSubmit={forgetWorkspace}><button type="submit">Sign out</button></form>
    </div>
  </div>;
}

export function Login({ action, expired }: {
  action: (previous: string, form: FormData) => Promise<string>;
  expired: boolean;
}) {
  useEffect(() => { forgetWorkspace(); }, []);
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

function Composer({ scope, save, onSaved }: { scope: string; save: typeof saveItem; onSaved: (message: string) => void }) {
  const [tab, setKind] = useTabField(scope, "capture", "text");
  const kind: Kind = tab === "file" || tab === "article" ? tab : "text";
  const [text, setText] = useTabField(scope, "note", "", 100000);
  const [article, setArticle] = useTabField(scope, "link", "", 8192);
  const [noteName, setNoteName] = useTabField(scope, "noteName", "", 120);
  const [linkName, setLinkName] = useTabField(scope, "linkName", "", 120);
  const updateName = kind === "text" ? setNoteName : setLinkName;
  const drafts = { text, article };
  const updateDraft = kind === "text" ? setText : setArticle;
  const [error, setError] = useState("");
  const [busy, start] = useTransition();
  const [uploading, setUploading] = useState(false);
  const router = useRouter();
  const isNote = kind === "text";

  function submit(form: FormData) {
    if (busy || kind === "file") return;
    setError("");
    start(async () => {
      try {
        const result = await save(form);
        if ("error" in result) {
          setError(result.error);
          return;
        }
        updateDraft("");
        updateName("");
        onSaved(!result.labelled ? "Saved. Retry the title using Rename item." : isNote ? "Note saved" : "Link saved");

      } catch {
        setError("Save unconfirmed. Refresh the library before retrying.");
      }
    });
  }

  function edit(value: string) {
    updateDraft(value);
    setError("");
  }

  return <div className="composer" aria-busy={busy || uploading}>
    <div className="modes" role="group" aria-label="Capture type">
      {(["text", "article", "file"] as const).map(mode =>
        <button type="button" key={mode} disabled={busy || uploading} aria-pressed={kind === mode}
          onClick={() => { setKind(mode); setError(""); }}>
          <Icon name={mode === "file" ? "folder" : mode}/>{mode === "text" ? "Note" : mode === "article" ? "Link" : "File"}
        </button>)}
    </div>
    {kind === "file" ? <UploadFile setUploading={setUploading} onSaved={message => {
      onSaved(message);
      router.refresh();
    }} /> : <form action={submit}>
      <input type="hidden" name="kind" value={kind} />
      <input className="nameField" name="title" aria-label={isNote ? "Note title" : "Link title"}
        placeholder={isNote ? "Note title (optional)" : "Link title (optional)"}
        readOnly={busy} maxLength={120} value={isNote ? noteName : linkName}
        onChange={event => updateName(event.target.value)} />
      {isNote ?
        <textarea name="value" aria-label="New note" placeholder="What would you like to remember?"
          rows={5} required maxLength={100000} readOnly={busy}
          value={drafts.text} onChange={event => edit(event.target.value)} /> :
        <input type="url" name="value" aria-label="Article URL" placeholder="https://example.com/article"
          required maxLength={8192} readOnly={busy}
          value={drafts.article} onChange={event => edit(event.target.value)} />}
      <div className="savebar">
        <span role="status" className={error ? "error" : "notice"}>{error}</span>
        <button type="submit" className="primary" disabled={busy || !drafts[kind].trim()}>
          {busy ? "Saving…" : isNote ? "Save note" : "Save link"}
        </button>
      </div>
    </form>}
  </div>;
}

function ItemName({ item, rename }: { item: Items[number]; rename: typeof renameItem }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [busy, start] = useTransition();
  const [error, setError] = useState(false);
  function apply(title: string | null) {
    start(async () => {
      if (await rename(item.id, title).catch(() => false)) setEditing(false);
      else setError(true);
    });
  }
  if (!editing) return <button type="button" className="outline" onClick={() => {
    setValue(item.title.slice(0, 120)); setEditing(true); setError(false);
  }}><Icon name="edit"/>Rename item</button>;
  return <form className="itemName" onSubmit={event => {
    event.preventDefault();
    if (value.trim() && !busy) apply(value.trim());
  }}>
    <input aria-label="Item title" maxLength={120} required readOnly={busy} value={value}
      onChange={event => setValue(event.target.value)} />
    <button className="outline" disabled={busy || !value.trim()}>Save title</button>
    {item.customTitle && <button type="button" disabled={busy} onClick={() => apply(null)}>Use original title</button>}
    <button type="button" disabled={busy} onClick={() => setEditing(false)}>Cancel</button>
    {error && <span role="alert">Could not save title. Refresh and retry.</span>}
  </form>;
}

type ShelfProps = {
  rename: typeof renameItem;
  scope: string; chat: typeof sendChat; search: typeof searchLibrary; items: Items; capture: typeof saveItem;
};
const subscribe = () => () => {};
export function Shelf(props: ShelfProps) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  return mounted ? <Workspace {...props} /> : <section className="shelf" aria-busy="true">Loading library…</section>;
}

function Workspace({ items, rename, capture, search, chat, scope }: ShelfProps) {
  const [selected, setMode] = useTabField(scope, "mode", "filter");
  const jump = useRef<((id: string) => boolean) | null>(null);
  const mode = selected === "map" || selected === "chat" || selected === "search" ? selected : "filter";
  const [type, setType] = useTabField(scope, "type", "all");
  const [activeTag, setActiveTag] = useTabField(scope, "tag");
  const [query, setQuery] = useTabField(scope, "filter");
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
    setMode("filter");
    setActiveTag("");
    setType("all");
    setQuery("");
  }

  const [layout, setLayout] = useTabField(scope, "layout", "explorer");
  const [source, setSource] = useTabField(scope, "sourceId");
  const [openPage, setOpenPage] = useState(false);
  const [jumpVersion, setJumpVersion] = useState(0);
  const [font, setFont] = useTabField(scope, "font", "sans");
  const [motion, setMotion] = useTabField(scope, "motion", "system");
  const [sort, setSort] = useTabField(scope, "sort", "recent");
  const composer = useRef<HTMLDialogElement>(null);
  const reader = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState("");
  const [reading, setReading] = useState("");
  const item = items.find(entry => entry.id === reading);
  const views = { filter: "Library", search: "Semantic search", chat: "Chat", map: "Brain map" };
  if (sort === "title") matches.sort((a,b) => a.title.localeCompare(b.title));
  if (sort === "oldest") matches.reverse();

  function navigate(view: string) {
    setMode(view);
    if (view === "filter") setOpenPage(false);
    setMessage("");
    window.scrollTo(0, 0);
  }
  function chooseTag(tag: string) {
    clearFilters();
    if (mode !== "filter" || activeTag.toLowerCase() !== tag.toLowerCase()) setActiveTag(tag);
    navigate("filter");
  }

  const exploring = layout === "explorer";
  const counts = new Map<string,number>();
  if (!exploring && mode === "filter") {
    for (const entry of items) {
      for (const tag of new Set(entry.tags.map(value => value.toLowerCase()))) {
        counts.set(tag, (counts.get(tag) ?? 0) + 1);
      }
    }
  }
  const layouts = <div className="switcher" role="group" aria-label="Library layout">
    {["explorer","grid","list"].map(view =>
      <button className="icon" key={view} title={view} aria-label={view === "explorer" ? "Explorer view" : view === "grid" ? "Grid view" : "List view"}
        aria-pressed={layout === view} onClick={() => setLayout(view)}><Icon name={view}/></button>)}
  </div>;
  function jumpToFile(id: string) {
    clearFilters();
    setSource(id);
    setLayout("explorer");
    setJumpVersion(n => n+1);
    navigate("filter");
    setOpenPage(true);
  }
  function createItem() {
    setMessage("");
    composer.current?.showModal();
  }
  const controls = <>
        <div className="filters">
          <div className="quick"><Icon name="search"/>
            <input aria-label="Filter your library" type="search" placeholder="Search your library"
              value={query} onChange={event => setQuery(event.target.value)} />
          </div>
          <select aria-label="Item type" value={type} onChange={event => setType(event.target.value)}>
            <option value="all">All types</option>
            {Array.from(new Set(items.map(entry => entry.type))).sort().map(value =>
              <option key={value} value={value}>{typeLabel(value)}</option>)}
          </select>
          <select aria-label="Sort by" value={sort} onChange={event => setSort(event.target.value)}>
            <option value="recent">Newest first</option><option value="oldest">Oldest first</option><option value="title">Title A–Z</option>
          </select>
        </div>
        {(term || activeTag || type !== "all") && <div className="topics">
          {activeTag && <button aria-label={`Clear tag ${activeTag}`} onClick={() => setActiveTag("")}>{activeTag} ×</button>}
          <span aria-live="polite">{matches.length} found</span>
          <button onClick={clearFilters}>Clear filters</button>
        </div>}
  </>;
  return <section className="shelf" data-explorer={exploring} data-mode={mode} data-font={font} data-still={motion === "still"}>
    <aside className="rail">
      <nav aria-label="Workspace">
        {Object.entries(views).map(([key, label]) =>
          <button key={key} title={label} aria-label={label} aria-pressed={mode === key} onClick={() => navigate(key)}>
            <Icon name={key}/><span>{label}</span>
          </button>)}
      </nav>
    </aside>
    <div className="bar">
      <QuickOpen items={items} open={jumpToFile}/>
      <Appearance font={font} setFont={setFont} motion={motion} setMotion={setMotion}/>
      <button className="icon" aria-label="Refresh" title="Refresh library" disabled={refreshing}
        onClick={() => refresh(() => router.refresh())}><Icon name="refresh"/></button>
      <button className="create" aria-label="New item" onClick={createItem}>
        <Icon name="plus"/><span>New item</span>
      </button>
    </div>
    <dialog ref={composer} aria-label="New item" onCancel={event => {
      if (event.currentTarget.querySelector('[aria-busy="true"]')) event.preventDefault();
    }}>
      <div className="dialogHead"><h2><Icon name="plus"/>New item</h2>
        <button className="icon" aria-label="Close" onClick={() => {
          if (!composer.current?.querySelector('[aria-busy="true"]')) composer.current?.close();
        }}><Icon name="close"/></button>
      </div>
      <Composer scope={scope} save={capture} onSaved={notice => {
        composer.current?.close();
        clearFilters();
        navigate("filter");
        setMessage(notice);
      }} />
    </dialog>
    <div className="canvas">
      {(!exploring || mode !== "filter") && <div key={mode} className="hero">
        <Sky/>
        <h1>{views[mode]}</h1>
        {mode === "filter" && <div>{items.length} saved {items.length === 1 ? "item" : "items"}</div>}
      </div>}
      <div role="status" className="notice">{message}</div>
      <div hidden={mode !== "search"}><SemanticSearch scope={scope} visible={mode === "search"} search={search} items={items} /></div>
      <div hidden={mode !== "chat"}><ChatPanel jump={jump} scope={scope} visible={mode === "chat"} chat={chat} items={items} /></div>
      {mode === "map" && <KnowledgeMap chat={chat} items={items} open={id => {
        if (!jump.current?.(id)) return false;
        navigate("chat");
        return true;
      }} />}
      {mode === "filter" && <>
        {exploring ? <Explorer key={jumpVersion} selected={source} select={setSource} reading={openPage} setReading={setOpenPage} items={items} matches={matches} controls={controls} layouts={layouts} openComposer={createItem}
          chooseTag={chooseTag} rename={entry => <ItemName item={entry} rename={rename}/>}/> : <>
        <div className="galleryControls">{controls}{layouts}</div>
        {counts.size > 0 && !activeTag && <div className="popular" role="group" aria-label="Top tags">
          {Array.from(counts).sort((a,b) => b[1]-a[1]).slice(0,8).map(([tag,count]) =>
            <button key={tag} onClick={() => chooseTag(tag)}>#{tag} <span>{count}</span></button>)}
        </div>}
        {!items.length ? <p>Choose New item to save your first note, link or file.</p> :
          !matches.length && <p>No matches. Try another word or clear the filters.</p>}
        <div className={layout === "list" ? "rows" : "cards"}>
          {matches.map(entry => <button key={entry.id} className="tile"
            onClick={() => { setReading(entry.id); reader.current?.showModal(); }}>
            <span className="meta" data-type={entry.type}><Icon name={entry.type}/>{typeLabel(entry.type)}</span>
            <time dateTime={entry.date}>{formatDate(entry.date)}</time>
            <strong>{entry.title}</strong>
            <span className="snippet">{entry.summary || entry.text || entry.url}</span>
            <span className="badges">
              {entry.status !== "ready" && <em data-status={entry.status}>{entry.status}</em>}
              {entry.tags.slice(0,2).map(tag => <span key={tag}>{tag}</span>)}
              {entry.tags.length > 2 && <b>+{entry.tags.length-2}</b>}
              <Icon name="arrow"/>
            </span>
          </button>)}
        </div>
        <dialog ref={reader} aria-label="Saved item" onClose={() => setReading("")}>
          <div className="dialogHead"><h2>{item?.title || "Item unavailable"}</h2>
            <button className="icon" aria-label="Close" onClick={() => reader.current?.close()}><Icon name="close"/></button>
          </div>
          {item && <article>
            <ItemName item={item} rename={rename} />
            {item.url && <a href={item.url} target="_blank" rel="noopener noreferrer">{item.url} ↗</a>}
            {item.summary && <section className="digest">
              <h3>AI summary</h3>
              {item.summary}
            </section>}
            {item.tags.length > 0 && <div className="topics">
              {item.tags.map(tag => <button type="button" key={tag}
                aria-pressed={activeTag.toLowerCase() === tag.toLowerCase()}
                onClick={() => { reader.current?.close(); chooseTag(tag); }}>{tag}</button>)}
            </div>}
            {item.summary ? item.text && <details className="original">
              <summary>{item.type === "audio" ? "Read transcript" : "Read original text"}</summary>{item.text}
            </details> : item.text ? <div>{item.text}</div> : (item.status === "processing" ? "Processing. Refresh to check again." : "No extracted text available.")}
          </article>}
        </dialog>
        </>}
      </>}
    </div>
  </section>;
}

function typeLabel(type: string) {
  if (type === "text") return "Note";
  if (type === "pdf") return "PDF";
  return type[0].toUpperCase() + type.slice(1);
}

const dateLabel = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", year: "numeric", timeZone: "UTC",
});

function formatDate(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : dateLabel.format(date);
}
