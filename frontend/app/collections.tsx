"use client";
import {useState,useRef,useEffect,useLayoutEffect,useId,type ReactNode} from "react";
import {useRouter} from "next/navigation";
import {Icon} from "./art";
import {Panel} from "./panel";
import {useTabField} from "./tab-state";
import type {Board,Command,Collection,Selection} from "@second-brain/shared/src/collections.mjs";
import type {library} from "./session";

type Items=Extract<Awaited<ReturnType<typeof library>>,{state:"ready"}>["items"];
type Entry={id:string;title:string;kind:keyof Selection};
type Row=Entry&{type:string;date:string;tags:string[]};
const empty={files:[],chats:[]};
const errors:Record<string,string>={
  NAME_TAKEN:"That name is already used. Check archived collections too.",
  SETUP:"Apply migration 0021 in Supabase to enable Collections.",
  SELECTION_CHANGED:"This selection has changed. Refresh Collections and try again.",
  BAD_COMMAND:"Check the name and select up to 100 entries."
};
async function request(scope:string,cmd:Command):Promise<Board>{
  const r=await fetch("/collection-data",{method:"POST",cache:"no-store",redirect:"error",
    headers:{"Content-Type":"application/json","X-Workspace":scope},body:JSON.stringify(cmd),signal:AbortSignal.timeout(25000)});
  const result=await r.json().catch(()=>null);
  if(!r.ok||!result)throw Error(r.status===401?"Session changed. Reload your workspace.":errors[result?.error?.code]??"Collections unavailable. Check your connection and refresh.");
  return result;
}
function useCollections(scope:string){
  const [data,set]=useState<Board>();
  const [error,report]=useState("");
  const [saving,wait]=useState(false);
  const lock=useRef(false);
  const seq=useRef(0);
  useEffect(()=>{
    function load(event?:Event){
      if(lock.current||event instanceof CustomEvent&&event.detail===seq)return;
      const ticket=++seq.current;
      request(scope,{op:"list"}).then(b=>{if(ticket===seq.current){set(b);report("")}})
        .catch(e=>{if(ticket===seq.current)report(e.message)});
    }
    const invalidate=()=>{seq.current++};
    load();
    window.addEventListener("sb-collection-refresh",load);
    return ()=>{invalidate();window.removeEventListener("sb-collection-refresh",load)};
  },[scope]);
  async function save(cmd:Command){
    if(lock.current)return;
    lock.current=true;
    const ticket=++seq.current;
    wait(true);report("");
    try{
      const b=await request(scope,cmd);
      if(ticket===seq.current){
        set(b);
        window.dispatchEvent(new CustomEvent("sb-collection-refresh",{detail:seq}));
        return b;
      }
    }catch(e){report(e instanceof Error?e.message:"Refresh before retrying.")}
    finally{wait(false);lock.current=false}
  }
  return {data,error,saving,save,clear:()=>report(""),refresh:()=>window.dispatchEvent(new Event("sb-collection-refresh"))};
}
function Dialog({title,close,busy,children}:{title:string;close:()=>void;busy:boolean;children:ReactNode}){
  const dialog=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const el=dialog.current!;el.showModal();el.querySelector("input")?.focus();
    return ()=>el.close();
  },[]);
  return <Panel className="clDialog" aria-label={title} ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <div className="dialogHead"><h2>{title}</h2><button className="icon" aria-label="Close collection panel" disabled={busy} onClick={close}><Icon name="close"/></button></div>
    {children}
  </Panel>;
}
function NameForm({initial="",busy,submit}:{initial?:string;busy:boolean;submit:(name:string)=>void}){
  const [name,set]=useState(initial);
  return <form className="clName" onSubmit={e=>{e.preventDefault();if(name.trim())submit(name.trim())}}>
    <input aria-label="Collection name" maxLength={80} placeholder="Collection name" required value={name} onChange={e=>set(e.target.value)}/>
    <button className="primary" disabled={busy||!name.trim()}>{initial?"Save":"Create"}</button></form>;
}
function selection(entries:Entry[]):Selection{
  const ids=(k:keyof Selection)=>entries.filter(e=>e.kind===k).map(e=>e.id);
  return {files:ids("files"),chats:ids("chats")};
}
function count(g:Collection){return g.files.length+g.chats.length}
function Mark({group}:{group:Collection}){
  const seed=Array.from(group.id).reduce((a,b)=>a+b.charCodeAt(0),0);
  return <span aria-hidden="true" className={"clMark tone"+seed%4}><Icon name="collections"/></span>;
}
export function CollectEntry({entry,scope,close}:{entry:Entry;scope:string;close:()=>void}){
  const {data,saving,error,save,refresh}=useCollections(scope);
  const groups=data?.groups.filter(g=>!g.archived);
  async function change(cmd:Command){
    await save(cmd);
  }
  return <Dialog title="Collections" busy={saving} close={close}>
    <p dir="auto">{entry.title}</p>
    <small>Choose as many as you like. Changes save immediately and keep the original in place.</small>
    {error&&<p role="alert">{error} <button onClick={refresh}>Retry loading</button></p>}
    {groups?<><div className="clChoices">
      {groups.map(g=>{
        const has=g[entry.kind].includes(entry.id);
        return <button key={g.id} aria-pressed={has} disabled={saving}
          onClick={()=>void change({op:has?"remove":"add",id:g.id,...selection([entry])})}>
          <Mark group={g}/><span>{g.name}</span><Icon name={has?"check":"plus"}/></button>;
      })}
    </div>
    <NameForm busy={saving} submit={name=>void change({op:"create",name,...selection([entry])})} key={groups.length}/>
    <div className="savebar"><button className="outline" disabled={saving} onClick={close}>Done</button></div>
    </>:!error&&<p>Loading collections…</p>}
  </Dialog>;
}
function Landscape(){
  const id=useId();
  return <svg className="clLandscape" aria-hidden="true" viewBox="0 0 460 178" preserveAspectRatio="xMaxYMid slice">
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#98e1ff"/><stop offset="1" stopColor="#d4bfff"/></linearGradient></defs>
    <circle cx="328" cy="78" r="49" fill={"url(#"+id+")"}/>
    {[74,98,122,146].map(r=><circle key={r} cx="328" cy="78" r={r} stroke="#d2dfff" strokeOpacity=".22" fill="none"/>)}
    <path d="M0 155Q80 128 153 148T273 101T383 99T460 63V178H0" fill="#a0a1ff"/>
    <path d="M0 157Q80 89 191 144T341 113T460 96V178H0" fill="#7675e2"/>
    <path d="M0 178Q155 93 256 143T460 115V178" fill="#433ab7"/>
    <path d="M0 178Q158 138 310 164T460 129V178" fill="#232378"/>
    {[[82,70],[125,99],[194,48],[226,89],[262,20],[407,43],[385,71],[298,125]].map(([x,y])=>
      <path key={x} d={'M'+x+' '+y+'v8m-4-4h8'} stroke="white" strokeLinecap="round"/>)}
  </svg>;
}
function MemberPicker({rows,busy,submit}:{rows:Row[];busy:boolean;submit:(items:Selection)=>void}){
  const [q,search]=useState("");
  const [picked,set]=useState<Row[]>([]);
  const [limit,more]=useState(50);
  const eligible=rows.filter(r=>matches(r,q));
  return <>
    <input type="search" aria-label="Search available files and chats" placeholder="Search files, tags and chats" value={q} onChange={e=>{search(e.target.value);more(50)}}/>
    <p>{picked.length} of 100 selected · Originals stay in place</p>
    <div className="clChoices">{eligible.slice(0,limit).map(r=>{
      const has=picked.some(x=>key(x)===key(r));
      return <label key={key(r)}><input type="checkbox" checked={has} disabled={busy||!has&&picked.length>=100}
        onChange={()=>set(has?picked.filter(x=>key(x)!==key(r)):[...picked,r])}/>
        <Icon name={r.type}/><span>{r.title}<small>{typeName(r.type)} · {r.date.slice(0,10)}</small></span></label>;
    })}
    {!eligible.length&&<p>No matching entries to add.</p>}
    {eligible.length>limit&&<button onClick={()=>more(limit+50)}>Show more</button>}</div>
    <div className="savebar"><button className="primary" disabled={busy||!picked.length} onClick={()=>submit(selection(picked))}>Add selected</button></div>
  </>;
}
const key=(r:Entry)=>r.kind+r.id;
const matches=(r:Row,q:string)=>[r.title,...r.tags].join(" ").toLowerCase().includes(q.trim().toLowerCase().replace(/^#/,""));
const typeName=(k:string)=>({text:"Note",article:"Article",pdf:"PDF",image:"Image",audio:"Audio",video:"Video",chat:"Chat"}[k]??k);
type Op="create"|"rename"|"add"|"archive";
const titles={create:"New collection",rename:"Rename collection",add:"Add files and chats",archive:"Archive collection"};
export function Collections({scope,items}:{scope:string;items:Items}){
  const {data,error,saving,save,refresh,clear}=useCollections(scope);
  const [focus,choose]=useTabField(scope,"collection","",36);
  const [archive,showArchive]=useState(false);
  const [op,open]=useState<Op>();
  const strip=useRef<HTMLDivElement>(null);
  const [notice,tell]=useState("");
  const [undo,offer]=useState<Command>();
  const [q,search]=useState("");
  const [kind,filter]=useState("");
  const [since,date]=useState("");
  const [sort,order]=useState("new");
  const [limit,more]=useState(50);
  const router=useRouter();
  const groups=data?.groups.filter(g=>g.archived===archive)??[];
  const current=groups.find(g=>g.id===focus)??groups[0];
  useEffect(()=>{
    const node=strip.current?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if(node&&strip.current&&strip.current.scrollWidth>strip.current.clientWidth){
      const rail=strip.current;
      rail.scrollLeft+=node.getBoundingClientRect().left-rail.getBoundingClientRect().left;
    }
  },[current?.id]);
  const rows:Row[]=[...items.map(r=>({kind:"files" as const,id:r.id,title:r.title,type:r.type,tags:r.tags,date:r.date})),
    ...(data?.chats??[]).map(r=>({...r,kind:"chats" as const,type:"chat",tags:[]}))];
  const members=new Set(current?[...current.files.map(id=>"files"+id),...current.chats.map(id=>"chats"+id)]:[]);
  const visible=rows.filter(r=>members.has(key(r))&&matches(r,q)&&(!kind||kind===r.type)&&(!since||r.date.slice(0,10)>=since))
    .sort((a,b)=>sort==="az"?a.title.localeCompare(b.title):(sort==="new"?-1:1)*a.date.localeCompare(b.date));
  function reset(){search("");filter("");date("");more(50)}
  function select(id:string){choose(id);tell("");offer(undefined);reset()}
  function close(){open(undefined);clear()}
  async function change(cmd:Command){
    const b=await save(cmd);
    if(!b)return;
    close();offer(undefined);
    if(cmd.op==="remove"){
      tell("Removed from this collection. The original is unchanged.");offer({...cmd,op:"add"});return;
    }
    if(cmd.op==="archive"){
      select("");tell("Collection archived.");offer({op:"restore",id:cmd.id});return;
    }
    showArchive(false);select(b.changed??"");
    tell(cmd.op==="restore"?"Collection restored.":cmd.op==="add"?"Added to collection.":"Collection saved.");
  }
  return <section className="clHub">
    <div className="clHeading"><h1>Collections</h1>
      <button className="icon" aria-label="Refresh collections" disabled={saving} onClick={refresh}><Icon name="refresh"/></button>
      <button className="primary" disabled={!data||saving} onClick={()=>open("create")}><Icon name="plus"/>New collection</button>
    </div>
    {!op&&error&&<p role="alert">{error} <button onClick={refresh}>Retry</button></p>}
    {!data&&!error&&<p role="status">Loading collections…</p>}
    {data&&<>
      <div className="clTabs">{[false,true].map(a=><button key={String(a)} disabled={saving} aria-pressed={archive===a}
        onClick={()=>{showArchive(a);select("")}}>{a?"Archived":"Active"} <small>{data.groups.filter(g=>g.archived===a).length}</small></button>)}</div>
      {notice&&<div className="clNotice" role="status">{notice} {undo&&<button onClick={()=>void change(undo)} disabled={saving}>Undo</button>}</div>}
      {current?<div className="clGrid">
        <div className="clList" ref={strip} role="group" aria-label="My collections">
          {groups.map(g=><button key={g.id} disabled={saving} title={g.name} aria-pressed={current.id===g.id} onClick={()=>select(g.id)}>
            <Mark group={g}/><span>{g.name}</span><small>{count(g)}</small></button>)}
        </div>
        <div className="clMain">
          <div className="clHero"><Landscape/><div><small>{archive?"Archived collection":"Collection"}</small>
            <h2>{current.name}</h2><span>{current.files.length} {current.files.length===1?"file":"files"} · {current.chats.length} {current.chats.length===1?"chat":"chats"}</span></div>
          </div>
          <div className="clTools">
            {archive?<button className="primary" disabled={saving} onClick={()=>void change({op:"restore",id:current.id})}>Restore collection</button>:<>
              <button className="primary" disabled={saving} onClick={()=>open("add")}><Icon name="plus"/>Add items</button>
              <button className="outline" disabled={saving} onClick={()=>open("rename")}>Rename</button>
              <button className="outline" disabled={saving} onClick={()=>open("archive")}>Archive</button>
            </>}
          </div>
          <div className="clFilters">
            <input type="search" aria-label="Search collection" placeholder="Search titles and tags" value={q} onChange={e=>search(e.target.value)}/>
            <select aria-label="Collection type" value={kind} onChange={e=>filter(e.target.value)}>
              <option value="">All types</option>{["text","article","pdf","image","audio","video","chat"].map(k=><option value={k} key={k}>{typeName(k)}</option>)}
            </select>
            <select aria-label="Collection sort" value={sort} onChange={e=>order(e.target.value)}>
              <option value="new">Newest first</option><option value="old">Oldest first</option><option value="az">Title A–Z</option></select>
            <label>From<input type="date" aria-label="Created from" value={since} onChange={e=>date(e.target.value)}/></label>
          </div>
          {(q||since||kind)&&<button className="clClear" onClick={reset}>{visible.length} found · Clear filters</button>}
          {!visible.length&&<p>{!count(current)?"This collection is empty.":q||since||kind?"No matches. Try a different filter.":"Reload your Library to see recent additions."}</p>}
          {visible.slice(0,limit).map(r=><div key={key(r)} className="clRow" data-type={r.type}>
            <button onClick={()=>router.push((r.kind==="files"?"/library/":"/chat/")+r.id)}>
              <Icon name={r.type}/><span>{r.title}<small>{typeName(r.type)} · {r.date.slice(0,10)} {r.tags.slice(0,2).map(t=>" #"+t).join("")}</small></span>
            </button>
            {!archive&&<button className="icon" disabled={saving} title="Remove from this collection" aria-label={"Remove "+r.title+" from collection"}
              onClick={()=>void change({op:"remove",id:current.id,...selection([r])})}><Icon name="close"/></button>}
          </div>)}
          {visible.length>limit&&<button className="outline" onClick={()=>more(limit+50)}>Show more</button>}
        </div>
      </div>:<div className="clEmpty"><Icon name="collections"/><h2>{archive?"No archived collections":"Start your first collection"}</h2>
        <p>{archive?"Archived collections can be restored here.":"Group files and chats across projects. The same item can appear in several collections."}</p></div>}
    </>}
    {op&&<Dialog title={titles[op]} busy={saving} close={close}>
      {op==="create"&&<><p>Group files and chats from different projects without moving them.</p>
        <NameForm busy={saving} submit={name=>void change({op:"create",name,...empty})}/></>}
      {op==="rename"&&current&&<NameForm initial={current.name} busy={saving} submit={name=>void change({op:"rename",id:current.id,name})}/>}
      {op==="add"&&current&&<MemberPicker rows={rows.filter(r=>!members.has(key(r)))} busy={saving} submit={s=>void change({op:"add",id:current.id,...s})}/>}
      {op==="archive"&&current&&<><p>Archive “{current.name}” with {count(current)} entries? Restore it anytime. Files, chats and project locations stay unchanged.</p>
        <button className="primary" disabled={saving} onClick={()=>void change({op:"archive",id:current.id})}>Archive collection</button></>}
      {error&&<p role="alert">{error}</p>}
    </Dialog>}
  </section>;
}
