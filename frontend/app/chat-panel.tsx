"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { detail } from "./routes";

import { SourcePicker } from "./source-picker";
import {validSelection,type Selection} from "@second-brain/shared/src/chat-scope.mjs";
import { SourceDisclosure } from "./source-content";
import { ChatActionsMenu } from "./chat-actions-menu";
import { Icon } from "./art";
import { askSequence, questions } from "./questions";
import { chatTitle } from "./chat-title";
import { useTabField } from "./tab-state";
import { useImperativeHandle, type RefObject, useEffect, useEffectEvent, useRef, useState } from "react";
import type { chat as sendChat, library } from "./session";
import type { ChatRequest, Conversation, Turn } from "./chat-api";

type Items = Extract<Awaited<ReturnType<typeof library>>, { state: "ready" }>["items"];

type PanelProps = {
  historyWanted:boolean; onHistoryHandled:()=>void;
  initialId: string;
  remember: (id:string) => void;
  jump: RefObject<(() => boolean) | null>;
  scope: string;
  visible: boolean;
  chat: typeof sendChat;
  items: Items;
};

export function ChatPanel({ historyWanted,onHistoryHandled,chat, items, scope, visible, jump, initialId, remember }: PanelProps) {
  const router = useRouter();
  const [selected, setSelected] = useState(initialId);
  const id = selected || null;
  const [pinned,setPinned]=useState<boolean>();
  const [loaded, setLoaded] = useState(!initialId);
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
  const [draft, setDraft] = useTabField(scope, initialId ? "draft:" + initialId : "draft");
  const [newTitle, setNewTitle] = useTabField(scope, "newChatTitle", "", 80);
  // Empty follows the latest saved turn. "all" is an explicit whole-library choice.
  const [chosen,changeSelection]=useTabField(scope,"selection:"+(initialId||"new"),"",400);
  const previous=turns.at(-1)?.result.selection;
  let selection:Selection|undefined=previous;
  let damaged=false;
  if(chosen==="all")selection=undefined;
  else if(chosen){
    try{
      const parsed=JSON.parse(chosen);
      if(validSelection(parsed))selection=parsed;
      else damaged=true;
    }catch{damaged=true}
  }
  const blocked=damaged||selection?.ids.some(key=>!items.some(i=>i.id===key&&i.status==="ready"));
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

  useImperativeHandle(jump, () => () => !lock.current && !draft.trim() && !editing);

  // Wait for the full batch so navigation never restarts a partial submission.
  useEffect(() => {
    if (initialId || !id || busy || error || draft || editing) return;
    if (visible) router.replace(detail("chat", id), { scroll: false });
    else remember(id);
  }, [initialId, id, busy, error, draft, editing, visible, router, remember]);

  async function run(input: ChatRequest) {
    if (lock.current) return;
    lock.current = true;
    setBusy(input.kind === "delete" ? "Deleting chat…" : input.kind === "pin" ? "Updating pin…" : input.kind === "ask" ? "Checking your saved items…" : input.kind === "rename" ? "Saving title…" : "Loading saved chats…");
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
          if(!remaining)changeSelection("");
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
      } else if ("deleted" in data || "pinned" in data || "renamed" in data) {
        if ("pinned" in data && input.kind==="pin" && input.id===id) setPinned(data.pinned);
        if ("deleted" in data && data.deleted === id) {
          changeSelection("");setSelected(""); setPinned(undefined); setTurns([]); setMore(false); setCustom(null); setLoaded(true); remember("");
          if (initialId) router.replace("/chat");
        }
        if ("renamed" in data && input.kind === "rename" && input.id === id) {
          setCustom(data.renamed);
          setEditing(false);
        }
        if (history) {
          if ("deleted" in data) setHistory(history.filter(row => row.id !== data.deleted));
          const page = await chat({ kind:"list", query:applied, offset:0 }, scope).catch(() => null);
          if (page && "sessions" in page) {
            setHistory(page.sessions);
            setMoreChats(page.sessions.length === 50);
            document.querySelector(".chatList")?.scrollTo?.(0, 0);
          } else setError("Change saved. Reopen saved chats to refresh.");
        }
      } else if ("sessions" in data && input.kind === "list") {
        const rows = input.offset ? [...(history ?? []), ...data.sessions] : data.sessions;
        setHistory(Array.from(new Map(rows.map(row => [row.id, row])).values()));
        setApplied(input.query?.trim() ?? "");
        setQuery(input.query?.trim() ?? "");
        setEditing(false);
        setMoreChats(data.sessions.length === 50);
      } else if ("turns" in data && input.kind === "open") {
        setLoaded(true);
        setSelected(input.id);
        setPinned(data.isPinned);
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

  const openHistory=useEffectEvent(()=>{
    if(lock.current)return;
    onHistoryHandled();
    if(!history)void run({kind:"list",query:applied,offset:0});
  });
  useEffect(()=>{
    if(!visible || !historyWanted || busy || editing)return;
    const frame=requestAnimationFrame(()=>openHistory());
    return ()=>cancelAnimationFrame(frame);
  },[visible,historyWanted,busy,editing]);

  return <section className="chatBox" aria-label="Library chat">
    <div className="chatNav">
      <h2 dir="auto">{history ? "Saved chats" : id ? title : "Ask your library"}</h2>
      <div>
        {loaded && id && !history && !editing && <span className="currentActions">
          <ChatActionsMenu key={id} current reset={!!custom} row={{id,title,pinned}} busy={!!busy}
            protectDraft={!!draft.trim()} run={run}/>
        </span>}
        <button className="outline" disabled={!!busy || editing} aria-expanded={history !== null}
          onClick={() => history ? setHistory(null) : void run({ kind: "list", query: applied, offset: 0 })}>
          {history ? "Back" : "Saved chats"}
        </button>
        <button className="outline" disabled={!!busy || editing || (loaded && !!draft.trim())} onClick={() => {
          if (initialId) { router.push("/chat"); return; }
          changeSelection("");setNewTitle(""); setCustom(null); setQuery(""); setApplied(""); setSelected(""); setPinned(undefined); setTurns([]); setDraft(""); setHistory(null); setMore(false); setError("");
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
          {applied ? " matching “" + applied + "”" : " · Pinned first"}</span>
        {applied && <button disabled={!!busy} onClick={() => void run({ kind: "list", offset: 0 })}>Clear search</button>}
      </div>
      {draft.trim() && <p>Go back and clear or send your draft before switching chats.</p>}
      {!history.length && <p>{applied ? "No matching chats. Try a shorter phrase." : "Ask a question to start your first chat."}</p>}
      <div className="chatList">
        {history.map(session => <div className="chatRow" key={session.id}>
          <button className="openChat" disabled={!!busy || (loaded && !!draft.trim())}
          aria-current={session.id === id ? "true" : undefined}
          onClick={() => {
            if (session.id === initialId && !loaded) void run({ kind: "open", id: session.id, offset: 0 });
            else if (session.id === initialId) setHistory(null);
            else router.push(detail("chat", session.id));
          }}>
          <span><strong dir="auto">{session.title}</strong>
            <time dateTime={session.created_at}>{new Date(session.created_at).toLocaleString(undefined,
              { dateStyle: "medium", timeStyle: "short" })}{session.id === id ? " · Current" : ""}</time>
          </span>
          {session.pinned && <svg aria-label="Pinned" role="img" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
            <path d="M14 3l7 7-2 2-2-1-5 5 1 3-1 1-8-8 1-1 3 1 5-5-1-2zM8 16l-5 5"/>
          </svg>}
        </button>
        <ChatActionsMenu row={session} busy={!!busy} protectDraft={session.id === id && !!draft.trim()} run={run}/>
        </div>)}
      </div>
      {moreChats && <button className="outline" disabled={!!busy}
        onClick={() => void run({ kind: "list", query: applied, offset: history.length })}>Load older chats</button>}
    </section>}
    {!loaded && !history && !busy && initialId && <button className="outline"
      onClick={() => void run({kind:"open", id:initialId, offset:0})}>Retry conversation</button>}
    <div hidden={!!history || !loaded}>
      <div className="chatLog" key={id} ref={log} role="log" aria-label="Conversation">
        {!turns.length && <div className="chatStart">
          <Icon name="sparkle"/>
          <p>{selection?.mode==="compare"?"What would you like to compare across the selected sources?":selection?"Ask about your selected sources. Answers include the supporting passages.":"Ask about your notes, links or files. Your account keeps the conversation and cited passages."}</p>
          {selection&&!busy&&!draft&&<div className="prompts"><button type="button"
            onClick={()=>setDraft(selection.mode==="compare"?"Compare the main ideas. Where do the selected sources agree or differ?":"What are the key ideas in the selected sources?")}>
            {selection.mode==="compare"?"Compare the main ideas":"Summarize key ideas"}<Icon name="arrow"/></button></div>}
          {!selection && visible && !draft && !busy && items.length>0 &&
            <div className="prompts" role="group" aria-label="Question starters">
              {Array.from(new Set(items.flatMap(row=>row.tags))).filter(tag=>tag.length<=28).slice(0,3).map((tag,i)=>{
                const prompt=["What are the key ideas about "+tag+"?","How do my sources explain "+tag+"?","Give me a revision question on "+tag+"."][i];
                return <button key={tag} type="button" onClick={()=>{
                  setDraft(prompt);
                  log.current?.closest("section")?.querySelector("textarea")?.focus();
                }}>{prompt}<Icon name="arrow"/></button>;
              })}
            </div>}
        </div>}
        {turns.map(({ question, result }, index) => <div className="exchange" key={index}>
          <div className="question" dir="auto">{question}</div>
          {result.selection&&<p className="scopeStamp">{result.selection.mode==="compare"?"Compared":"Selected"} · {result.selection.ids.map(key=>sources.get(key)?.title??"Unavailable item").join(" · ")}</p>}
          <h3><Icon name={result.status === "answered" ? "filter" : "search"}/>{result.status === "answered" ? result.selection?"From selected sources":"From your library" : "More context needed"}</h3>
          <div className="reply" dir="auto">{result.answer}</div>
          {result.citations.map(source => {
            const item = sources.get(source.item_id);
            return <details key={source.label}>
              <summary><small data-type={source.source_type}>{source.source_type === "text" ? "Note" : source.source_type}</small>
                <strong>[{source.label}] {item?.title || source.title || "Saved item"}</strong>
                <span aria-hidden="true">+</span></summary>
              <blockquote dir="auto">{source.excerpt}</blockquote>
              {item && <Link href={detail("filter", item.id)} prefetch={false}>Open in library →</Link>}
              {item?.url && <a href={item.url} target="_blank" rel="noopener noreferrer">Open article ↗</a>}
              {item && <SourceDisclosure item={item} label="Read current saved text"/>}
            </details>;
          })}
        </div>)}
      </div>
      {more && id ? <button className="outline" disabled={!!busy}
        onClick={() => void run({ kind: "open", id, offset: turns.length })}>Load next messages</button> :
        <form onSubmit={event => {
          event.preventDefault();
          if (draft.trim()&&!blocked) void run({ kind: "ask", id, question: draft,...(selection?{selection}:{}) });
        }}>
          {!id && <input className="nameField" aria-label="New chat title" maxLength={80}
            placeholder="Name this chat (optional)" value={newTitle} readOnly={!!busy}
            onChange={event => setNewTitle(event.target.value)} />}
          <SourcePicker items={items} current={selection} busy={!!busy} choose={next=>{
            changeSelection(next?JSON.stringify(next):"all");setError("");
          }}/>
          {damaged&&<p role="alert">Choose your sources again or <button type="button" onClick={()=>changeSelection("all")}>use the whole library</button>.</p>}
          <textarea rows={2} maxLength={1000} required readOnly={!!busy} aria-label="Ask your library"
            placeholder={selection?.mode==="compare"?"What should I compare?":selection?"Ask only these sources…":turns.length ? "Ask a follow-up…" : "What would you like to know?"}
            value={draft} onChange={event => setDraft(event.target.value)}
            onKeyDown={event => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }} />
          <div className="savebar"><span>{draft.length} / 1000{questions(draft).length > 1 && " · " + questions(draft).length + " questions"}</span>
            {draft && <button type="button" disabled={!!busy} onClick={() => setDraft("")}>Clear draft</button>}
            <button className="primary" disabled={!!busy || !!blocked || !draft.trim()}>{selection?.mode==="compare"?"Compare":"Ask"}<Icon name="send"/></button>
          </div>
        </form>}
    </div>
    <div role="status" className={error ? "error" : "notice"}>{error || busy}</div>
  </section>;
}
