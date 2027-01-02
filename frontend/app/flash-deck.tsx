"use client";
import {useContext,useEffect,useMemo,useRef,useState} from "react";
import {anchorOf,matches,type Card,type Command,type Deck} from "@second-brain/shared/src/flashcards.mjs";
import {quizBank} from "@second-brain/shared/src/quiz.mjs";
import {studyPassages,type Passage,type Source} from "@second-brain/shared/src/study.mjs";
import {Scope} from "./source-content";
import {Icon} from "./art";

type Draft={id?:string;index:number;front:string;back:string};
export type Round={revision:number;ids:string[];pos:number;again:string[];shown:boolean};
type Props={item:string;source:Source;start?:Passage;jump:(row:Passage)=>void;round?:Round;review:(v?:Round)=>void};
const errors:Record<string,string>={
  SOURCE:"This passage changed. Refresh the Library and choose the source again.",
  SETUP:"Flashcards need database migration 0030.",INVALID:"Check the question and answer.",
  MISSING:"This source is no longer available.",FULL:"This deck already has 100 cards.",
  DUPLICATE:"A card with that question already exists. Try different wording.",
  CONFLICT:"Another save changed this deck. Copy any unsaved writing before reloading.",
  AUTH:"Your session changed. Reload the Library."
};
function place(row:Passage){
 const t=row.seconds;
 return t===undefined?"Paragraph "+row.paragraph:Math.floor(t/60)+":"+String(Math.floor(t%60)).padStart(2,"0");
}
function Illustration(){
 return <svg className="deckArt" viewBox="0 0 244 172" aria-hidden="true">
   <circle cx="121" cy="87" r="81" fill="#fff" opacity=".08"/>
   <ellipse cx="121" cy="87" rx="115" ry="48" stroke="#fff" opacity=".45" strokeDasharray="3 5" fill="none" transform="rotate(-23 121 87)"/>
   <g transform="rotate(-21 94 92)"><rect x="52" y="36" width="90" height="113" rx="12" fill="#9cdacd"/><path d="M67 54h48M67 65h31" stroke="#defef4" strokeWidth="5" strokeLinecap="round"/></g>
   <g transform="rotate(-7 115 86)"><rect x="76" y="25" width="92" height="118" rx="12" fill="#c1b4ff"/></g>
   <g transform="rotate(13 149 84)"><rect x="100" y="20" width="96" height="123" rx="13" fill="#fff"/>
    <rect x="111" y="32" width="74" height="73" rx="8" fill="#edf1ff"/>
    <circle cx="162" cy="53" r="12" fill="#ffc477"/>
    <path d="M111 87l25-31 23 29 12-14 14 17v9q0 8-8 8h-58q-8 0-8-8Z" fill="#9395fa"/>
    <path d="M111 94q17 1 35-10t39 7v6q0 8-8 8h-58q-8 0-8-8Z" fill="#5255cd"/>
    <path d="M116 117h56m-56 11h32" stroke="#c9d1f3" strokeWidth="5" strokeLinecap="round"/>
   </g>
   <path d="M43 16q0 15 15 16-15 1-15 16-1-15-16-16 15-1 16-16M209 111q1 13 14 14-13 1-14 14-1-13-14-14 13-1 14-14" fill="#ffe8a6"/>
   <circle cx="32" cy="112" r="4" fill="#a0f6dd"/>
 </svg>;
}
async function request(item:string,workspace:string,cmd:Command,signal:AbortSignal):Promise<Deck>{
 const response=await fetch("/flashcards",{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json","X-Workspace":workspace},
   body:JSON.stringify({item,cmd}),signal:AbortSignal.any([signal,AbortSignal.timeout(23000)])});
 const value=await response.json().catch(()=>null);
 if(!response.ok||!Array.isArray(value?.cards))throw Error(response.status===401?"AUTH":value?.error||"UNAVAILABLE");
 return value;
}
export function FlashDeck({item,source,start,jump,round,review}:Props){
 const workspace=useContext(Scope);
 const [attempt,reload]=useState(0);
 const key=workspace+"|"+item+"|"+attempt;
 const [loaded,setLoaded]=useState<{key:string;deck?:Deck;error?:string}>();
 const deck=loaded?.key===key?loaded.deck:undefined;
 const rows=useMemo(()=>studyPassages(source),[source]);
 const [draft,write]=useState<Draft|undefined>(()=>start?{front:"",back:"",index:matches(start,rows[start.index])?start.index:-1}:undefined);
 const [query,filter]=useState("");
 const [remove,confirm]=useState(false);
 const [saving,setSaving]=useState(false);
 const [failure,fail]=useState("");
 const [notice,notify]=useState("");
 const body=useRef<HTMLDivElement>(null);
 const controller=useRef<AbortController|null>(null);
 useEffect(()=>{
   const task=new AbortController();
   controller.current=task;
   request(item,workspace,{op:"get"},task.signal).then(
    deck=>{if(!task.signal.aborted)setLoaded({key,deck})},
    e=>{if(!task.signal.aborted)setLoaded({key,error:e.message||"UNAVAILABLE"})}
   );
   return ()=>task.abort();
 },[item,key,workspace]);
 const cards=deck?.cards??[];
 const linked=(card:Card)=>!card.stale&&matches(card.anchor,rows[card.anchor.index]);
 const ready=cards.filter(linked);
 const run=round&&round.revision===deck?.revision&&round.ids.every(id=>ready.some(c=>c.id===id))?round:undefined;
 const active=run&&ready.find(c=>c.id===run.ids[run.pos]);
 const row=draft&&rows[draft.index];
 const picks=useMemo(()=>{
   const q=query.trim().toLowerCase();
   const options=(q?rows.filter(r=>r.text.toLowerCase().includes(q)):rows);
   const list=options.slice(0,60);
   if(row&&!list.includes(row))list.unshift(row);
   return {list,total:options.length};
 },[rows,row,query]);
 const hint=useMemo(()=>row&&quizBank({source_type:"text",extracted_text:row.text})[0],[row]);
 const editing=!!draft;
 useEffect(()=>{body.current?.scrollTo(0,0)},[editing,run?.pos,run?.shown,remove]);
 function edit(value?:Draft){
   write(value);filter("");confirm(false);fail("");notify("");review();
 }
 async function save(cmd:Command){
   const task=controller.current;
   if(!task||saving||task.signal.aborted)return;
   setSaving(true);fail("");
   try{
     const next=await request(item,workspace,cmd,task.signal);
     if(task.signal.aborted)return;
     setLoaded({key,deck:next});edit();notify(cmd.op==="delete"?"Card deleted.":"Card saved.");
   }catch(e){if(!task.signal.aborted)fail(e instanceof Error?e.message:"UNAVAILABLE")}
   finally{if(!task.signal.aborted)setSaving(false)}
 }
 function begin(ids:string[]){
   if(deck&&ids.length){notify("");review({revision:deck.revision,ids,pos:0,again:[],shown:false})}
 }
 const error=failure||(loaded?.key===key&&loaded.error);
 const alert=error&&<div role="alert">{errors[error]??"Could not confirm the result. Check your connection and reload the deck."}
  {(!deck||!["INVALID","DUPLICATE","FULL","SOURCE"].includes(error))&&<button onClick={()=>{edit();reload(n=>n+1)}}>Reload deck</button>}</div>;
 if(!deck)return <div className="quizBody flashBody">{alert||<p role="status">Opening flashcards…</p>}</div>;
 return <div className="quizBody flashBody" ref={body}>
  {draft?<form className="flashEditor" onSubmit={e=>{
    e.preventDefault();
    if(!remove&&row&&draft.front.trim()&&draft.back.trim())void save({op:"save",revision:deck.revision,id:draft.id,front:draft.front,back:draft.back,anchor:anchorOf(row)});
  }}>
   {remove&&draft.id?<><h3>Delete this card?</h3><p dir="auto">{draft.front}</p><p>The original source will stay in your Library.</p>
     <div className="flashLine"><button type="button" disabled={saving} onClick={()=>confirm(false)}>Cancel</button>
      <button type="button" className="removeCard" disabled={saving} onClick={()=>{if(draft.id)void save({op:"delete",id:draft.id,revision:deck.revision})}}>Confirm delete</button></div>
   </>:<>
    <div className="flashLine"><h3>{draft.id?"Edit card":"New card"}</h3>
     {draft.id&&<button className="removeCard" type="button" disabled={saving} onClick={()=>confirm(true)}><Icon name="trash"/>Delete</button>}</div>
    {rows.length>10&&<input type="search" value={query} aria-label="Find source passage" placeholder="Find source passage" onChange={e=>filter(e.target.value)}/>}
    <label className="flashPicker">Source passage
     <select value={draft.index} onChange={e=>{write({...draft,index:Number(e.target.value)});fail("")}}>
      {!row&&<option disabled value={-1}>Source changed · Choose a passage</option>}
      {picks.list.map(p=><option key={p.index} value={p.index}>{place(p)} · {p.text.slice(0,65)}</option>)}
     </select>
    </label>
    {picks.total>60&&<p>Showing the first 60 matches. Search to narrow the list.</p>}
    {!picks.total&&<p>No matches. The previous selection is still active.</p>}
    {row&&<blockquote dir="auto">{row.text}</blockquote>}
    {hint&&!draft.front&&!draft.back&&<button type="button" onClick={()=>write({...draft,front:hint.left+"____"+hint.right,back:hint.answer})}><Icon name="bolt"/>Suggest a card</button>}
    <label>Question<textarea dir="auto" rows={2} placeholder="What do you want to remember?" maxLength={320} value={draft.front} onChange={e=>{write({...draft,front:e.target.value});if(failure==="DUPLICATE")fail("")}}/></label>
    <label>Answer<textarea dir="auto" rows={3} placeholder="Write the answer in your own words" maxLength={1200} value={draft.back} onChange={e=>write({...draft,back:e.target.value})}/></label>
    <div className="flashLine"><button type="button" disabled={saving} onClick={()=>edit()}>Cancel</button>
     <button type="submit" className="quizGo" disabled={saving||!row||!draft.front.trim()||!draft.back.trim()}>{saving?"Saving…":"Save card"}</button></div>
   </>}
   {alert}
  </form>:run?<>
    <div className="flashLine"><strong role="status">{active?"Card "+(run.pos+1)+" of "+run.ids.length:"Round complete"}</strong>
     <button onClick={()=>review()}>Back to deck</button></div>
    <progress value={run.pos} max={run.ids.length} aria-label="Cards reviewed"/>
    {active?<>
     <section className="flashFace" aria-live="polite">
      <small>Question</small><h3 dir="auto">{active.front}</h3>
      {run.shown&&<><small>Your answer</small><p dir="auto">{active.back}</p></>}
     </section>
     {!run.shown?<button className="quizGo" onClick={()=>review({...run,shown:true})}>Show answer</button>:<>
       <div className="flashLine"><button onClick={()=>review({...run,pos:run.pos+1,shown:false,again:[...run.again,active.id]})}>Again</button>
       <button className="quizGo" onClick={()=>review({...run,pos:run.pos+1,shown:false})}>Got it</button></div>
       <div className="quizQuote"><small>Original passage</small><blockquote dir="auto">{active.anchor.text}</blockquote>
        <button onClick={()=>jump(rows[active.anchor.index])}>Open {place(rows[active.anchor.index])} <Icon name="arrow"/></button></div>
     </>}
    </>:<>
     <section className="flashFace"><small>Self-review</small><h3>{run.ids.length-run.again.length} of {run.ids.length} remembered</h3>
      <p>{run.again.length?run.again.length+" to practise again.":"You cleared this round."}</p></section>
     <button className="quizGo" onClick={()=>begin(run.again.length?run.again:run.ids)}>{run.again.length?"Retry marked cards":"Review again"}</button>
    </>}
  </>:<>
   <div className="deckBanner"><Illustration/><h3>{!cards.length?"Your first card":ready.length+" ready to review"}</h3>
    <p>{cards.length?"Recall the answer, then check the original.":"Turn a passage into a question you can practise."}</p>
    <button disabled={!ready.length&&!!cards.length} onClick={()=>cards.length?begin(ready.map(c=>c.id)):edit({front:"",back:"",index:0})}>{cards.length?"Start review":"Create a card"} <Icon name="arrow"/></button>
   </div>
   <div className="flashLine"><h3>My cards · {cards.length}</h3><button disabled={cards.length>=100} onClick={()=>edit({front:"",back:"",index:0})}>＋ New card</button></div>
   {notice&&<div role="status">{notice}</div>}
   {cards.length===100&&<p>Deck full. Remove a card to add another.</p>}
   {!cards.length&&<p>Cards are private to this source. Review progress lasts while the reader stays open.</p>}
   {cards.map((c,i)=><button key={c.id} className="flashItem" onClick={()=>edit({...c,index:linked(c)?c.anchor.index:-1})}>
    <b>{String(i+1).padStart(2,"0")}</b><span dir="auto">{c.front}<small>{linked(c)?place(rows[c.anchor.index]):"Source changed · Relink to review"}</small></span>
    <span>Edit</span>
   </button>)}
  </>}
 </div>;
}
