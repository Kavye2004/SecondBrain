"use client";
import {useContext,useEffect,useMemo,useRef,useState} from "react";
import {citation,locate,lookupInput,titleMatch,type Cue,type Lookup,type Publication} from "@second-brain/shared/src/references.mjs";
import {locationOf} from "@second-brain/shared/src/chapters.mjs";
import type {Passage} from "@second-brain/shared/src/study.mjs";
import {Icon} from "./art";
import {Scope} from "./source-content";

function RecordCard({row,input,sample}:{row:Publication;input:Lookup;sample:boolean}){
  const [manual,setManual]=useState(false);
  const [copied,mark]=useState(false);
  async function copy(){
    try{await navigator.clipboard.writeText(citation(row));mark(true)}
    catch{setManual(true)}
  }
  const label=input.mode==="doi"?"DOI matched":titleMatch(input.value,row.title)?"Title matched":"Possible match";
  return <div className="refRecord">
    <small>{sample?"Sample · ":""}{label}</small>
    <h4 dir="auto">{row.title}</h4>
    <p>{[row.authors,row.year,row.journal].filter(Boolean).join(" · ")}</p>
    {row.publisher&&<p>Publisher listed by Crossref · {row.publisher}</p>}
    {row.notice&&<p><strong>Update notice found.</strong> Check the publication history before citing.</p>}
    <div className="refActions">
      {sample?<code>{row.doi}</code>:<a href={"https://doi.org/"+row.doi} target="_blank" rel="noopener noreferrer"
        aria-label={"Open DOI externally "+row.doi}>{row.doi} ↗</a>}
      <button onClick={copy}><Icon name="copy"/>{copied?"Copied":"Copy citation"}</button>
    </div>
    {manual&&<textarea aria-label="Select citation to copy" readOnly value={citation(row)} onFocus={e=>e.target.select()}/>}
  </div>;
}

export function References({text,cues,jump}:{text:string;cues:Cue[];jump:(row:Passage)=>void}){
  const scope=useContext(Scope);
  const sample=scope==="sample";
  const [phrase,setPhrase]=useState("");
  const [query,find]=useState("");
  const [page,move]=useState(0);
  const {hits,more}=useMemo(()=>locate(text,cues,query),[text,cues,query]);
  const [mode,change]=useState<Lookup["mode"]>("doi");
  const [value,edit]=useState("");
  const [review,show]=useState<Lookup>();
  const [rows,result]=useState<Publication[]>();
  const [error,report]=useState("");
  const [busy,wait]=useState(false);
  const pending=useRef<AbortController|null>(null);
  const panel=useRef<HTMLDivElement>(null);
  const response=useRef<HTMLDivElement>(null);
  const input=lookupInput(mode,value);
  useEffect(()=>()=>{pending.current?.abort();pending.current=null},[scope]);
  useEffect(()=>{
    if(rows||error)response.current?.scrollIntoView({block:"nearest"});
    else if(review)panel.current?.scrollIntoView({block:"nearest"});
  },[rows,error,review]);
  function reset(){
    pending.current?.abort();pending.current=null;
    wait(false);show(undefined);result(undefined);report("");
  }
  function select(doi:string){
    reset();change("doi");edit(doi);show(lookupInput("doi",doi)??undefined);
  }
  async function check(){
    if(!review||!input||input.mode!==review.mode||input.value!==review.value||pending.current)return;
    const request=new AbortController();
    pending.current=request;wait(true);report("");result(undefined);
    try{
      const res=await fetch("/references",{method:"POST",cache:"no-store",redirect:"error",
        signal:AbortSignal.any([request.signal,AbortSignal.timeout(16500)]),
        headers:{"Content-Type":"application/json","X-Workspace":scope},
        body:JSON.stringify({...review,consent:true})});
      if(pending.current!==request)return;
      if(!res.ok){
        report(res.status===429?"Too many requests. Wait a minute before trying again.":res.status===401?
          "Your session changed. Reload the library.":"Crossref is unavailable. Your local checks still work.");
        return;
      }
      const data=await res.json();
      if(!Array.isArray(data.rows))throw Error();
      if(pending.current===request)result(data.rows);
    }catch{
      if(pending.current===request)report("Could not reach Crossref. Your local checks still work.");
    }finally{
      if(pending.current===request){pending.current=null;wait(false);show(undefined)}
    }
  }
  function context(row:Passage){
    const original=row.cue===undefined?text:cues[row.cue].text;
    const before=original.slice(Math.max(0,row.start-115),row.start).split(/\r?\n/).pop()!;
    const after=original.slice(row.end,row.end+70).split(/\r?\n/)[0];
    return <p dir="auto">{before.length===115?"…":""}{before}<mark>{row.text}</mark>{after}{after.length===70?"…":""}</p>;
  }
  function search(s:string){find(s.trim());move(0)}
  return <div className="refBody">
    <section className="refLocal">
      <small><Icon name="text"/> Saved source</small>
      <h3>Check a quote</h3>
      <p>Find exact wording in this file. This search stays on your device.</p>
      <form onSubmit={e=>{e.preventDefault();search(phrase)}}>
        <input type="search" value={phrase} maxLength={400} autoComplete="off" spellCheck={false}
          placeholder="Paste an exact quote" aria-label="Exact quote" onChange={e=>{setPhrase(e.target.value);if(query)search("")}}/>
        <button disabled={!phrase.trim()}>Find</button>
      </form>
      <div className="refActions">
        <h4>{query?"Exact matches":"DOIs in this file"} · {hits.length}{more?"+":""}</h4>
        {query&&<button onClick={()=>{setPhrase("");search("")}}>Clear</button>}
      </div>
      {!hits.length&&<p role="status">{query?"No exact match. Check case, spacing and punctuation.":"No DOI detected. You can enter one or search by publication title."}</p>}
      {hits.slice(page*5,page*5+5).map(row=><div key={row.index} className="refHit">
        {context(row)}
        <div className="refActions">
          <button onClick={()=>jump(row)}>Open {locationOf(row)} <Icon name="arrow"/></button>
          {!query&&<button onClick={()=>select(row.text)}>Review DOI</button>}
        </div>
      </div>)}
      {hits.length>5&&<div className="refActions">
        <button disabled={!page} onClick={()=>move(page-1)}>Previous</button>
        <span>{page+1} / {Math.ceil(hits.length/5)}</span>
        <button disabled={(page+1)*5>=hits.length} onClick={()=>move(page+1)}>Next</button>
      </div>}
      {more&&<p>Showing the first 100 occurrences.</p>}
    </section>
    <section className="refOnline">
      <small><Icon name="article"/> {sample?"Offline sample":"Optional online lookup"}</small>
      <h3>Check a publication</h3>
      <p>{sample?"Try the sample DOI. This preview uses a built-in record and sends nothing.":"Look up a public DOI or title in Crossref. You review each request before it leaves SecondBrain."}</p>
      <div className="refMode" role="group" aria-label="Reference type">
        {(["doi","title"] as const).map(m=><button key={m} aria-pressed={mode===m}
          onClick={()=>{if(mode!==m){reset();edit("");change(m)}}}>{m==="doi"?"DOI":"Title"}</button>)}
      </div>
      <form onSubmit={e=>{e.preventDefault();if(input&&!review){reset();show(input)}}}>
        <input value={value} maxLength={mode==="doi"?220:160} spellCheck={false} autoComplete="off" autoCapitalize="off"
          aria-label={mode==="doi"?"Public DOI":"Publication title"} placeholder={mode==="doi"?"10.1126/science.1152408":"Enter a public title"}
          onChange={e=>{reset();edit(e.target.value)}}/>
        {!review&&<button disabled={!input}>Review</button>}
      </form>
      {value&&!input&&<p role="status">{mode==="doi"?"Enter a DOI starting with 10. or an https://doi.org/ link.":"Use 4–160 characters from a public title. Leave out links and emails."}</p>}
      {review&&<div className="refConsent" ref={panel}>
        <strong>{sample?"Sample request":"Send to api.crossref.org?"}</strong>
        <code dir="auto">{review.value}</code>
        <p>{sample?"The live app asks for approval at this step.":"Only this "+(mode==="doi"?"DOI":"title")+" is included in the query. Crossref can see your server’s IP. Keep private information out."}</p>
        <div className="refActions">
          <button onClick={reset}>Cancel</button>
          <button className="refGo" disabled={busy} onClick={check}>{busy?"Checking…":sample?"Show sample":"Send to Crossref"}</button>
        </div>
      </div>}
      <div ref={response} aria-live="polite">
        {error&&<p>{error}</p>}
        {rows&&input&&<>
          {!rows.length?<p>{sample?"No sample match. Try the DOI in the saved source.":"No matching record returned. Check the details or try a different title."}</p>:
            rows.map((r,i)=><RecordCard key={r.doi+i} input={input} row={r} sample={sample}/>)}
        </>}
      </div>
      <p className="refLimit">A record confirms publication details only. Check the original work before relying on a claim.</p>
    </section>
  </div>;
}
