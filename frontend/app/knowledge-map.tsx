"use client";

import { Icon } from "./art";
import { StarMap } from "./star-map";
import { neighborhood } from "./constellation";
import Link from "next/link";
import { detail } from "./routes";

import { useEffect, useMemo, useState, useRef, useSyncExternalStore } from "react";
import { buildGraph, type GraphChat } from "./graph";
import type { chat as sendChat, library } from "./session";

type Items = Extract<Awaited<ReturnType<typeof library>>, { state: "ready" }>["items"];

export function KnowledgeMap({ chat, items, open }: {
  chat: typeof sendChat; items: Items; open: (id: string) => boolean;
}) {
  const [rows, setRows] = useState<GraphChat[]>([]);
  const [page, setPage] = useState({ offset: 0 });
  const [busy, setBusy] = useState(true);
  const [more, setMore] = useState(false);
  const [error, setError] = useState("");
  const [selection, setSelection] = useState("");
  const [query, setQuery] = useState("");
  const [warning, setWarning] = useState(false);
  useEffect(() => {
    let active = true;
    chat({ kind: "graph", offset: page.offset }).then(data => {
      if (!active) return;
      if ("graph" in data) {
        setRows(previous => Array.from(new Map([...(page.offset ? previous : []), ...data.graph]
          .map(row => [row.id, row])).values()));
        setMore(data.graph.length === 50);
      } else setError("error" in data ? data.error : "Map unavailable.");
    }).catch(() => { if (active) setError("Could not load the map."); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [chat, page]);

  function load(offset: number) {
    setWarning(false);
    setBusy(true);
    setError("");
    setPage({ offset });
  }
  function choose(key: string) {
    setSelection(key);
    setWarning(false);
  }

  const graph = useMemo(()=>{
    const result=buildGraph(rows,items);
    for (const item of items) {
      const key="Source"+item.id;
      if (!result.has(key)) result.set(key,{key,id:item.id,title:item.title,kind:"Source",edges:new Map()});
    }
    return result;
  },[rows,items]);
  const types=useMemo(()=>new Map<string,string>([
    ...items.map(v=>["Source"+v.id,v.type] as const),
    ...rows.map(v=>["Chat"+v.id,"chat"] as const),
  ]),[rows,items]);
  const all=Array.from(graph.values());
  const [filter,setFilter]=useState("all");
  const [focus,setFocus]=useState(false);
  const [mode,setMode]=useState<"2D"|"3D"|null>(null);
  const compact=useSyncExternalStore(subscribe,small,()=>false);
  const flat=mode ? mode==="2D" : compact;
  const [expanded,setExpanded]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const windowLayer=dialog.current;
    if (!windowLayer || !expanded) return;
    windowLayer.showModal();
    return ()=>windowLayer.close();
  },[expanded]);
  const term=query.trim().toLowerCase();
  const matches=all.filter(v=>(filter==="all"||types.get(v.key)===filter)&&v.title.toLowerCase().includes(term));
  const highlight=term||filter!=="all" ? new Set(matches.map(v=>v.key)) : null;
  const primary=all.reduce((best,v)=>v.kind==="Chat" && v.edges.size>best.edges.size?v:best,all[0]);
  const center=graph.get(selection)??primary;
  const source=center?.kind==="Source" && items.find(item=>item.id===center.id);
  const edges=[...(center?.edges??[])].sort((a,b)=>b[1]-a[1]);
  const defaultKey=String(primary?.key??"");
  const overview=useMemo(()=>neighborhood(graph,defaultKey,false,false),[graph,defaultKey]);
  const anchor=String((flat||focus||!overview.includes(center)?center?.key:defaultKey)??"");
  const nodes=useMemo(()=>anchor===defaultKey&&!flat&&!focus?overview:neighborhood(graph,anchor,focus,flat),
    [anchor,defaultKey,flat,focus,overview,graph]);
  const count=rows.reduce((n,row)=>n+(graph.get("Chat"+row.id)?.edges.size??0),0);
  const controls=<div className="atlasActions">
    <div className="switcher">{(["3D","2D"] as const).map(value=>
      <button key={value} aria-pressed={flat===(value==="2D")} onClick={()=>setMode(value)}>{value}</button>)}</div>
    <button className="outline" disabled={flat} title="Show only the selected node and its direct links" aria-pressed={focus||flat} onClick={()=>setFocus(!focus)}>Focus</button>
    <button className="icon" aria-label="Refresh map" title="Refresh map" disabled={busy} onClick={()=>load(0)}><Icon name="refresh"/></button>
    <button className="icon" aria-label={expanded?"Exit full screen":"Full screen"} title={expanded?"Exit full screen":"Full screen"}
      onClick={()=>setExpanded(!expanded)}><Icon name={expanded?"shrink":"expand"}/></button>
  </div>;
  const content=<div className="atlas">
    <div className="brainHead">
      <div><h1>Brain map</h1>
        <div role="status">{busy?"Loading connections…":count+" citation links · "+rows.length+" chats loaded"}</div>
      </div>
      {controls}
    </div>
    {error && <p role="alert">{error} <button disabled={busy} onClick={()=>load(page.offset)}>Retry</button></p>}
    {center ? <div className="atlasLayout">
      <div className="skyPanel">
        <div className="legend"><span>Chat</span><span>Source</span><em>{nodes.length} of {all.length} nodes</em></div>
        <StarMap key={anchor+flat+focus} nodes={nodes} flat={flat} selected={center.key}
          choose={choose} types={types} matches={highlight}/>
        <footer>Lines show citations. Thicker lines mean more answers cited that source.</footer>
      </div>
      <aside className="inspector" aria-label="Selected node">
        <div className="lookup">
          <input type="search" aria-label="Find a chat or source" placeholder="Find a chat or source" value={query} onChange={e=>setQuery(e.target.value)}/>
          <select aria-label="Filter by type" value={filter} onChange={e=>setFilter(e.target.value)}>
            <option value="all">All types</option>
            {Object.entries(labels).map(([k,label])=><option key={k} value={k}>{label}</option>)}
          </select>
        </div>
        <details className="records" open={!!highlight}>
          <summary>Browse nodes ({matches.length})</summary>
          {!matches.length && <p>No matching titles. Try a different type or search.</p>}
          <ul className="brainList directory">{matches.map(v=><li key={v.key}>
            <button aria-pressed={v===center} onClick={()=>choose(v.key)}>
              <small>{labels[types.get(v.key)!]}</small>{v.title}
            </button>
          </li>)}</ul>
        </details>
        <div className="selectedRecord" aria-live="polite">
          <small><Icon name={types.get(center.key)!}/>{labels[types.get(center.key)!]}</small>
          <h2 dir="auto">{center.title}</h2>
          {source ? <>
            <Link className="primary" href={detail("filter",source.id)} prefetch={false} onClick={()=>setExpanded(false)}>Open in library <Icon name="arrow"/></Link>
            <details key={center.key}><summary>Read saved source</summary>
              {source.url&&<a href={source.url} target="_blank" rel="noopener noreferrer">Open article ↗</a>}
              <div>{source.text||"No text available."}</div>
            </details>
          </> : <button className="primary" onClick={()=>{
            if (open(center.id)) setExpanded(false); else setWarning(true);
          }}>Open chat <Icon name="arrow"/></button>}
          {warning&&<p role="alert">Return to Chat to finish your draft, edit or pending request first.</p>}
        </div>
        <h3>{source?"Cited by":"Sources cited"} <span>{edges.length}</span></h3>
        {!edges.length && <p>No citations in the loaded conversations.</p>}
        <ul className="brainList adjacent">{edges.map(([key,n])=><li key={key}>
          <button onClick={()=>choose(key)}><Icon name={types.get(key)!}/><span>{graph.get(key)!.title}
            <em>{n} {n===1?"answer":"answers"}</em></span><Icon name="chevron"/></button>
        </li>)}</ul>
        {more&&!error&&<button className="outline" disabled={busy} onClick={()=>load(page.offset+50)}>Load older chats</button>}
      </aside>
    </div>:!busy&&!error&&<p>Save a source or start a chat to build your map.</p>}
  </div>;
  return <section className="brain" aria-label="Brain map">
    {expanded ? <dialog ref={dialog} className="mapDialog" aria-label="Expanded brain map"
      onCancel={()=>setExpanded(false)}>{content}</dialog> : content}
  </section>;
}

const labels:Record<string,string>={chat:"Chat",text:"Note",pdf:"PDF",article:"Article",image:"Image",audio:"Audio"};
const narrow="(max-width: 760px)";
function small(){return window.matchMedia(narrow).matches;}
function subscribe(callback:()=>void) {
  const media=window.matchMedia(narrow);
  media.addEventListener("change",callback);
  return ()=>media.removeEventListener("change",callback);
}
