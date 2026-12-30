"use client";
import {useEffect,useRef,useState,useCallback,type RefObject} from "react";
import {createPortal} from "react-dom";
import {Icon} from "./art";
import {Panel} from "./panel";
import {ChatActionsMenu} from "./chat-actions-menu";
import {chatDraftIds,useTabField} from "./tab-state";
import type {chat as sendChat} from "./session";
import type {ChatRequest,Conversation} from "./chat-api";

type Props={
  chat:typeof sendChat;scope:string;current:string|null;draft:boolean;busy:boolean;revision:number;
  open:(row:Conversation)=>void;run:(input:ChatRequest)=>Promise<void>;
  search:RefObject<HTMLDialogElement|null>;
};

// The rail and search use independent cursors. Obsolete responses cannot
// replace a newer search, and the list never takes the composer lock.
function Conversations({chat,scope,current,draft,busy,revision,open,run,query}:Props&{query?:string}){
  const protectedIds=chatDraftIds(scope);
  const [rows,setRows]=useState<Conversation[]>([]);
  const [error,setError]=useState("");
  const [loading,setLoading]=useState(true);
  const [more,setMore]=useState(false);
  const [retry,again]=useState(0);
  const request=useRef(0);
  const fetchRows=useCallback(async (offset:number)=>{
    const sequence=++request.current;
    setLoading(true);setError("");
    try{
      const result=await chat({kind:"list",offset,query},scope);
      if(sequence!==request.current)return;
      if(!("sessions" in result)){
        setError("error" in result?result.error:"Could not load conversations.");return;
      }
      setRows(previous=>Array.from(new Map([...(offset?previous:[]),...result.sessions].map(row=>[row.id,row])).values()));
      setMore(result.sessions.length===50);
    }catch{
      if(sequence===request.current)setError("Could not load conversations.");
    }finally{if(sequence===request.current)setLoading(false)}
  },[chat,scope,query]);
  const start=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    let pending=0;
    const generation=request;
    const load=()=>{pending=window.setTimeout(()=>void fetchRows(0),query?220:0)};
    // Avoid a hidden mobile drawer delaying the first interactive request.
    const target=start.current?.closest(".rail")??start.current;
    const observer=query===undefined&&target&&typeof IntersectionObserver!=="undefined"?
      new IntersectionObserver(entries=>{
        if(entries.some(entry=>entry.isIntersecting)){observer?.disconnect();load()}
      },{rootMargin:"180px"}):null;
    if(observer&&target)observer.observe(target);else load();
    return ()=>{generation.current++;clearTimeout(pending);observer?.disconnect()};
  },[fetchRows,query,revision,retry]);
  return <div ref={start} className="recentRows" aria-busy={loading}>
    {rows.map(row=><div className="chatRow" key={row.id}>
      <button type="button" className="openChat" data-collect-id={row.id} data-collect-type="chat" disabled={busy} title={row.title}
        aria-current={current===row.id?"true":undefined} onClick={()=>open(row)}>
        {row.pinned&&<svg aria-label="Pinned" role="img" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M14 3l7 7-2 2-2-1-5 5 1 3-1 1-8-8 1-1 3 1 5-5-1-2zM8 16l-5 5"/></svg>}
        <span dir="auto">{row.title}</span>
        {query!==undefined&&<time dateTime={row.created_at}>{new Date(row.created_at).toLocaleDateString(undefined,{day:"numeric",month:"short"})}</time>}
      </button>
      <ChatActionsMenu row={row} busy={busy} protectDraft={row.id===current?draft:protectedIds.has(row.id)} run={run}/>
    </div>)}
    {error?<p role="alert">{error} <button onClick={()=>again(x=>x+1)}>Retry</button></p>:
      loading?<p role="status">Loading chats…</p>:!rows.length?<p>{query?"No matching chats":"Your chats will appear here."}</p>:
      more?<button className="older" onClick={()=>void fetchRows(rows.length)}>Load older chats</button>:null}
  </div>;
}

export function RecentChats(props:Props){
  const {search}=props;
  const [fold,setFold]=useTabField(props.scope,"recentFold","open");
  const expanded=fold!=="closed";
  const [query,setQuery]=useState("");
  const [active,setActive]=useState(false);
  useEffect(()=>{
    const panel=search.current!;
    const observer=new MutationObserver(()=>setActive(panel.open));
    observer.observe(panel,{attributes:true,attributeFilter:["open"]});
    return ()=>observer.disconnect();
  },[search]);
  return <>
    <div className="recentHead">
      <button aria-expanded={expanded} aria-controls="recentThreads" onClick={()=>setFold(expanded?"closed":"open")}>
        Recent <Icon name={expanded?"down":"chevron"}/>
      </button>
      <button type="button" aria-label="Search chats" title="Search chats" className="icon" onClick={()=>search.current?.showModal()}><Icon name="search"/></button>
    </div>
    {expanded&&<div id="recentThreads"><Conversations {...props}/></div>}
    {createPortal(<Panel className="findChats" aria-label="Search chats" ref={search} onClose={()=>setQuery("")}>
      <div className="dialogHead">
        <Icon name="search"/>
        <input type="search" maxLength={120} aria-label="Search saved chats" placeholder="Titles, questions or answers"
          value={query} onChange={e=>setQuery(e.target.value)}/>
        <button className="icon" type="button" aria-label="Close search" onClick={()=>search.current?.close()}><Icon name="close"/></button>
      </div>
      {active&&<Conversations key={query.trim()} {...props} query={query.trim()}/>}
    </Panel>,document.body)}
  </>;
}
