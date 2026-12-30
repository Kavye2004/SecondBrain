"use client";
import {Fragment,useState,useRef,useEffect,useLayoutEffect,useMemo,type ReactNode} from "react";
import {useRouter} from "next/navigation";
import {projectTree,type Command,type ProjectBoard,type ProjectNode} from "@second-brain/shared/src/project-tree.mjs";
import {useTabField} from "./tab-state";
import type {chat as sendChat,library} from "./session";
import {Icon} from "./art";
import {Panel} from "./panel";

type Items=Extract<Awaited<ReturnType<typeof library>>,{state:"ready"}>["items"];
type Kind="files"|"chats";
type Entry={id:string;title:string;parent:string|null;date:string;type:string;tags:string[]};
type Tree=ReturnType<typeof projectTree>;
type Hit={id:string;passage:string};
const messages:Record<string,string>={
  NAME_TAKEN:"That folder already exists here. Check Trash or choose another name.",
  PROJECT_CHANGED:"This location or selection changed. Refresh Projects and try again.",
  PROJECT_SETUP:"Projects needs Supabase migration 0020. Your Library is still available.",
  SEARCH_DISABLED:"Enable semantic search to search project files.",
};
async function call(scope:string,cmd:Command){
  const r=await fetch("/project-data",{method:"POST",cache:"no-store",redirect:"error",
    signal:AbortSignal.timeout(45000),headers:{"Content-Type":"application/json","X-Workspace":scope},body:JSON.stringify(cmd)});
  const data=await r.json().catch(()=>null);
  if(!r.ok||!data)throw Error(r.status===401?"Session changed. Reload your workspace.":
    messages[data?.error?.code]??(cmd.op==="search"?"Search unavailable. Check your local models.":"Unable to load or change projects. Check migration 0020 and refresh."));
  return data;
}
function model(board:ProjectBoard){
  const tree=projectTree(board.nodes.map(n=>({...n,owner:"mine"})),"mine");
  const hidden=new Set<string>();
  for(const row of tree.order)if(row.trashed||row.parent&&hidden.has(row.parent))hidden.add(row.id);
  return {tree,hidden,active:tree.order.filter(n=>!hidden.has(n.id))};
}
const amount=(n:number,label:string)=>n+" "+label+(n===1?"":"s");
const path=(tree:Tree,id:string|null)=>tree.path(id).map(n=>n.name).join(" / ");
function useBoard(scope:string){
  const [board,set]=useState<ProjectBoard>();
  const [error,report]=useState("");
  const [reload,refetch]=useState(0);
  useEffect(()=>{
    let live=true;
    const refresh=()=>{report("");refetch(n=>n+1)};
    window.addEventListener("sb-project-refresh",refresh);
    call(scope,{op:"list"}).then(v=>{if(live)set(v)}).catch(e=>{if(live)report(e.message)});
    return ()=>{live=false;window.removeEventListener("sb-project-refresh",refresh)};
  },[scope,reload]);
  return {board,set,error,refresh:()=>window.dispatchEvent(new Event("sb-project-refresh"))};
}

function Modal({title,close,children,pending=false}:{title:string;close:()=>void;children:ReactNode;pending?:boolean}){
  const ref=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const node=ref.current!;node.showModal();node.querySelector("input")?.focus();
    return ()=>node.close();
  },[]);
  return <Panel className="projectModal" aria-label={title} ref={ref} onCancel={e=>{e.preventDefault();if(!pending)close()}}>
    <div className="dialogHead"><h2>{title}</h2><button className="icon" disabled={pending} aria-label="Close project panel" onClick={close}><Icon name="close"/></button></div>
    {children}
  </Panel>;
}

type Operation="create"|"rename"|"move"|"restore"|"trash"|"add"|"transfer"|"actions";
type DialogProps={op:Operation;node?:ProjectNode;data:ProjectBoard;scope:string;kind:Kind;entries:Entry[];ids:string[];
 close:()=>void;nested?:boolean;done:(b:ProjectBoard,nested?:boolean)=>void;open?:(op:Operation)=>void;label?:string};
function Edit({op,node,data,scope,kind,entries,ids,close,done,open,label,nested}:DialogProps){
  const {tree,hidden,active}=useMemo(()=>model(data),[data]);
  const [include,includeChildren]=useState(nested??true);
  const branch=new Set(node?tree.scope(node.id,true):[]);
  const [name,edit]=useState(op==="rename"||op==="restore"?node?.name??"":"");
  const sourceParent=kind==="files"?data.files[ids[0]]:data.chats.find(c=>c.id===ids[0])?.parent;
  const [dest,choose]=useState(op==="transfer"&&ids.length===1&&sourceParent&&!hidden.has(sourceParent)?sourceParent:(op==="move"||op==="restore")&&node?.parent&&!hidden.has(node.parent)?node.parent:"");
  const [picked,pick]=useState<string[]>(ids);
  const [filter,set]=useState("");
  const [error,report]=useState("");
  const [busy,wait]=useState(false);
  const lock=useRef(false);
  const titles={create:"Create project",rename:"Rename project",move:"Move project",restore:"Restore project",
    trash:"Move to project trash",add:kind==="files"?"Add files":"Add chats",transfer:"Move to project",actions:"Project actions"};
  const naming=["rename","create","restore"].includes(op);
  const parent=dest||null;
  const count=Object.values(data.files).filter(f=>branch.has(f)).length;
  const chats=data.chats.filter(c=>c.parent&&branch.has(c.parent)).length;
  const eligible=entries.filter(r=>r.parent!==node?.id&&[r.title,...r.tags].join(" ").toLowerCase().includes(filter.trim().toLowerCase()));
  const [limit,more]=useState(40);
  async function save(){
    if(lock.current)return;
    const id=node?.id??"";
    let cmd:Command;
    switch(op){
      case "create":cmd={op:"create",name:name.trim(),parent:null};break;
      case "rename":cmd={op,id,name:name.trim()};break;
      case "restore":cmd={op,id,name:name.trim(),parent};break;
      case "trash":cmd={op,id};break;
      case "move":cmd={op,id,parent};break;
      case "add":case "transfer":cmd={op:kind,ids:picked,parent:op==="add"?id:parent};break;
      default:return;
    }
    lock.current=true;wait(true);report("");
    try{done(await call(scope,cmd),op==="create"?include:undefined)}
    catch(e){report(e instanceof Error?e.message:"Refresh and retry.");wait(false);lock.current=false}
  }
  return <Modal title={titles[op]} close={close} pending={busy}>
    {op==="actions"?<div className="pmMenu">{(["rename","move","trash"] as const).map(k=>
      <button key={k} onClick={()=>open?.(k)}><Icon name={k==="rename"?"edit":k==="move"?"folder":"trash"}/>{titles[k]}</button>)}</div>:
    <form onSubmit={e=>{e.preventDefault();void save()}}>
      {label&&<p>{label}</p>}
      {node&&op!=="transfer"&&<p>{path(tree,node.id)}</p>}
      {["move","trash","restore"].includes(op)&&<p>{amount(branch.size,"folder")} · {amount(count,"file")} · {amount(chats,"chat")}. {op==="trash"?"Restore the branch anytime. Files stay in Library and chats stay in Recent.":"The branch moves together."}</p>}
      {op==="create"?<>
        <label className="pjName">Project name
          <span><Icon name="folder"/><input aria-label="Project name" required maxLength={90} placeholder="e.g. Exam revision" value={name} onChange={e=>edit(e.target.value)}/></span>
        </label>
        <div className="pjTip"><Icon name="bulb"/><span>Keep files and chats together. Use the folder + button in the project tree to add subprojects.</span></div>
        <label className="pjScope"><input type="checkbox" checked={include} onChange={e=>includeChildren(e.target.checked)}/>
          <span>Include subprojects<small>Sets your current search and chat scope. Change it anytime.</small></span>
        </label>
      </>:naming&&<label>Project name<input aria-label="Project name" required maxLength={90} placeholder="e.g. Graph theory" value={name} onChange={e=>edit(e.target.value)}/></label>}
      {["move","restore","transfer"].includes(op)&&<div className="pjPicker" role="group" aria-label="Choose folder">
        <button type="button" aria-pressed={!dest} onClick={()=>choose("")}><Icon name="filter"/>{op==="transfer"?"Unassigned":"Top level"}{!dest&&<Icon name="check"/>}</button>
        {active.filter(n=>op==="transfer"||!branch.has(n.id)).map(n=>
          <button type="button" key={n.id} aria-pressed={dest===n.id} title={path(tree,n.id)} aria-label={path(tree,n.id)}
            style={{paddingLeft:12+Math.min(n.depth,8)*14}} onClick={()=>choose(n.id)}>
            <Icon name="folder"/><span>{n.name}</span>{dest===n.id&&<Icon name="check"/>}
          </button>)}
      </div>}
      {["move","restore","transfer"].includes(op)&&dest&&<p>Selected folder · {path(tree,dest)}</p>}
      {op==="transfer"&&<p>{amount(picked.length,kind==="files"?"file":"chat")} selected. Changing a chat’s location keeps its saved answers and source scope.</p>}
      {op==="add"&&<>
        <input type="search" aria-label="Filter available items" placeholder="Search by name or tag" value={filter} onChange={e=>set(e.target.value)}/>
        <p>Move up to 100 {kind} from their current folders. {picked.length} selected.</p>
        <div className="pmPick">{eligible.slice(0,limit).map(row=><label key={row.id}>
          <input type="checkbox" checked={picked.includes(row.id)} disabled={picked.length>=100&&!picked.includes(row.id)}
            onChange={e=>pick(e.target.checked?[...picked,row.id]:picked.filter(id=>id!==row.id))}/>
          <span>{row.title}<small>{row.parent?path(tree,row.parent):"Unassigned"} · {row.type} · {row.date.slice(0,10)}</small></span>
        </label>)}
        {!eligible.length&&<p>No more matching {kind}.</p>}
        {eligible.length>limit&&<button type="button" className="outline" onClick={()=>more(limit+40)}>Show more</button>}</div>
      </>}
      {error&&<p role="alert">{error}</p>}
      <div className="savebar"><button type="button" className="outline" disabled={busy} onClick={close}>Cancel</button>
        <button className="primary" disabled={busy||naming&&!name.trim()||op==="add"&&!picked.length||op==="move"&&parent===node?.parent||op==="transfer"&&ids.length===1&&parent===(sourceParent??null)}>
          {busy?"Saving…":op==="add"?"Move selected":op==="transfer"?"Move":op==="rename"?"Save":titles[op]}</button></div>
    </form>}
  </Modal>;
}

export function ProjectMover({kind,id,title,scope,close,done}:{kind:Kind;id:string;title:string;scope:string;close:()=>void;done:()=>void}){
  const {board,error}=useBoard(scope);
  if(!board)return <Modal title="Move to project" close={close}><p>{error||"Loading projects…"}</p></Modal>;
  if(!board.nodes.some(n=>!n.trashed))return <Modal title="Move to project" close={close}><p>Create a folder in Projects first.</p></Modal>;
  return <Edit op="transfer" scope={scope} label={title} kind={kind} entries={[]} ids={[id]} data={board} close={close} done={done}/>;
}

type Props={scope:string;items:Items;chat:typeof sendChat};
export function ProjectPage(props:Props){
  const {board,set,error,refresh}=useBoard(props.scope);
  return <section className="projectHub">
    {error&&<p role="alert">{error} <button className="outline" onClick={refresh}>Retry</button></p>}
    {board?<Browser {...props} data={board} update={set} refresh={refresh}/>:!error&&<p role="status">Opening projects…</p>}
  </section>;
}

function Browser({scope,items,chat,data,update,refresh}:Props&{data:ProjectBoard;update:(b:ProjectBoard)=>void;refresh:()=>void}){
  const router=useRouter();
  const {tree,active,hidden}=useMemo(()=>model(data),[data]);
  const [focus,choose]=useTabField(scope,"project",scope==="sample"?"alg":"",50);
  const [nested,toggle]=useTabField(scope,"projectNested","yes",4);
  const [adding,addUnder]=useState<string>();
  const [expanded,expand]=useState(false);
  const [folded,fold]=useState<string[]>([]);
  const [kind,tab]=useState<Kind>("files");
  const [op,open]=useState<Operation>();
  const [picked,pick]=useState<string[]>([]);
  const [query,filter]=useState("");
  const [type,selectType]=useState("");
  const [since,from]=useState("");
  const [question,ask]=useState("");
  const [hits,found]=useState<Hit[]>();
  const [error,report]=useState("");
  const [busy,wait]=useState(false);
  const [limit,more]=useState(50);
  const [notice,tell]=useState("");
  const [undo,offer]=useState<ProjectNode>();
  const trash=focus==="trash";
  const node=active.find(n=>n.id===focus);
  const id=node?.id??null;
  const recursive=nested==="yes";
  const trail=tree.path(id);
  const children=active.filter(r=>r.parent===id);
  const hasChildren=new Set(active.map(n=>n.parent));
  const branch=new Set(id?tree.scope(id,recursive).filter(k=>!hidden.has(k)):[]);
  const files=items.map(r=>({...r,parent:data.files[r.id]??null}));
  const chats=data.chats.map(r=>({...r,type:"chat",tags:[] as string[]}));
  const within=(r:Entry)=>id?r.parent!==null&&branch.has(r.parent):r.parent===null;
  const entries:Entry[]=kind==="files"?files:chats;
  const shown=entries.filter(r=>within(r)&&(!type||type===r.type)&&(!since||r.date.slice(0,10)>=since)&&
    [r.title,...r.tags].join(" ").toLowerCase().includes(query.trim().toLowerCase()));
  const trashRoots=tree.order.filter(n=>n.trashed);
  const [restore,restoreNode]=useState<ProjectNode>();
  const frozen=useRef(false);
  const live=useRef(true);
  useEffect(()=>{live.current=true;return ()=>{live.current=false}},[]);
  function clear(){
    addUnder(undefined);filter("");selectType("");from("");pick([]);more(50);found(undefined);report("");tell("");offer(undefined);
  }
  function go(key:string){
    if(frozen.current)return;
    clear();choose(key);ask("");tab("files");
    if(active.some(n=>n.id===key))fold(folded.filter(k=>!tree.path(key).some(p=>p.id===k)));
  }
  function startChild(key:string){
    if(frozen.current)return;
    expand(true);
    fold(old=>old.filter(k=>!tree.path(key).some(p=>p.id===k)));
    addUnder(key);
  }
  function showProject(next:ProjectBoard){
    const key=next.changed;
    if(!key)return;
    const parents=new Set(model(next).tree.path(key).map(n=>n.id));
    choose(key);fold(old=>old.filter(k=>!parents.has(k)));ask("");tell("Project saved.");
  }
  async function createChild(parent:string,name:string){
    if(frozen.current)return;
    frozen.current=true;wait(true);
    try{
      const next=await call(scope,{op:"create",name,parent});
      if(live.current){
        update(next);clear();tab("files");showProject(next);expand(false);
      }
    }finally{frozen.current=false;wait(false)}
  }
  function done(next:ProjectBoard,include?:boolean){
    if(include!==undefined){toggle(include?"yes":"no");tab("files")}
    open(undefined);update(next);clear();
    if(op==="trash"){choose(node?.parent??"");offer(node);tell("Project moved to Trash.")}
    else if(["create","restore","move"].includes(op??"")&&next.changed){
      showProject(next);
    }else tell("Changes saved.");
  }
  async function run(mode:"search"|"ask"){
    if(!node||!question.trim()||frozen.current)return;
    const project={id:node.id,nested:recursive};
    frozen.current=true;wait(true);report("");found(undefined);
    try{
      if(mode==="search"){
        const result=await call(scope,{op:"search",...project,query:question.trim()});
        if(live.current)found(result.hits);
      }else{
        const reply=await chat({kind:"ask",id:null,question:question.trim(),project},scope);
        if(!live.current)return;
        if("error" in reply)report(reply.error);
        else if("turn" in reply)router.push("/chat/"+reply.id);
      }
    }catch(e){if(live.current)report(e instanceof Error?e.message:"Could not load results.")}
    finally{frozen.current=false;wait(false)}
  }
  return <>
    <div className="pjHeading"><h1>Projects</h1>
      <button className="primary" onClick={()=>open("create")} disabled={busy}><Icon name="plus"/>New project</button></div>
    {notice&&<div className="pjNotice" role="status">{notice}{undo&&<button onClick={()=>{restoreNode(undo);open("restore")}}>Undo</button>}</div>}
    <div className="pjGrid">
      <aside className="pjTree" aria-label="Project tree" data-expanded={expanded}>
        <div className="pjToolbar">
          <h3>Explorer</h3>
          <button className="pjTreeToggle" aria-label="Project folders" aria-expanded={expanded} aria-controls="projectBranches"
            onClick={()=>expand(!expanded)}><Icon name="chevron"/>Folders</button>
          <button title="Add Library files to selected project" disabled={busy||!node} aria-label="Add project files"
            onClick={()=>{clear();tab("files");open("add")}}><Icon name="addFile"/></button>
          <button title={node?"New subproject in "+node.name:"Create project"} disabled={busy} aria-label="Add folder"
            onClick={()=>node?startChild(node.id):open("create")}><Icon name="newFolder"/></button>
          <button title="Refresh projects" disabled={busy} aria-label="Refresh projects" onClick={()=>{clear();refresh()}}><Icon name="refresh"/></button>
          <button title="Collapse all folders" aria-label="Collapse all folders" disabled={busy} onClick={()=>{expand(true);fold(active.map(n=>n.id))}}><Icon name="foldAll"/></button>
        </div>
        <div id="projectBranches">
          {active.map(r=>r.parent&&tree.path(r.parent).some(p=>folded.includes(p.id))?null:
            <Fragment key={r.id}>
              <div className="pjBranch" style={{paddingLeft:Math.min(r.depth,7)*12}} data-active={id===r.id}>
                {r.depth>0&&<span className="pjGuide" aria-hidden="true" style={{left:Math.min(r.depth,7)*12}}/>}
                {hasChildren.has(r.id)?<button aria-label={(folded.includes(r.id)?"Expand ":"Collapse ")+r.name} aria-expanded={!folded.includes(r.id)}
                  disabled={busy} onClick={()=>fold(folded.includes(r.id)?folded.filter(k=>k!==r.id):[...folded,r.id])}><Icon name="chevron"/></button>:<i/>}
                <button className="pjFolder" title={path(tree,r.id)} aria-current={id===r.id?"page":undefined}
                  onClick={()=>{go(r.id);expand(false)}}><Icon name={id===r.id?"projects":"folder"}/><span>{r.name}</span></button>
                <button className="pjAdd" title={"New subproject in "+r.name} aria-label={"Add subproject under "+path(tree,r.id)}
                  disabled={busy} onClick={()=>startChild(r.id)}><Icon name="newFolder"/></button>
              </div>
              {adding===r.id&&<ChildInput depth={r.depth} parent={r} busy={busy} cancel={()=>addUnder(undefined)} save={createChild}/>}
            </Fragment>)}
          {!active.length&&<p>Create a project to group your files and chats.</p>}
          <button className="pjPlace" aria-pressed={!node&&!trash} onClick={()=>{go("");expand(false)}}><Icon name="filter"/>Unassigned</button>
          <button className="pjPlace" aria-pressed={trash} onClick={()=>{go("trash");expand(false)}}><Icon name="trash"/>Project trash <small>{trashRoots.length}</small></button>
        </div>
      </aside>
      <div className="pjMain">
        {trash?<><h2>Project trash</h2><p>Restore a branch to its original parent or choose another location. Files and chats remain available.</p>
          {!trashRoots.length&&<p>Trash is empty.</p>}
          {trashRoots.map(n=><div className="pjRow" key={n.id}><span>{path(tree,n.id)}</span><button className="outline" onClick={()=>{restoreNode(n);open("restore")}}>Restore</button></div>)}</>:<>
        <nav className="pjPath" aria-label="Project path"><button onClick={()=>go("")}>Projects</button>
          {trail.map(r=><span key={r.id}> / <button onClick={()=>go(r.id)}>{r.name}</button></span>)}</nav>
        <div className="pjCover">
          <svg aria-hidden="true" viewBox="0 0 350 150" fill="none">
            {Array.from({length:14},(_,i)=><path key={i} d={"M0 "+(90+i*5)+" C120 "+(180-i*7)+" 160 "+(-10+i*7)+" 350 "+(8+i*6)} stroke="#b8d8ff" opacity=".24"/>)}
            <g transform="translate(183 31) rotate(-9 60 45)"><path d="M0 20Q0 9 10 9H41L54 22H116Q126 22 126 32V91H0Z" fill="#9bb6ff"/>
            <rect x="14" y="6" width="94" height="76" rx="7" transform="rotate(9 60 44)" fill="#dbe7ff"/>
            <path d="M26 24L95 33M25 34L80 41" stroke="#869be2" strokeWidth="3"/>
            <path d="M0 39Q0 32 9 32H47L59 43H126V91Q126 99 117 99H9Q0 99 0 90Z" fill="#708cff" stroke="#c0d3ff"/>
            <path d="M57 69H72M64.5 61V77" stroke="white" strokeWidth="3" strokeLinecap="round"/></g>
          </svg>
          <small>{node?"Project":"Library"}</small>
          <h2>{node?.name??"Unassigned"}</h2>
          <span>{amount(files.filter(within).length,"file")} · {amount(chats.filter(within).length,"chat")}{node?" · "+amount(children.length,"subproject"):""}</span>
        </div>
        {node&&<><div className="pjTools">
          <label><input type="checkbox" checked={recursive} disabled={busy} onChange={e=>{clear();toggle(e.target.checked?"yes":"no")}}/> Include subprojects</label>
          <button className="outline" disabled={busy} onClick={()=>startChild(node.id)}><Icon name="newFolder"/>New subproject</button>
          <button className="outline" aria-label="Project actions" disabled={busy} onClick={()=>open("actions")}>•••</button></div>
          {children.length>0&&<div className="pjChildren">{children.map(c=><button key={c.id} onClick={()=>go(c.id)}><Icon name="folder"/>{c.name}<Icon name="chevron"/></button>)}</div>}
          <form className="pjAsk" onSubmit={e=>{e.preventDefault();void run("ask")}}>
            <Icon name="sparkle"/><input aria-label="Project question" maxLength={500} disabled={busy} value={question}
              onChange={e=>{ask(e.target.value);found(undefined);report("")}} placeholder="Ask or search project files"/>
            <button type="button" aria-label="Search project files" title="Semantic search" disabled={busy||!question.trim()} onClick={()=>void run("search")}><Icon name="search"/></button>
            <button className="primary" disabled={busy||!question.trim()}>Ask<Icon name="send"/></button>
          </form>
          <small className="pjHint">{busy?"Checking project files…":(recursive?"Includes subprojects":"This project only")+" · Top 5 indexed matches · Filters below only affect browsing"}</small>
          {error&&<p role="alert">{error}</p>}
          {hits&&<div className="pjHits"><button className="outline" onClick={()=>found(undefined)}>Clear results</button>
            {!hits.length&&<p>No indexed files found.</p>}
            {hits.map(h=><button key={h.id} onClick={()=>router.push("/library/"+h.id)}><b>{data.files[h.id]&&items.find(i=>i.id===h.id)?.title||"Open source"}</b>{h.passage.slice(0,230)}</button>)}</div>}
        </>}
        {!node&&<p>Choose files or chats below and move them to a project.</p>}
        <div className="pjTabs">{(["files","chats"] as const).map(k=><button key={k} aria-pressed={kind===k} onClick={()=>{clear();tab(k)}}>{k==="files"?"Files":"Chats"} <small>{(k==="files"?files:chats).filter(within).length}</small></button>)}
          {picked.length?<button className="outline" onClick={()=>open("transfer")}>Move ({picked.length})</button>:
          node&&<button className="outline" onClick={()=>open("add")}><Icon name="plus"/>Add {kind}</button>}</div>
        <div className="pjFilters">
          <input type="search" aria-label="Filter project" placeholder="Filter by name or tag" value={query} onChange={e=>{pick([]);filter(e.target.value)}}/>
          {kind==="files"&&<select aria-label="Project file type" value={type} onChange={e=>{pick([]);selectType(e.target.value)}}>
            <option value="">All types</option>{[...new Set(files.map(f=>f.type))].map(k=><option key={k}>{k}</option>)}</select>}
          <input aria-label="Created on or after" title="Created on or after" type="date" value={since} onChange={e=>{pick([]);from(e.target.value)}}/>
        </div>
        {!shown.length&&<p>No matching {kind} here.</p>}
        {shown.slice(0,limit).map(row=><div className="pjRow" key={row.id}>
          <input type="checkbox" aria-label={"Select "+row.title} checked={picked.includes(row.id)} disabled={!picked.includes(row.id)&&picked.length>=100}
            onChange={e=>pick(e.target.checked?[...picked,row.id]:picked.filter(i=>i!==row.id))}/>
          <button className="pjOpen" data-collect-id={row.id} data-collect-title={row.title} data-collect-type={kind==="chats"?"chat":row.type} onClick={()=>router.push((kind==="files"?"/library/":"/chat/")+row.id)}>
            <Icon name={row.type}/><span>{row.title}<small>{row.parent?path(tree,row.parent):"Unassigned"} · {row.date.slice(0,10)}</small></span>
          </button>
          <button className="icon" aria-label={"Move "+row.title} title="Move to project" onClick={()=>{pick([row.id]);open("transfer")}}><Icon name="folder"/></button>
        </div>)}
        {shown.length>limit&&<button className="outline" onClick={()=>more(limit+50)}>Show more</button>}
      </>}</div>
    </div>
    {op&&<Edit key={op} op={op} open={open} nested={recursive} node={op==="restore"?restore:op==="create"?undefined:node}
      kind={kind} ids={op==="transfer"?picked:[]} scope={scope} entries={entries} data={data} close={()=>open(undefined)} done={done}/>}
  </>;
}

function ChildInput({depth,parent,busy,save,cancel}:{depth:number;parent:ProjectNode;busy:boolean;save:(id:string,name:string)=>Promise<void>;cancel:()=>void}){
  const input=useRef<HTMLInputElement>(null);
  const [name,setName]=useState("");
  const [error,report]=useState("");
  useLayoutEffect(()=>{
    input.current?.focus({preventScroll:true});
    input.current?.scrollIntoView({block:"nearest"});
  },[]);
  useEffect(()=>{
    const outside=(e:PointerEvent)=>{
      if(!busy&&e.target instanceof Node&&!input.current?.form?.contains(e.target))cancel();
    };
    const escape=(e:KeyboardEvent)=>{if(!busy&&e.key==="Escape")cancel()};
    document.addEventListener("pointerdown",outside,true);
    document.addEventListener("keydown",escape);
    return ()=>{document.removeEventListener("pointerdown",outside,true);document.removeEventListener("keydown",escape)};
  },[busy,cancel]);
  return <form className="pjInline" style={{marginLeft:12+Math.min(depth,3)*12}} aria-label={"Add under "+parent.name}
    onSubmit={async e=>{
      e.preventDefault();
      if(busy||!name.trim())return;
      report("");
      try{await save(parent.id,name.trim())}
      catch(err){report(err instanceof Error?err.message:"Could not save subproject.");input.current?.focus()}
    }}>
    <input ref={input} aria-label="Subproject name" placeholder="Folder name" maxLength={90} required readOnly={busy}
      value={name} onChange={e=>setName(e.target.value)}/>
    <button className="icon" disabled={busy||!name.trim()} aria-label="Save subproject"><Icon name="check"/></button>
    <button className="icon" type="button" aria-label="Cancel subproject" disabled={busy} onClick={cancel}><Icon name="close"/></button>
    {error&&<small role="alert">{error}</small>}
  </form>;
}
