"use client";
import {Panel} from "./panel";
import {useRef,useState} from "react";
import {sourceLimit,type Selection} from "@second-brain/shared/src/chat-scope.mjs";
import {Icon} from "./art";
import type {library} from "./session";

type Items=Extract<Awaited<ReturnType<typeof library>>,{state:"ready"}>["items"];
const types:Record<string,string>={text:"Note",pdf:"PDF",image:"Image",article:"Article",audio:"Audio",video:"Video"};

export function SourcePicker({items,current,busy,choose}:{
  items:Items;current?:Selection;busy:boolean;choose:(next?:Selection)=>void;
}){
  const ref=useRef<HTMLDialogElement>(null);
  const [filter,setFilter]=useState("");
  const [tag,setTag]=useState("");
  const [ids,select]=useState<string[]>([]);
  const [mode,setMode]=useState<Selection["mode"]>("ask");
  const [open,setOpen]=useState(false);
  const ready=items.filter(i=>i.status==="ready");
  const byId=new Map(ready.map(i=>[i.id,i]));
  const unavailable=current?.ids.some(id=>!byId.has(id));
  const names=current?.ids.map(id=>byId.get(id)?.title||"Unavailable");
  function start(){
    setFilter("");setTag("");select(current?.ids??[]);setMode(current?.mode??"ask");
    setOpen(true);
    ref.current?.showModal();
  }
  function finish(value?:Selection){
    choose(value);
    ref.current?.close();
  }
  const term=filter.trim().toLowerCase();
  const rows=open?ready.filter(i=>(!tag||i.tags.includes(tag))&&
    (!term||[i.title,i.type,...i.tags].some(v=>v.toLowerCase().includes(term)))):[];
  const toggle=(id:string)=>select(prev=>prev.includes(id)?prev.filter(k=>k!==id):
    prev.length<sourceLimit?[...prev,id]:prev);
  const invalid=ids.length<(mode==="compare"?2:1)||ids.some(id=>!byId.has(id));
  return <div className="sourceRange">
    <div className="rangeBar">
      <button type="button" aria-label="Choose sources" aria-haspopup="dialog" disabled={busy} onClick={start}>
        <Icon name="filter"/>{current?(current.mode==="compare"?"Compare":"Ask")+" · "+current.ids.length:"Choose sources"}<Icon name="down"/>
      </button>
      <span title={names?.join(" · ")}>{names?.join(" · ")??"All Library items"}</span>
      {current&&<button type="button" disabled={busy} onClick={()=>choose()}>Use all</button>}
    </div>
    {unavailable&&<p role="alert">A chosen source is unavailable. Change your selection before asking.</p>}
    <Panel ref={ref} aria-label="Choose sources" className="pickSources" onClose={()=>setOpen(false)}>
      <div className="dialogHead"><h2>Choose sources</h2>
        <button type="button" className="icon" aria-label="Close source picker" onClick={()=>ref.current?.close()}><Icon name="close"/></button>
      </div>
      {open&&<>
        <div className="pickMode">
          <button type="button" aria-pressed={mode==="ask"} onClick={()=>setMode("ask")}>Ask</button>
          <button type="button" aria-pressed={mode==="compare"} onClick={()=>setMode("compare")}>Compare</button>
        </div>
        <p>{mode==="compare"?"Pick 2–5 items. Each one must support the comparison.":"Pick 1–5 items. Only these sources can support the answer."}</p>
        <div className="pickFilters">
          <input aria-label="Find sources" type="search" placeholder="Search titles or tags" value={filter} onChange={e=>setFilter(e.target.value)}/>
          <select value={tag} aria-label="Filter sources by tag" onChange={e=>setTag(e.target.value)}>
            <option value="">All tags</option>
            {[...new Set(ready.flatMap(i=>i.tags))].filter(Boolean).sort().map(t=><option key={t} value={t}>#{t}</option>)}
          </select>
        </div>
        <div className="pickSummary"><span role="status">{ids.length} / {sourceLimit} selected</span>
          <button type="button" disabled={!ids.length} onClick={()=>select([])}>Clear selection</button>
        </div>
        {ids.length>0&&<div className="pickedChips">{ids.map(id=><button key={id} type="button"
          aria-label={"Remove "+(byId.get(id)?.title??"unavailable item")} onClick={()=>toggle(id)}>
          <span>{byId.get(id)?.title??"Unavailable"}</span> ×</button>)}</div>}
        <div className="pickRows">
          {!rows.length&&<p>{ready.length?"No matching sources. Try another title or tag.":"There are no ready sources yet."}</p>}
          {rows.map(row=><label key={row.id}>
            <input type="checkbox" aria-label={row.title} checked={ids.includes(row.id)}
              disabled={!ids.includes(row.id)&&ids.length>=sourceLimit} onChange={()=>toggle(row.id)}/>
            <Icon name={row.type}/><span><strong dir="auto">{row.title}</strong>
              <small>{types[row.type]??row.type} · {row.date.slice(0,10)} {row.tags.slice(0,3).map(t=>" #"+t).join("")}</small>
            </span>
          </label>)}
        </div>
        <div className="pickFoot">
          <button type="button" className="outline" onClick={()=>ref.current?.close()}>Cancel</button>
          <button type="button" className="primary" disabled={invalid||busy} onClick={()=>finish({ids,mode})}>Use selected sources</button>
        </div>
      </>}
    </Panel>
  </div>;
}
