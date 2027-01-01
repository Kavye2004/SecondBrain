"use client";
import {ExportPanel} from "./export-panel";
import {DuplicateReview} from "./duplicate-review";
import {LibraryTrash,UndoMove,restoreMessage,type Moved} from "./library-trash";
import type {Ticket,Restored} from "@second-brain/shared/src/trash.mjs";
import {CollectionDrag} from "./collection-drag";
import {Panel} from "./panel";

import { ProfileEditor } from "./profile-editor";
import { forgetWorkspace, useTabField } from "./tab-state";
import Link from "next/link";
import { createContext, useContext, type ReactNode } from "react";
import { paths, route, detail, validId, type View } from "./routes";
import { usePathname, useRouter } from "next/navigation";
import {Paged} from "./paging";
import {CARD_ROWS} from "./windowed";
import { useMemo, useRef, useEffect, useState, useSyncExternalStore, useTransition } from "react";
import { Explorer, FileTree } from "./explorer";
import { ItemActions } from "./delete-button";
import { MetadataRevision, Scope, useBodyFilter, ReadSource } from "./source-content";
import { ThemeToggle } from "./theme-picker";
import { VideoReader } from "./video-reader";
import { Thread } from "./signature";
import {PaneFrame,Divider,LayoutControls} from "./panes";
import { Icon } from "./art";
import { QuickOpen, Preferences } from "./workspace-tools";

import { UploadFile } from "./upload-file";
import dynamic from "next/dynamic";
const Collections=dynamic(()=>import("./collections").then(m=>m.Collections));
const MetadataEditor=dynamic(()=>import("./metadata-editor").then(m=>m.MetadataEditor));
const CollectEntry=dynamic(()=>import("./collections").then(m=>m.CollectEntry));
const ProjectPage=dynamic(()=>import("./projects").then(m=>m.ProjectPage));
const ProjectMover=dynamic(()=>import("./projects").then(m=>m.ProjectMover));
const KnowledgeMap=dynamic(()=>import("./knowledge-map").then(m=>m.KnowledgeMap),{loading:()=> <p>Opening Brain Map…</p>});
import { ChatPanel } from "./chat-panel";
import { SemanticSearch } from "./semantic-search";
import type { renameItem, capture as saveItem, chat as sendChat, searchLibrary, library } from "./session";

type ReadyLibrary = Extract<Awaited<ReturnType<typeof library>>, { state: "ready" }>;
type Items = ReadyLibrary["items"];

function Avatar({ profile }: { profile: ReadyLibrary["profile"] }) {
  const [broken, setBroken] = useState(false);
  return <span className="avatar" aria-hidden="true">
    {profile?.avatar && !broken ?
      // eslint-disable-next-line @next/next/no-img-element -- allowlisted Google thumbnail, no proxy or referrer
      <img alt="" src={profile.avatar} referrerPolicy="no-referrer" onError={() => setBroken(true)} /> :
      profile?.initials ?? "?"}
  </span>;
}

export function AccountMenu({ profile, signOutAction }: {
  profile: ReadyLibrary["profile"];
  signOutAction: () => Promise<void>;
}) {
  const [expanded, setExpanded] = useState(false);
  const panel=useRef<HTMLDialogElement>(null);
  return <div className="account">
    <button className="accountTrigger" type="button" aria-haspopup="dialog" onClick={()=>panel.current?.showModal()}
      aria-label={profile ? "Account for " + profile.email : "Account"}>
      <Avatar profile={profile} />
      <span className="accountLabel">{profile?.email ?? "Account"}</span>
      <span className="caret" aria-hidden="true" />
    </button>
    <Panel id="accountPanel" aria-label="Account" ref={panel} onClose={()=>setExpanded(false)}>
      <button className="icon panelX" aria-label="Close account" onClick={()=>panel.current?.close()}><Icon name="close"/></button>
      {profile ? <>
        <div className="identity">
          <Avatar profile={profile} />
          <div><strong dir="auto">{profile.name}</strong><div>{profile.email}</div></div>
        </div>
        <button className="profileToggle" type="button" aria-expanded={expanded}
          aria-controls="profileDetails" onClick={() => setExpanded(!expanded)}>
          Profile <span className="caret" aria-hidden="true" />
        </button>
        <dl id="profileDetails" hidden={!expanded}>
          <dt>Display name</dt><dd dir="auto">{profile.name}</dd>
          {profile.username && <><dt>Username</dt><dd>@{profile.username}</dd></>}
          <dt>Email address</dt><dd>{profile.email}</dd>
          {profile.since && <><dt>Member since</dt><dd>{profile.since}</dd></>}
        </dl>
      </> : <p>Account details unavailable. Refresh to try again.</p>}
      {profile?.incomplete && <Link className="settingsLink" href="/complete-profile" prefetch={false}>Finish profile</Link>}
      <Link className="settingsLink" href="/settings" prefetch={false}
        onClick={() => panel.current?.close()}>Settings</Link>
      <form action={signOutAction} onSubmit={forgetWorkspace}><button type="submit">Sign out</button></form>

    </Panel>
  </div>;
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
    {!busy&&!uploading&&<Link prefetch={false} href="/share" className="openShare"
      onClick={e=>e.currentTarget.closest("dialog")?.close()}><Icon name="share"/>Share to Library<Icon name="arrow"/></Link>}
  </div>;
}

// The layout owns long-lived drafts and requests. Each page selects its own content.
const PageContent = createContext<Partial<Record<View, ReactNode>>>({});
export function WorkspaceView({view}: {view: View}) {
  return useContext(PageContent)[view] ?? null;
}

type ShelfProps = {
  profile: ReadyLibrary["profile"];
  outlet: ReactNode;
  rename: typeof renameItem;
  scope: string; chat: typeof sendChat; search: typeof searchLibrary; items: Items; capture: typeof saveItem;
};
const subscribe = () => () => {};
export function Shelf(props: ShelfProps) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  return mounted ? <Scope.Provider value={props.scope}><Workspace {...props} /></Scope.Provider> : <section className="early">
    <h1>Library · {props.items.length} saved</h1>
    <p>Preparing controls… <a href="">Reload page</a></p>
    {props.items.slice(0,8).map(row=><Link prefetch={false} key={row.id} href={detail("filter",row.id)}>{row.title}</Link>)}
  </section>;
}

const narrow=()=>window.matchMedia("(max-width: 960px)").matches;
function subscribeWidth(update:()=>void){
 const screen=window.matchMedia("(max-width: 960px)");
 screen.addEventListener("change",update);
 return ()=>screen.removeEventListener("change",update);
}
function Workspace({ profile, outlet, items: catalog, rename, capture, search, chat, scope }: ShelfProps) {
  const [editing,setEditing]=useState<{id:string;title:string}>();
  const [revision,bump]=useState(0);
  useEffect(()=>{
    const open=(e:Event)=>setEditing((e as CustomEvent).detail);
    window.addEventListener("sb-edit-metadata",open);
    return ()=>window.removeEventListener("sb-edit-metadata",open);
  },[]);
  const [collect,setCollect]=useState<{kind:"files"|"chats";id:string;title:string}>();
  useEffect(()=>{
    const open=(e:Event)=>setCollect((e as CustomEvent).detail);
    window.addEventListener("sb-collect",open);
    return ()=>window.removeEventListener("sb-collect",open);
  },[]);
  const [transfer,setTransfer]=useState<{kind:"files"|"chats";id:string;title:string}>();
  useEffect(()=>{
    const open=(e:Event)=>setTransfer((e as CustomEvent).detail);
    window.addEventListener("sb-project-move",open);
    return ()=>window.removeEventListener("sb-project-move",open);
  },[]);
  const [removed,hide]=useState<string[]>([]);
  const items=useMemo(()=>{
    if(!removed.length)return catalog;
    const gone=new Set(removed);
    return catalog.filter(row=>!gone.has(row.id));
  },[catalog,removed]);
  const [collapsed,collapse]=useTabField(scope,"rail","no");
  const [recentSlot,setRecentSlot]=useState<HTMLDivElement|null>(null);
  const [links,setLinks]=useTabField(scope,"connections","show");
  const [art,setArt]=useTabField(scope,"readerArt","thread");
  const mobileNav=useSyncExternalStore(subscribeWidth,narrow,()=>false);
  const [drawer,showDrawer]=useState(false);
  function closeMenu(){
    showDrawer(false);
    document.querySelector<HTMLButtonElement>(".navToggle")?.focus({preventScroll:true});
  }
  useEffect(()=>{
    if(!drawer)return;
    const screen=window.matchMedia("(max-width: 960px)");
    const resized=()=>{if(!screen.matches)showDrawer(false)};
    screen.addEventListener("change",resized);
    document.querySelector<HTMLElement>(".rail a")?.focus();
    const close=(event:KeyboardEvent)=>{
      if(event.defaultPrevented||document.querySelector("dialog[open]"))return;
      if(event.key==="Escape"){event.preventDefault();closeMenu();return}
      if(event.key!=="Tab")return;
      const nodes=Array.from(document.querySelectorAll<HTMLElement>(".rail :is(a[href],button:enabled,input:enabled,select:enabled,[tabindex='0'])"))
        .filter(node=>node.getClientRects().length&&node.tabIndex>=0);
      const start=nodes[0],end=nodes.at(-1);
      if((event.shiftKey&&document.activeElement===start)||(!event.shiftKey&&document.activeElement===end)){
        event.preventDefault();(event.shiftKey?end:start)?.focus();
      }
    };
    window.addEventListener("keydown",close);
    return ()=>{window.removeEventListener("keydown",close);screen.removeEventListener("change",resized)};
  },[drawer]);
  useEffect(()=>{
    if(!drawer)return;
    const outside=(e:PointerEvent)=>{
      if(!(e.target instanceof Element)||e.target.closest(".rail,.navToggle,dialog,.scrim")||document.querySelector("dialog[open]"))return;
      showDrawer(false);
    };
    document.addEventListener("pointerdown",outside,true);
    return ()=>document.removeEventListener("pointerdown",outside,true);
  },[drawer]);
  const pathname = usePathname();
  const {view: mode, id} = route(pathname);
  useEffect(()=>{performance.mark?.("sb-workspace");},[]);
  const [lastChat, rememberChat] = useTabField(scope, "chat", "", 36);
  const canOpenChat = useRef<(() => boolean) | null>(null);
  const [filePanel,setFilePanel]=useTabField(scope,"filePanel","auto");
  const filesOpen=filePanel==="auto"?mode==="filter":filePanel==="open";
  function browseFiles(){
    setFilePanel("open");
    if(window.matchMedia("(max-width: 960px)").matches)showDrawer(true);
    else collapse("no");
    requestAnimationFrame(()=>{
      const toggle=document.querySelector<HTMLButtonElement>(".filesToggle");
      toggle?.focus({preventScroll:true});
      toggle?.scrollIntoView({block:"start"});
    });
  }
  const file = mode === "filter" ? id : "";
  const missing = !!file && (!validId(file) || !items.some(entry => entry.id === file));
  const invalidChat = mode === "chat" && !!id && !validId(id);
  const currentChat = mode === "chat" && !invalidChat ? id : validId(lastChat) ? lastChat : "";
  useEffect(() => {
    if (mode === "chat" && !invalidChat) rememberChat(id);
  }, [mode, id, invalidChat, rememberChat]);
  const [type, setType] = useTabField(scope, "type", "all");
  const [activeTag, setActiveTag] = useTabField(scope, "tag");
  const [query, setQuery] = useTabField(scope, "filter");
  const [refreshing, refresh] = useTransition();
  const router = useRouter();
  const pending = useMemo(()=>items.filter(item => item.status === "processing").map(item => item.id).join(","),[items]);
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
  const body=useBodyFilter(mode==="filter"||filesOpen?term:"");
  const [sort, setSort] = useTabField(scope, "sort", "recent");
  const order=JSON.stringify([term,type,activeTag,sort]);
  const matches=useMemo(()=>{
    if(type==="all"&&!activeTag&&!term&&sort==="recent")return items;
    const ids=new Set(body.data);
    const result=items.filter(item => (type === "all" || item.type === type) &&
      (!activeTag || item.tags.some(tag => tag.toLowerCase() === activeTag.toLowerCase())) &&
      (!term || ids.has(item.id) || [item.title, item.text, item.url, item.summary, ...item.tags].some(field => field?.toLowerCase().includes(term))));
    if (sort === "title") result.sort((a,b) => a.title.localeCompare(b.title));
    if (sort === "oldest") result.reverse();
    return result;
  },[items,activeTag,type,term,sort,body.data]);

  function clearFilters() {
    setActiveTag("");
    setType("all");
    setQuery("");
  }

  const [layout, setLayout] = useTabField(scope, "layout", "explorer");
  const [source, setSource] = useTabField(scope, "sourceId");
  const [jumpVersion, setJumpVersion] = useState(0);
  const [font, setFont] = useTabField(scope, "font", "sans");
  const [size, setSize] = useTabField(scope, "typeSize", "normal");
  const [motion, setMotion] = useTabField(scope, "motion", "system");
  const typography = useRef<HTMLDialogElement>(null);
  const composer = useRef<HTMLDialogElement>(null);
  const reader = useRef<HTMLDialogElement>(null);
  const [message, setMessage] = useState("");
  const [reading, setReading] = useState("");
  const item = items.find(entry => entry.id === reading);
  const views = { filter: "Library", projects:"Projects", collections:"Collections", search: "Semantic search", chat: "Chat", map: "Brain map" };
  const [moved,setMoved]=useState<Moved>();
  const [dupes,reviewPairs]=useState(false);
  const [trashOpen,showTrash]=useState(false);
  function openTrash(){showDrawer(false);setMoved(undefined);showTrash(true)}
  function restored(result:Restored){
    setMoved(undefined);
    hide(ids=>ids.filter(i=>i!==result.id));
    bump(n=>n+1);
    setMessage(restoreMessage(result));
    window.dispatchEvent(new Event("sb-collection-refresh"));
    router.refresh();
  }
  function afterDelete(receipt:Ticket,title:string) {
    const key=receipt.id;
    setMoved({...receipt,title});
    hide(ids=>[...ids,key]);
    if(reading===key) reader.current?.close();
    if(source===key)setSource("");
    if(file===key)router.replace("/library");
    setMessage("");
    window.dispatchEvent(new Event("sb-collection-refresh"));
    router.refresh();
  }
  const actions=(entry:Items[number])=><ItemActions key={entry.id} item={entry} rename={rename} removed={afterDelete}/>;


  function navigate(view: View) {
    router.push(paths[view]);
    setMessage("");
    window.scrollTo(0, 0);
  }
  function chooseTag(tag: string) {
    clearFilters();
    if (mode !== "filter" || activeTag.toLowerCase() !== tag.toLowerCase()) setActiveTag(tag);
    browseFiles();
    navigate("filter");
  }

  const exploring = !!file || layout === "explorer";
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
        aria-pressed={(exploring ? "explorer" : layout) === view} onClick={() => { setLayout(view); showDrawer(false); if (file||mode!=="filter") navigate("filter"); }}><Icon name={view}/></button>)}
  </div>;
  function jumpToFile(id: string) {
    clearFilters();
    openFile(id);
  }
  const pendingFocus=useRef("");
  useEffect(()=>{
    if(file&&file===pendingFocus.current){
      pendingFocus.current="";
      document.querySelector<HTMLElement>(".paper")?.focus({preventScroll:true});
    }
  },[file,jumpVersion]);
  function openFile(id:string) {
    pendingFocus.current=id;
    showDrawer(false);
    setSource(id);
    setLayout("explorer");
    setJumpVersion(n => n+1);
    router.push(detail("filter", id));
  }
  function createItem() {
    setMessage("");
    composer.current?.showModal();
  }
  const controls = <>
        <div className="filters">
          <div className="quick"><Icon name="search"/>
            <input aria-label="Filter your library" type="search" maxLength={1000} placeholder="Filter files and text"
              value={query} onChange={event => { if (file) navigate("filter"); setQuery(event.target.value); }} />
          </div>
          <select aria-label="Item type" value={type} onChange={event => { if (file) navigate("filter"); setType(event.target.value); }}>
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
          <span aria-live="polite">{matches.length} found{term&&!body.data&&!body.error?" · Checking text…":""}</span>
          {term&&body.error&&<button onClick={body.retry}>Text search failed · Retry</button>}
          <button onClick={clearFilters}>Clear filters</button>
        </div>}
  </>;
  const preferences=<><Preferences font={font} setFont={setFont} size={size} setSize={setSize} motion={motion} setMotion={setMotion}/>
    <fieldset><legend>Reader cover</legend>
      {["thread","mountains","plain"].map((v,i)=><button key={v} onClick={()=>setArt(v)} aria-pressed={art===v}>{["Threads","Alpine","Plain"][i]}</button>)}
    </fieldset></>;
  return <MetadataRevision.Provider value={revision}><PaneFrame links={links!=="hide"} toggleLinks={()=>setLinks(links==="hide"?"show":"hide")} collapsed={collapsed==="yes"}><section className="shelf" data-size={size} data-collapsed={collapsed} data-drawer={drawer} data-explorer={exploring} data-mode={mode} data-font={font} data-still={motion === "still"}>
    <button type="button" className="sbSkip" onClick={()=>document.getElementById("workspaceContent")?.focus()}>Skip to content</button>
    <button className="icon navToggle" aria-label="Toggle navigation" aria-controls="navigation" aria-expanded={mobileNav?drawer:collapsed!=="yes"}
      onClick={()=>window.matchMedia("(max-width: 960px)").matches?showDrawer(!drawer):collapse(collapsed==="yes"?"no":"yes")}>
      <Icon name="menu"/>
    </button>
    {drawer&&<button aria-label="Close navigation" className="scrim" tabIndex={-1} onClick={closeMenu}/>}
    <aside className="rail" id="navigation">
      <h3>Workspace</h3>
      {drawer&&<button className="icon drawerX" aria-label="Close menu" onClick={closeMenu}><Icon name="close"/></button>}
      <nav aria-label="Workspace">
        {Object.entries(views).map(([key, label]) =>
          <Link key={key} title={label} aria-label={label} prefetch={false}
            href={paths[key as View]}
            aria-current={mode === key ? "page" : undefined} onClick={() => {showDrawer(false);setMessage("");if(key==="filter")clearFilters();}}>
            <Icon name={key}/><span>{label}</span>
          </Link>)}
      </nav>
      <button type="button" className="binTrigger" title="Duplicate review" aria-label="Duplicates"
        onClick={()=>{showDrawer(false);setMoved(undefined);reviewPairs(true)}}>
        <Icon name="copy"/><span>Duplicates</span>
      </button>
      <button type="button" className="binTrigger" title="Library Trash" aria-label="Trash" onClick={openTrash}>
        <Icon name="trash"/><span>Trash</span>
      </button>
      <section className="files" aria-label="File explorer">
        <div className="filesHead">
          <button className="filesToggle" aria-label="Files" title="Files" aria-controls="sidebarFiles" aria-expanded={filesOpen}
            onClick={()=>{
              if(collapsed==="yes"&&window.innerWidth>960)browseFiles();
              else setFilePanel(filesOpen?"closed":"open");
            }}>
            <Icon name="chevron"/><Icon name="folder"/><span>Files</span><small>{items.length}</small>
          </button>
          {filesOpen&&layouts}
        </div>
        <div id="sidebarFiles" hidden={!filesOpen}>
          {filesOpen&&<>
            {controls}
            <FileTree visible={!mobileNav||drawer||matches.length<=CARD_ROWS} order={order} matches={matches} selected={mode==="filter"&&exploring?(file||matches.find(m=>m.id===source)?.id||matches[0]?.id):undefined}
              select={openFile} rename={actions}/>
          </>}
        </div>
      </section>
      <div className="recentSlot" ref={setRecentSlot}/>
      <Link href="/settings" title="Settings" aria-label="Settings" prefetch={false}
        aria-current={mode==="settings"?"page":undefined} onClick={()=>showDrawer(false)}><Icon name="settings"/><span>Settings</span></Link>
    </aside>
    <Divider pane="rail"/>
    <nav className="mobileRoutes" aria-label="Main pages">
      {Object.entries(views).filter(([key])=>key!=="collections").map(([key,label])=><Link key={key} prefetch={false}
        href={paths[key as View]}
        aria-current={mode===key?"page":undefined} onClick={()=>{showDrawer(false);setMessage("");if(key==="filter")clearFilters()}}>
        <Icon name={key}/>{key==="search"?"Search":key==="map"?"Map":label}
      </Link>)}
    </nav>
    <div className="bar">
      <QuickOpen items={items} open={jumpToFile}/>
      {mode==="filter"&&exploring&&<LayoutControls/>}
      <ThemeToggle/>
      <button className="icon" aria-label="Refresh" title="Refresh library" disabled={refreshing}
        onClick={() => refresh(() => router.refresh())}><Icon name="refresh"/></button>
      <button className="create" aria-label="New item" onClick={createItem}>
        <Icon name="plus"/><span>New item</span>
      </button>
    </div>
    <Panel className="readingTools" ref={typography} aria-label="Reading settings">
      <div className="dialogHead"><h2>Reading settings</h2>
        <button className="icon" aria-label="Close" onClick={()=>typography.current?.close()}><Icon name="close"/></button>
      </div>
      <div className="preferences">{preferences}</div>
      <p className="readingSample">A good question can bring a whole idea back into focus.</p>
      <button className="primary" onClick={()=>typography.current?.close()}>Done</button>
    </Panel>
    <Panel ref={composer} aria-label="New item" onCancel={event => {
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
    </Panel>
    <CollectionDrag key={scope} scope={scope} path={pathname}/>
    {editing&&<MetadataEditor key={editing.id} {...editing} scope={scope} close={()=>setEditing(undefined)}
      done={()=>{setEditing(undefined);bump(n=>n+1);setMessage("Metadata saved.");router.refresh()}}/>}
    {dupes&&<DuplicateReview key={scope} scope={scope} close={()=>reviewPairs(false)} open={jumpToFile} moved={afterDelete}/>}
    {trashOpen&&<LibraryTrash scope={scope} restored={restored} close={()=>showTrash(false)}/>}
    {moved&&<UndoMove key={moved.ticket} scope={scope} restored={restored} moved={moved} open={openTrash} close={()=>setMoved(undefined)}/>}
    {collect&&<CollectEntry entry={collect} scope={scope} close={()=>setCollect(undefined)}/>}
    {transfer&&<ProjectMover {...transfer} scope={scope} close={()=>setTransfer(undefined)} done={()=>{
      setTransfer(undefined);setMessage("Project location updated.");window.dispatchEvent(new Event("sb-project-refresh"));
    }}/>}
    <div className="canvas" id="workspaceContent" tabIndex={-1}>
      <div role="status" className="notice">{message}</div>
      <PageContent.Provider value={{
        collections:<Collections scope={scope} items={items}/>,
        projects:<ProjectPage scope={scope} items={items} chat={chat}/>,
        search: <Heading title={views.search}/>,
        chat: invalidChat ? <Unavailable href="/chat"/> : null,
        settings: <><Heading title="Settings"/>
          <ExportPanel key={scope} scope={scope}/>
          {profile?.fields && <ProfileEditor fields={profile.fields} scope={scope} />}
          {profile?.incomplete && <Link className="settingsLink" href="/complete-profile">Finish profile</Link>}
          <section className="preferences">
          <h2>Appearance</h2>
          <p>Your theme stays in this browser. Reading font and motion apply to this tab.</p>
          {preferences}
        </section></>,
        map: <KnowledgeMap scope={scope} chat={chat} items={items} open={key => {
          if (!canOpenChat.current?.()) return false;
          router.push(detail("chat", key));
          return true;
        }}/>,
        filter: missing ? <Unavailable href="/library"/> : <>
        {!exploring && <Heading title={views.filter} count={items.length}/>}
        {exploring ? <Explorer art={art} key={jumpVersion} selected={file || source}
          select={key => { setSource(key); router.push(detail("filter", key)); }}
          reading={!!file} back={browseFiles} items={items} matches={matches} openComposer={createItem} openType={()=>typography.current?.showModal()}
          chooseTag={chooseTag} rename={actions}/> : <>
        <div className="galleryControls"><button className="outline" onClick={browseFiles}><Icon name="folder"/>Browse files · {matches.length}</button></div>
        {counts.size > 0 && !activeTag && <div className="popular" role="group" aria-label="Top tags">
          {Array.from(counts).sort((a,b) => b[1]-a[1]).slice(0,8).map(([tag,count]) =>
            <button key={tag} onClick={() => chooseTag(tag)}>#{tag} <span>{count}</span></button>)}
        </div>}
        {!items.length ? <p>Choose New item to save your first note, link or file.</p> :
          !matches.length && <p>No matches. Try another word or clear the filters.</p>}
        <div className={layout === "list" ? "rows" : "cards"}>
          <Paged items={matches} key={order} label="files" size={CARD_ROWS}>
          {(entry,rowId) => <div id={rowId} className="tileWrap" key={entry.id}><button className="tile" data-collect-id={entry.id} data-collect-title={entry.title} data-collect-type={entry.type}
            onClick={() => { setReading(entry.id); reader.current?.showModal(); }}>
            <span className="meta" data-type={entry.type}><Icon name={entry.type}/>{typeLabel(entry.type)}</span>
            <time dateTime={entry.date}>{formatDate(entry.date)}</time>
            <strong>{entry.title}{layout==="list"&&entry.status!=="ready"&&<em data-status={entry.status}> · {entry.status}</em>}</strong>
            <span className="snippet">{entry.summary || entry.text || entry.url}</span>
            <span className="badges">
              {entry.status !== "ready" && <em data-status={entry.status}>{entry.status}</em>}
              {entry.tags.slice(0,2).map(tag => <span key={tag}>{tag}</span>)}
              {entry.tags.length > 2 && <b>+{entry.tags.length-2}</b>}
              <Icon name="arrow"/>
            </span>
          </button>{actions(entry)}</div>}
          </Paged>
        </div>
        <Panel ref={reader} aria-label="Saved item" onClose={() => setReading("")}>
          <div className="dialogHead"><h2>{item?.title || "Item unavailable"}</h2>{item && actions(item)}
            <button className="icon" aria-label="Close" onClick={() => reader.current?.close()}><Icon name="close"/></button>
          </div>
          {item && <ReadSource key={item.id+item.status} item={item}>{item=><article>
            <Link href={detail("filter", item.id)} prefetch={false}>Open in Explorer →</Link>
            {item.type==="video" && item.cues.length>0 && <VideoReader id={item.id} title={item.title} cues={item.cues}/>}
            {item.url && <a href={item.url} target="_blank" rel="noopener noreferrer">{item.url} ↗</a>}
            {item.summary && <section className="digest">
              <h3>{item.summaryManual?"Your summary":"AI summary"}</h3>
              {item.summary}
            </section>}
            {item.tags.length > 0 && <div className="topics">
              {item.tags.map(tag => <button type="button" key={tag}
                aria-pressed={activeTag.toLowerCase() === tag.toLowerCase()}
                onClick={() => { reader.current?.close(); chooseTag(tag); }}>{tag}</button>)}
            </div>}
            {item.summary ? item.text && <details className="original">
              <summary>{item.type === "audio" || item.type === "video" ? "Read transcript" : "Read original text"}</summary>{item.text}
            </details> : item.text ? <div>{item.text}</div> : (item.status === "processing" ? "Processing. Refresh to check again." : "No extracted text available.")}
          </article>}</ReadSource>}
        </Panel>
        </>}
        </>,
      }}>{outlet}</PageContent.Provider>
      <div hidden={mode !== "search"}><SemanticSearch scope={scope} visible={mode === "search"} search={search} items={items} /></div>
      <div className="chatPage" hidden={mode !== "chat" || invalidChat}>
        <ChatPanel key={currentChat} initialId={currentChat} remember={rememberChat}
          recentSlot={recentSlot} closeDrawer={()=>showDrawer(false)} jump={canOpenChat} scope={scope} visible={mode === "chat" && !invalidChat} chat={chat} items={items} />
      </div>
    </div>
  </section></PaneFrame></MetadataRevision.Provider>;
}

function Heading({title,count}: {title:string; count?:number}) {
  return <div className="hero"><div className="headingVista"><Thread/></div><h1>{title}</h1>
    {count !== undefined && <div>{count} saved {count === 1 ? "item" : "items"}</div>}
  </div>;
}

function Unavailable({href}: {href:string}) {
  return <section className="empty"><h1>{href === "/chat" ? "Conversation" : "Item"} unavailable</h1>
    <Link className="outline" href={href}>Back to {href.slice(1)}</Link></section>;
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
