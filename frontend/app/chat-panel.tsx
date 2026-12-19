"use client";

import { Icon } from "./art";
import { askSequence, questions } from "./questions";
import { chatTitle } from "./chat-title";
import { useTabField } from "./tab-state";
import { useImperativeHandle, type RefObject, useEffect, useEffectEvent, useRef, useState } from "react";
import type { chat as sendChat, library } from "./session";
import type { ChatRequest, Conversation, Turn } from "./chat-api";

type Items = Extract<Awaited<ReturnType<typeof library>>, { state: "ready" }>["items"];

export function ChatPanel({ chat, items, scope, visible, jump }: { jump: RefObject<((key: string) => boolean) | null>; scope: string; visible: boolean; chat: typeof sendChat; items: Items }) {
  const [selected, setSelected] = useTabField(scope, "chat", "", 36);
  const id = selected || null;
  const restored = useRef(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [history, setHistory] = useState<Conversation[] | null>(null);
  const [custom, setCustom] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [query, setQuery] = useState("");
  const [applied, setApplied] = useState("");
  const title = chatTitle(turns[0]?.question, custom);
  const [more, setMore] = useState(false);
  const [moreChats, setMoreChats] = useState(false);
  const [draft, setDraft] = useTabField(scope, "draft");
  const [newTitle, setNewTitle] = useTabField(scope, "newChatTitle", "", 80);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const lock = useRef(false);
  const log = useRef<HTMLDivElement>(null);
  const sources = new Map(items.map(item => [item.id, item]));

  function showLatest() {
    requestAnimationFrame(() => {
      if (log.current) log.current.scrollTop = log.current.scrollHeight;
    });
  }

  useImperativeHandle(jump, () => (key: string) => {
    if (lock.current || draft.trim() || editing) return false;
    restored.current = true;
    setHistory(null);
    void run({ kind: "open", id: key, offset: 0 });
    return true;
  });

  async function run(input: ChatRequest) {
    if (lock.current) return;
    lock.current = true;
    setBusy(input.kind === "ask" ? "Checking your saved items…" : input.kind === "rename" ? "Saving title…" : "Loading saved chats…");
    setError("");
    try {
      if (input.kind === "ask") {
        let first = !input.id;
        let renameFailed = false;
        const failure = await askSequence(input, async request => {
          const reply = await chat(request, scope);
          if (first && "turn" in reply) {
            first = false;
            if (newTitle.trim()) {
              const named = await chat({ kind: "rename", id: reply.id, title: newTitle.trim() }, scope).catch(() => null);
              if (named && "renamed" in named) setCustom(named.renamed);
              else renameFailed = true;
            }
            setNewTitle("");
          }
          return reply;
        }, setBusy, (key, turn, remaining) => {
          setSelected(key);
          setTurns(previous => [...previous, turn]);
          setDraft(remaining);
          showLatest();
        });
        if (failure?.id) {
          setSelected(failure.id);
          if (newTitle.trim()) {
            setName(newTitle.trim());
            setNewTitle("");
            setEditing(true);
          }
        }
        setError([failure?.error, renameFailed && "Chat saved. Use Rename to retry the title."].filter(Boolean).join(" "));
        return;
      }
      const data = await chat(input, scope);
      if ("error" in data) {
        if (data.id) setSelected(data.id);
        setError(data.error);
      } else if ("renamed" in data) {
        setCustom(data.renamed);
        setEditing(false);
      } else if ("sessions" in data && input.kind === "list") {
        const rows = input.offset ? [...(history ?? []), ...data.sessions] : data.sessions;
        setHistory(Array.from(new Map(rows.map(row => [row.id, row])).values()));
        setApplied(input.query?.trim() ?? "");
        setQuery(input.query?.trim() ?? "");
        setEditing(false);
        setMoreChats(data.sessions.length === 50);
      } else if ("turns" in data && input.kind === "open") {
        setSelected(input.id);
        setCustom(data.customTitle ?? null);
        setTurns(input.offset ? [...turns, ...data.turns] : data.turns);
        setMore(data.turns.length === 50);
        setHistory(null);
        showLatest();
      }
    } catch {
      setError("Connection interrupted. Check saved chats before retrying.");
    } finally {
      setBusy("");
      lock.current = false;
    }
  }

  const restoreChat = useEffectEvent(() => {
    if (id) void run({ kind: "open", id, offset: 0 });
  });
  useEffect(() => {
    if (!visible || restored.current) return;
    restored.current = true;
    restoreChat();
  }, [visible]);
  useEffect(() => {
    if (visible && !history) showLatest();
  }, [visible, history]);

  return <section className="chatBox" aria-label="Library chat">
    <div className="chatNav">
      <h2 dir="auto">{history ? "Saved chats" : id ? title : "Ask your library"}</h2>
      <div>
        {id && !history && !editing && <button type="button" className="outline" disabled={!!busy}
          onClick={() => { setName(title); setEditing(true); setError(""); }}>Rename</button>}
        <button className="outline" disabled={!!busy || editing} aria-expanded={history !== null}
          onClick={() => history ? setHistory(null) : void run({ kind: "list", query: applied, offset: 0 })}>
          {history ? "Back" : "Saved chats"}
        </button>
        <button className="outline" disabled={!!busy || editing || !!draft.trim()} onClick={() => {
          setNewTitle(""); setCustom(null); setQuery(""); setApplied(""); setSelected(""); setTurns([]); setDraft(""); setHistory(null); setMore(false); setError("");
        }}><Icon name="plus"/>New chat</button>
      </div>
    </div>
    {editing && id && <form className="historyControls" onSubmit={event => {
      event.preventDefault();
      if (name.trim()) void run({ kind: "rename", id, title: name.trim() });
    }}>
      <input value={name} aria-label="Conversation title" maxLength={80} required readOnly={!!busy}
        onChange={event => setName(event.target.value)} onKeyDown={event => {
          if (event.key === "Escape" && !busy) setEditing(false);
        }} />
      <div className="savebar">
        {custom && <button type="button" disabled={!!busy} onClick={() => void run({ kind: "rename", id, title: null })}>
          Use automatic title</button>}
        <button type="button" disabled={!!busy} onClick={() => { setEditing(false); setError(""); }}>Cancel</button>
        <button className="primary" disabled={!!busy || !name.trim()}>Save title</button>
      </div>
    </form>}
    {history && <section className="archive" aria-label="Saved conversations">
      <form role="search" className="historyControls" onSubmit={event => {
        event.preventDefault();
        void run({ kind: "list", query: query.trim(), offset: 0 });
      }}>
        <input type="search" maxLength={120} aria-label="Search saved chats" value={query}
          readOnly={!!busy} placeholder="Titles, questions or answers" onChange={event => setQuery(event.target.value)} />
        <button className="outline" disabled={!!busy}>Search</button>
      </form>
      <div className="historyCount">
        <span role="status">{history.length}{moreChats ? "+" : ""} {history.length === 1 && !moreChats ? "chat" : "chats"}
          {applied ? " matching “" + applied + "”" : " · Recent activity first"}</span>
        {applied && <button disabled={!!busy} onClick={() => void run({ kind: "list", offset: 0 })}>Clear search</button>}
      </div>
      {draft.trim() && <p>Go back and clear or send your draft before switching chats.</p>}
      {!history.length && <p>{applied ? "No matching chats. Try a shorter phrase." : "Ask a question to start your first chat."}</p>}
      <div className="chatList">
        {history.map(session => <button key={session.id} disabled={!!busy || !!draft.trim()}
          aria-current={session.id === id ? "true" : undefined}
          onClick={() => void run({ kind: "open", id: session.id, offset: 0 })}>
          <span><strong dir="auto">{session.title}</strong>
            <time dateTime={session.created_at}>{new Date(session.created_at).toLocaleString(undefined,
              { dateStyle: "medium", timeStyle: "short" })}{session.id === id ? " · Current" : ""}</time>
          </span><span aria-hidden="true">→</span>
        </button>)}
      </div>
      {moreChats && <button className="outline" disabled={!!busy}
        onClick={() => void run({ kind: "list", query: applied, offset: history.length })}>Load older chats</button>}
    </section>}
    <div hidden={!!history}>
      <div className="chatLog" key={id} ref={log} role="log" aria-label="Conversation">
        {!turns.length && <div className="chatStart">
          <Icon name="sparkle"/>
          <p>Ask about your notes, links or files. Questions, answers and cited passages are saved to your account.</p>
        </div>}
        {turns.map(({ question, result }, index) => <div className="exchange" key={index}>
          <div className="question" dir="auto">{question}</div>
          <h3><Icon name={result.status === "answered" ? "filter" : "search"}/>{result.status === "answered" ? "From your library" : "More context needed"}</h3>
          <div className="reply" dir="auto">{result.answer}</div>
          {result.citations.map(source => {
            const item = sources.get(source.item_id);
            return <details key={source.label}>
              <summary><small data-type={source.source_type}>{source.source_type === "text" ? "Note" : source.source_type}</small>
                <strong>[{source.label}] {item?.title || source.title || "Saved item"}</strong>
                <span aria-hidden="true">+</span></summary>
              <blockquote dir="auto">{source.excerpt}</blockquote>
              {item?.url && <a href={item.url} target="_blank" rel="noopener noreferrer">Open article ↗</a>}
              {item?.text && item.text !== source.excerpt && <details className="original">
                <summary>Read current saved text</summary>{item.text}
              </details>}
            </details>;
          })}
        </div>)}
      </div>
      {more && id ? <button className="outline" disabled={!!busy}
        onClick={() => void run({ kind: "open", id, offset: turns.length })}>Load next messages</button> :
        <form onSubmit={event => {
          event.preventDefault();
          if (draft.trim()) void run({ kind: "ask", id, question: draft });
        }}>
          {!id && <input className="nameField" aria-label="New chat title" maxLength={80}
            placeholder="Name this chat (optional)" value={newTitle} readOnly={!!busy}
            onChange={event => setNewTitle(event.target.value)} />}
          <textarea rows={2} maxLength={1000} required readOnly={!!busy} aria-label="Ask your library"
            placeholder={turns.length ? "Ask a follow-up…" : "What would you like to know?"}
            value={draft} onChange={event => setDraft(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }} />
          <div className="savebar"><span>{draft.length} / 1000{questions(draft).length > 1 && " · " + questions(draft).length + " questions"}</span>
            {draft && <button type="button" disabled={!!busy} onClick={() => setDraft("")}>Clear draft</button>}
            <button className="primary" disabled={!!busy || !draft.trim()}>Ask<Icon name="send"/></button>
          </div>
        </form>}
    </div>
    <div role="status" className={error ? "error" : "notice"}>{error || busy}</div>
  </section>;
}
