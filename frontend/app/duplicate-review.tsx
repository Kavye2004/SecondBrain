"use client";
import {createPortal} from "react-dom";
import {useState,useLayoutEffect,useEffect,useRef} from "react";
import type {View,Command,Review,Card} from "@second-brain/shared/src/duplicates.mjs";
import type {Ticket} from "@second-brain/shared/src/trash.mjs";
import {Panel} from "./panel";
import {typeName} from "./collection-controls";
import {Icon} from "./art";

async function review(scope:string,command:Command){
 const res=await fetch("/duplicate-data",{method:"POST",cache:"no-store",redirect:"error",
   signal:AbortSignal.timeout(28000),headers:{"Content-Type":"application/json","X-Workspace":scope},
   body:JSON.stringify(command)});
 const data=await res.json().catch(()=>null);
 if(!res.ok||!data)throw Error(res.status===401?"Account changed. Reload your workspace.":
   res.status===409?"This pair changed. Refresh and compare again.":data?.error==="SETUP"?
   "Check migration 0027 to enable duplicate review.":"Could not confirm the result. Check Trash and refresh.");
 return data;
}
const problem=(e:unknown)=>e instanceof Error&&e.name==="Error"?e.message:"Connection interrupted. Refresh to check the result.";
const filters:Record<View,string>={all:"Review",exact:"Same text",similar:"Similar",kept:"Kept"};
type Props={scope:string;close:()=>void;open:(id:string)=>void;moved:(receipt:Ticket,title:string)=>void};

export function DuplicateReview({scope,close,open,moved}:Props){
 const panel=useRef<HTMLDialogElement>(null);
 const [view,filter]=useState<View>("all");
 const [index,go]=useState(0);
 const [version,reload]=useState(0);
 const [data,show]=useState<Review>();
 const [error,warn]=useState("");
 const [notice,tell]=useState("");
 const [busy,wait]=useState(false);
 const [selected,choose]=useState<Card>();
 const pair=data?.pair;
 const counts=data?.stats;
 const count=counts?.[view==="all"?"pending":view]??0;
 useLayoutEffect(()=>{
   const el=panel.current!;
   el.showModal();
   return ()=>el.close();
 },[]);
 useLayoutEffect(()=>{
   if(panel.current)panel.current.scrollTop=0;
   if(selected)panel.current?.querySelector<HTMLButtonElement>(".dupeCancel")?.focus();
 },[selected,pair]);
 useEffect(()=>{
   let live=true;
   review(scope,{op:"list",offset:index,filter:view}).then((page:Review)=>{
     if(!live)return;
     if(!page.pair&&index>0)go(0);else show(page);
   }).catch(e=>{if(live)warn(problem(e))});
   return ()=>{live=false};
 },[scope,index,view,version]);
 function load(v:View,n:number,msg=""){
   warn("");tell(msg);choose(undefined);show(undefined);go(n);filter(v);reload(x=>x+1);
 }
 async function act(op:"keep"|"reopen"|"move"){
   if(!pair||busy||(op==="move"&&!selected))return;
   wait(true);warn("");tell("");
   const key={a:pair.cards[0].id,b:pair.cards[1].id,stamp:pair.stamp};
   try{
     if(op==="move"&&selected){
       const ticket=await review(scope,{op,id:selected.id,...key});
       if(ticket.id!==selected.id||!ticket.ticket)throw Error("Check Trash and refresh.");
       close();moved(ticket,selected.title);
     }else if(op!=="move"){
       await review(scope,{op,...key});
       load(view,index,op==="keep"?"Both saved. Reopen this pair under Kept.":"Pair returned to Review.");
     }
   }catch(e){warn(problem(e));choose(undefined);show(undefined)}
   finally{wait(false)}
 }
 return createPortal(<Panel ref={panel} className="dupeDialog" aria-label="Duplicate review" onCancel={e=>{
    e.preventDefault();if(!busy){if(selected)choose(undefined);else close()}
 }}>
   <header><span className="binMark"><Icon name="copy"/></span>
    <h2>{selected?"Move to Trash?":"Duplicate review"}</h2>
    <button disabled={busy} aria-label="Close duplicate review" className="icon" onClick={close}><Icon name="close"/></button>
   </header>
   {selected&&pair?<section className="dupeConfirm">
     <h3 dir="auto">{selected.title}</h3>
     <p>{typeName(selected.type)} · {selected.id.slice(-8)} · {selected.project||"Unfiled"}</p>
     <p>The other copy stays in your Library. Tags, notes and collection links won’t transfer. You can restore this item from Trash.</p>
     <footer><button disabled={busy} className="dupeCancel" onClick={()=>choose(undefined)}>Cancel</button>
     <button disabled={busy} className="eraseFinal" onClick={()=>void act("move")}>Move to Trash</button></footer>
   </section>:<>
   <div className="dupeTabs" role="group" aria-label="Review filters">
    {(Object.keys(filters) as View[]).map(v=><button key={v} aria-label={filters[v]} aria-pressed={view===v}
      disabled={busy} onClick={()=>load(v,0)}>{filters[v]} {counts&&<span>{counts[v==="all"?"pending":v]}</span>}</button>)}
    <button className="icon" aria-label="Refresh duplicates" disabled={busy} onClick={()=>load(view,0)}><Icon name="refresh"/></button>
   </div>
   {error?<p role="alert">{error}</p>:!data?<p role="status">Checking your Library…</p>:<>
    {notice&&<p role="status">{notice}</p>}
    {pair?<><div className="dupeReason"><strong>{pair.same?"Same extracted text":"Similar wording"}</strong>
       <span>{pair.same?"Original files can still differ.":`Cosine similarity ${pair.score.toFixed(3)} · Check both originals.`}</span></div>
      <div className="dupePair">{pair.cards.map((c,i)=><article key={c.id}>
        <div className="dupeKind"><Icon name={c.type}/>{i?"B":"A"} · {typeName(c.type)}<span>{new Date(c.date).toLocaleDateString(undefined,{dateStyle:"medium"})}</span></div>
        <h3 dir="auto">{c.title}</h3>
        <small>{c.project||"Unfiled"} · {c.links} collection{c.links===1?"":"s"} · {c.id.slice(-8)}</small>
        <p className="dupeText" dir="auto">{c.excerpt}{c.length>Array.from(c.excerpt).length?"…":""}</p>
        <small>{c.length.toLocaleString()} characters{c.size?" · "+Math.ceil(c.size/1024).toLocaleString()+" KB":""}</small>
        {!!c.tags?.length&&<div className="dupeTags">{c.tags.map((t,n)=><span key={n}>#{t}</span>)}</div>}
        {c.summary&&<details><summary>{c.manual?"Edited summary":"Summary"} preview</summary><p dir="auto">{c.summary}</p></details>}
        <div className="dupeActions"><button disabled={busy} onClick={()=>{close();open(c.id)}}>Open {i?"B":"A"} <Icon name="arrow"/></button>
          {!pair.kept&&<button disabled={busy} onClick={()=>choose(c)}><Icon name="trash"/>Trash {i?"B":"A"}</button>}</div>
       </article>)}</div>
       <footer><div><button disabled={busy||!index} onClick={()=>load(view,index-1)} aria-label="Previous pair">‹</button>
       <span>{index+1} of {count}</span><button disabled={busy||index+1>=count} onClick={()=>load(view,index+1)} aria-label="Next pair">›</button></div>
       <button className="dupePrimary" disabled={busy} onClick={()=>void act(pair.kept?"reopen":"keep")}>
       <Icon name={pair.kept?"history":"check"}/>{pair.kept?"Reopen pair":"Keep both"}</button></footer>
     </>:<div className="dupeEmpty"><Icon name="check"/><h3>{view==="kept"?"No kept pairs":"No pairs to review"}</h3>
       <p>{view==="kept"?"Pairs you keep together will appear here.":"There are no current matches in this view."}</p></div>}
     <small className="dupeFoot">Same text covers ready items in active projects and unfiled items. Similarity uses Brain Map’s strongest links at 0.95 or higher across {counts?.limited?"the latest 200":counts?.indexed} indexed items.</small>
   </>}
   </>}
 </Panel>,document.body);
}
