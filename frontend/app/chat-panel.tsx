"use client";

import {RecallAnswer} from "./answer-mode";
import {useReplyStyle} from "./reply-style";
import {usePrompt} from "./use-prompt";
import {ContextEditor,ContextTrace} from "./context-editor";
import {createPortal} from "react-dom";
import {RecentChats} from "./recent-chats";
import {Signature} from "./signature";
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
import { useImperativeHandle, type RefObject, useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import type { chat as sendChat, library } from "./session";
import type { ChatRequest, Turn } from "./chat-api";

type Items = Extract<Awaited<ReturnType<typeof library>>, { state: "ready" }>["items"];

type PanelProps = {
  recentSlot:HTMLDivElement|null; closeDrawer:()=>void;
  initialId: string;
  remember: (id:string) => void;
  jump: RefObject<(() => boolean) | null>;
  scope: string;
  visible: boolean;
  chat: typeof sendChat;
  items: Items;
};

export function ChatPanel({ recentSlot,closeDrawer,chat, items, scope, visible, jump, initialId, remember }: PanelProps) {
  const router = useRouter();
  const [selected, setSelected] = useState(initialId);
  const id = selected || null;
  const [pinned,setPinned]=useState<boolean>();
  const [loaded, setLoaded] = useState(!initialId);
  const restored = useRef(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [revision,refreshChats]=useState(0);
  const search=useRef<HTMLDialogElement>(null);
  const [custom, setCustom] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const title = chatTitle(turns[0]?.question, custom);
  const [more, setMore] = useState(false);

  const [newTitle, setNewTitle] = useTabField(scope, "newChatTitle", "", 80);
  // Empty follows the latest saved turn. "all" is an explicit whole-library choice.
  const [draftLinks,setDraftLinks]=useTabField(scope,"draftLinks","",140);
  const [draftProject,setDraftProject]=useTabField(scope,"draftLinkProject","",36);
  const [storedProject,setStoredProject]=useState<string|null>(null);

  const [stored,setStored]=useState<string[]>([]);
  const [combine,showContext]=useState<{target?:string|null;source?:string}>();
  const draftIds=draftLinks?draftLinks.split(","):[];
  const links=id?stored:draftIds;
  const [chosen,changeSelection]=useTabField(scope,"selection:"+(initialId||"new"),"",400);
  const project=!chosen?turns.at(-1)?.result.project:undefined;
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
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const messageBox=useRef<HTMLTextAreaElement>(null);
  const promptState=usePrompt({box:messageBox,chat,scope,id,links,keyName:initialId?"draft:"+initialId:"draft",
    active:visible,ready:loaded&&!more&&!busy&&!editing&&!(!initialId&&id&&!error),
    dismiss:()=>{search.current?.close();closeDrawer()},clearError:()=>setError("")});
  const {draft,setDraft,refs}=promptState;
  const linkProject=refs.length?promptState.status?.project??null:id?storedProject:draftProject||null;
  // On the first successful send Next replaces this composer with the ID-keyed one.
  // Do not open a transient editor or accept a new draft in the outgoing form.
  const switching=!!(visible&&!initialId&&id&&!busy&&!error&&!draft&&!editing);
  const replyStyle=useReplyStyle(scope,visible,draft,!!refs.length,!!busy||editing||switching);
  const blocked=switching||replyStyle.blocked||promptState.checking||!!promptState.status?.error||damaged||!!(promptState.ids.length&&linkProject&&selection)||selection?.ids.some(key=>!items.some(i=>i.id===key&&i.status==="ready"));
  const lock = useRef(false);
  const log = useRef<HTMLDivElement>(null);
  const sources = useMemo(()=>new Map(items.map(item => [item.id, item])),[items]);

  useEffect(()=>{
    function open(event:Event){
      if(lock.current||editing)return;
      search.current?.close();
      showContext((event as CustomEvent).detail);
    }
    window.addEventListener("sb-link-chat",open);
    return ()=>window.removeEventListener("sb-link-chat",open);
  },[editing]);

  function showLatest() {
    requestAnimationFrame(() => {
      const node=log.current;
      if(node?.getClientRects().length)window.scrollTo({top:node.querySelector(".exchange")?document.documentElement.scrollHeight:0,behavior:"instant"});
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
            if(input.links?.length){
              setCustom(newTitle.trim()||null);setStored(input.once?input.links.slice(0,-input.once):input.links);setStoredProject(input.contextProject??null);setDraftLinks("");setDraftProject("");
            }else if (newTitle.trim()) {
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
        refreshChats(n=>n+1);
        if(!failure)replyStyle.clear();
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
        if(input.kind==="delete"||input.kind==="rename"&&!editing||input.kind==="pin")throw Error(data.error);
        setError(data.error);
      } else if ("deleted" in data || "pinned" in data || "renamed" in data) {
        if ("pinned" in data && input.kind==="pin" && input.id===id) setPinned(data.pinned);
        if ("deleted" in data && data.deleted === id) {
          setStored([]);changeSelection("");setSelected(""); setPinned(undefined); setTurns([]); setMore(false); setCustom(null); setLoaded(true); remember("");
          if (initialId && visible) router.replace("/chat");
        }
        if ("renamed" in data && input.kind === "rename" && input.id === id) {
          setCustom(data.renamed);
          setEditing(false);
        }
        refreshChats(n=>n+1);
      } else if ("turns" in data && input.kind === "open") {
        setLoaded(true);
        setSelected(input.id);
        setStored(data.contextIds??[]);setStoredProject(data.contextProject??null);setPinned(data.isPinned);
        setCustom(data.customTitle ?? null);
        setTurns(input.offset ? [...turns, ...data.turns] : data.turns);
        setMore(data.turns.length === 50);
        showLatest();
      }
    } catch (error) {
      if(input.kind==="delete"||input.kind==="rename"&&!editing||input.kind==="pin")throw error;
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
    if (visible) showLatest();
  }, [visible]);

  return <section className="chatBox" aria-label="Library chat">
    {recentSlot&&createPortal(<RecentChats chat={chat} scope={scope} current={visible?id:null}
      revision={revision} search={search} draft={!!draft.trim()} busy={!!busy||editing} run={run}
      open={row=>{
        if(lock.current||editing)return;
        search.current?.close();closeDrawer();
        if(visible&&row.id===initialId){
          if(!loaded)void run({kind:"open",id:row.id,offset:0});
          else showLatest();
        }else router.push(detail("chat",row.id));
      }}/>,recentSlot)}
    {combine&&<ContextEditor start={combine} scope={scope} chat={chat} draftIds={draftIds} draftTitle={newTitle}
      close={()=>showContext(undefined)} done={(target,ids,group,next)=>{
        if(!target){
          setDraftLinks(ids.join(","));setDraftProject(ids.length&&group?group:"");if(next)setNewTitle(next);
        }else if(target===id){
          setStored(ids);setStoredProject(group);if(next)setCustom(next);
        }
        refreshChats(n=>n+1);showContext(undefined);closeDrawer();setError("");
        if(target!==id||!visible)requestAnimationFrame(()=>router.push(target?detail("chat",target):"/chat"));
      }}/>}
    <div className="chatNav">
      <h2 dir="auto" data-collect-id={loaded&&id&&!busy&&!editing?id:undefined} data-collect-type="chat" data-collect-title={title}>{id ? title : "Chat"}</h2>
      <div>
        {loaded && id && !editing && <span className="currentActions">
          <ChatActionsMenu key={id} current reset={!!custom} row={{id,title,pinned}} busy={!!busy}
            protectDraft={!!draft.trim()} run={run}/>
        </span>}
        <button type="button" className="icon" aria-label="Search conversations" title="Search chats"
          onClick={()=>search.current?.showModal()}><Icon name="search"/></button>
        <button className="outline" disabled={!!busy || editing || (!initialId && (!!draft.trim()||!!draftLinks))} onClick={() => {
          if (initialId) { router.push("/chat"); return; }
          changeSelection("");setNewTitle("");setCustom(null);setSelected("");setPinned(undefined);setTurns([]);setDraft("");setMore(false);setError("");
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
    {!loaded && !busy && initialId && <button className="outline"
      onClick={() => void run({kind:"open", id:initialId, offset:0})}>Retry conversation</button>}
    <div className="conversation" hidden={!loaded} data-empty={!turns.length}>
      <div className="chatLog" key={id} ref={log} role="log" aria-label="Conversation">
        {!turns.length && <div className="chatStart">
          <div className="mindMark"><Signature/></div>
          <h1>{selection?.mode==="compare"?"Compare your sources":"What’s on your mind?"}</h1>
          <p>{selection?.mode==="compare"?"What would you like to compare across the selected sources?":selection?"Ask about your selected sources. Answers include the supporting passages.":"Ask a question across your library, or choose specific sources."}</p>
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
          {result.linked&&<ContextTrace linked={result.linked} chat={chat} scope={scope}/>}
          {result.project&&<p className="scopeStamp">Project · {result.project.name} · {result.project.nested?"Including subprojects":"This project only"} · {result.project.count} ready</p>}
          {result.selection&&<p className="scopeStamp">{result.selection.mode==="compare"?"Compared":"Selected"} · {result.selection.ids.map(key=>sources.get(key)?.title??"Unavailable item").join(" · ")}</p>}
          <h3><Icon name={result.status === "answered" ? "filter" : "search"}/>{result.status === "answered" ? result.project?"From project files":result.selection?"From selected sources":"From your library" : "More context needed"}</h3>
          <RecallAnswer key={question} answer={result.answer} available={result.status==="answered"&&result.citations.length>0}/>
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
        <form className="askBar" data-prompt-target={visible&&!busy&&!editing?"yes":undefined} onSubmit={event => {
          event.preventDefault();
          if (draft.trim()&&!blocked) void run({ kind: "ask", id, question: draft,style:replyStyle.style,...(promptState.ids.length?{links:promptState.ids,once:refs.length||undefined,contextProject:linkProject,contextTitle:!id?newTitle.trim():undefined}:project?{project:{id:project.id,nested:project.nested}}:{}),...(selection?{selection}:{}) });
        }}>
          {!id && <details className="nameOption"><summary title="Name chat"><Icon name="edit"/>{newTitle||"Name chat"}</summary><input className="nameField" aria-label="New chat title" maxLength={80}
            placeholder="Name this chat (optional)" value={newTitle} readOnly={!!busy}
            onChange={event => setNewTitle(event.target.value)} /></details>}
          <div className="replyTools"><button type="button" className="contextButton" data-linked={!!links.length} disabled={!!busy||editing||switching} onClick={()=>showContext({target:id})}>
            <Icon name="chat"/>Chat context{links.length?" · "+links.length:""}</button>{replyStyle.trigger}</div>
          {replyStyle.info}
          {promptState.ids.length&&linkProject?<div className="rangeBar"><Icon name="folder"/><span>{promptState.status?.name||project?.name||"Linked project"} · This project only</span>
            {selection&&<button type="button" onClick={()=>changeSelection("all")}>Clear file selection</button>}</div>:
           project?<div className="rangeBar"><Icon name="folder"/><span>{project.name} · {!links.length&&project.nested?"Including subprojects":"This project only"}</span>
            {!links.length&&<button type="button" disabled={!!busy} onClick={()=>changeSelection("all")}>Use all</button>}</div>:<SourcePicker items={items} current={selection} busy={!!busy||switching} choose={next=>{
            changeSelection(next?JSON.stringify(next):"all");setError("");
          }}/>}
          {damaged&&<p role="alert">Choose your sources again or <button type="button" onClick={()=>changeSelection("all")}>use the whole library</button>.</p>}
          {!!refs.length&&<div className="promptRefs" aria-label="Chats referenced for this message">
            <small>This message</small>
            {refs.map(r=><button type="button" key={r.id} disabled={!!busy} title={r.token}
               aria-label={"Remove reference "+r.token} onClick={()=>promptState.remove(r)}>
              <Icon name="chat"/><span dir="auto">{r.token.slice(1)}</span><Icon name="close"/></button>)}
          </div>}
          {promptState.hint&&<div role="status" className="refHint">{promptState.hint}</div>}
          {promptState.checking&&!busy&&<div className="refHint" role="status">Checking chat access…</div>}
          {promptState.status?.error&&<div role="alert" className="refHint">{promptState.status.error} <button type="button" onClick={promptState.recheck}>Retry</button></div>}
          <textarea ref={messageBox} rows={2} maxLength={1000} required readOnly={!!busy||switching} aria-label="Ask your library"
            placeholder={project?"Ask this project…":selection?.mode==="compare"?"What should I compare?":selection?"Ask only these sources…":turns.length ? "Ask a follow-up…" : "Ask SecondBrain…"}
            value={draft} onChange={event => setDraft(event.target.value,event.target.selectionEnd)}
            onKeyDown={event => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                event.currentTarget.form?.requestSubmit();
              }
            }} />
          <div className="savebar"><span>{draft.length} / 1000{!refs.length&&questions(draft).length > 1 && " · " + questions(draft).length + " questions"}</span>
            {draft && <button type="button" disabled={!!busy} onClick={() => setDraft("")}>Clear draft</button>}
            <button className="primary" disabled={!!busy || !!blocked || !draft.trim()}>{selection?.mode==="compare"?"Compare":"Ask"}<Icon name="send"/></button>
          </div>
        </form>}
    </div>
    <div role="status" className={error ? "error" : "notice"}>{error || busy}</div>
  </section>;
}
