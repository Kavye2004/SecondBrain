"use client";
import {useEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import Link from "next/link";
import {topicTitle,type Linked,type Preview} from "@second-brain/shared/src/linked-chat.mjs";
import {Dialog} from "./collection-controls";
import {Icon} from "./art";
import type {chat as sendChat} from "./session";
import type {Conversation,Turn} from "./chat-api";
import {detail} from "./routes";

type Access={chat:typeof sendChat;scope:string};
type Start={source?:string;target?:string|null};
type Props=Access & {draftIds:string[];draftTitle:string;start:Start;close:()=>void;
  done:(id:string|null,ids:string[],project:string|null,title?:string)=>void};

export function ContextEditor({chat,scope,draftIds,draftTitle,start,close,done}:Props){
 const [review,set]=useState<Preview>();
 const [picking,pick]=useState(start.target===undefined);
 const [rows,list]=useState<Conversation[]>([]);
 const [query,search]=useState("");
 const [issue,warn]=useState("");
 const [busy,wait]=useState(false);
 const [title,name]=useState("");
 const [rename,accept]=useState(false);
 const [note,label]=useState("");
 const [loading,load]=useState(false);
 const [destination,choose]=useState(start.target);
 const ids=review?.sources.map(t=>t.id)??[];
 const target=review?.target?.id??null;
 const first=useRef(true);
 const currentTitle=review?.target?.custom??(!target?draftTitle:"");
 const valid=!!title.trim()&&title.trim().length<=80&&!/\p{Cc}/u.test(title);

 async function preview(id:string|null,sources?:string[],add?:string){
   wait(true);warn("");choose(id);
   try{
     const result=await chat({kind:"context",cmd:{op:"preview",target:id,
       ...(sources?{sources}:!id?{sources:draftIds}:{}),...(add?{add}:{})}},scope);
     if(!("context" in result))return warn("error" in result?result.error:"Check the chats again.");
     set(result.context);pick(false);name(topicTitle(result.context));accept(false);label("");
   }catch{warn("Could not load chat context. Retry in a moment.")}
   finally{wait(false)}
 }
 useEffect(()=>{
   if(first.current&&start.target!==undefined){
     first.current=false;
     void preview(start.target,undefined,start.source);
   }
   // The initial drop is consumed once for this dialog.
   // eslint-disable-next-line react-hooks/exhaustive-deps
 },[]);
 useEffect(()=>{
   if(!picking)return;
   let alive=true;
   const timer=setTimeout(async()=>{
     load(true);warn("");
     try{
       const result=await chat({kind:"list",offset:0,query},scope);
       if(alive){
         list("sessions" in result?result.sessions:[]);
         if("error" in result)warn(result.error);
       }
     }catch{if(alive)warn("Could not load chats.")}
     finally{if(alive)load(false)}
   },180);
   return ()=>{alive=false;clearTimeout(timer)};
 },[query,picking,chat,scope]);
 async function suggest(){
   wait(true);warn("");
   try{
     const r=await chat({kind:"context",cmd:{op:"suggest",target,sources:ids}},scope);
     if("suggestion" in r){name(r.suggestion);label(r.model?"Suggested by local AI":"Ollama unavailable · using topic keywords")}
     else warn("error" in r?r.error:"Edit the title below.");
   }catch{warn("Suggestion unavailable. You can still edit the title.")}
   finally{wait(false)}
 }
 async function apply(){
   if(!review||busy)return;
   const next=rename&&ids.length?title.trim():undefined;
   if(target){
     wait(true);warn("");
     try{
       const r=await chat({kind:"context",cmd:{op:"apply",target,sources:ids,stamp:review.stamp,...(next?{title:next}:{})}},scope);
       if(!("applied" in r))return warn("error" in r?r.error:"Check the conversation again.");
     }catch{return warn("Could not confirm. Reopen this chat before trying again.")}
     finally{wait(false)}
   }
   done(target,ids,review.project,next);
 }
 const choices=rows.filter(row=>row.id!==start.source&&row.id!==target&&!ids.includes(row.id));
 return createPortal(<Dialog title="Combine chats" close={close} busy={busy}>
  <div className="contextReview">
   {picking?<><strong>{review?"Add a conversation":"Choose where to use this chat"}</strong>
    <input type="search" aria-label="Find a conversation" value={query} onChange={e=>{list([]);search(e.target.value)}} placeholder="Search titles, questions or answers" maxLength={120}/>
    {!review&&<button disabled={busy} className="contextAdd" onClick={()=>void preview(null,undefined,start.source)}><Icon name="plus"/>New chat</button>}
    <div className="contextChoices">{choices.map(row=><button disabled={busy} key={row.id}
     onClick={()=>void (review?preview(target,ids,row.id):preview(row.id,undefined,start.source))}><Icon name="chat"/><span>{row.title}</span><small>{new Date(row.created_at).toLocaleDateString()}</small></button>)}
     {loading?"Finding chats…":!choices.length?"No other chats found.":null}</div>
    {review&&<button className="outline" disabled={busy} onClick={()=>{pick(false);warn("")}}>Back to review</button>}
   </>:review?<><div className="contextTo"><Icon name="chat"/><div><small>{review.target?"Adding to":"Draft · saved on first send"}</small>
     <strong dir="auto">{review.target?.title||draftTitle||"New chat"}</strong>
     <small>{review.projectName?"Files in "+review.projectName+" only":"Outside projects"}</small></div></div>
    <div className="contextLine"><strong>Earlier chats · {ids.length}/3</strong>
     <button className="contextAdd" disabled={busy||ids.length>=3} onClick={()=>{list([]);search("");pick(true)}}><Icon name="plus"/>Add chat</button></div>
    {review.sources.map(t=><div key={t.id} className="contextRow">
     <details><summary><Icon name="chevron"/><strong dir="auto">{t.title}</strong> · {t.count} {t.count===1?"turn":"turns"}</summary>
     {t.samples.map(r=><p key={r.id}>{r.n}. {r.q}</p>)}</details>
     <button className="icon" aria-label={"Remove "+t.title} disabled={busy} onClick={()=>void preview(target,ids.filter(i=>i!==t.id))}><Icon name="close"/></button></div>)}
    <small>Up to two relevant turns per chat, sampled from up to 36 across its history. Earlier replies help interpret your question. Answers still need Library evidence.</small>
    {!!ids.length&&<>
      <div className="contextLine"><strong>Combined title</strong><button disabled={busy} className="contextAdd" onClick={()=>void suggest()}>Suggest with AI</button></div>
      <input aria-label="Combined title" maxLength={80} value={title} disabled={busy} onChange={e=>{name(e.target.value);label("")}}/>
      {note&&<small>{note}</small>}
      <label><input type="checkbox" disabled={busy} checked={rename} onChange={e=>accept(e.target.checked)}/> {currentTitle?"Replace “"+currentTitle+"” with this title":"Use this title"}</label>
    </>}
    <div className="savebar"><button className="outline" disabled={busy} onClick={close}>Cancel</button>
     <button className="primary" disabled={busy||(rename&&!valid)||(!ids.length&&!target&&!draftIds.length)} onClick={()=>void apply()}>
       {!ids.length?"Clear context":target?"Save context":"Use in draft"}</button></div>
   </>:null}
   {busy&&<small role="status">Checking chats…</small>}
   {issue&&<div role="alert">{issue} {!picking&&!review&&destination!==undefined&&<>
     {start.source&&<button disabled={busy} onClick={()=>pick(true)}>Choose another destination</button>}
     <button disabled={busy} onClick={()=>void preview(destination,[])}>Review with links cleared</button></>}</div>}
  </div>
 </Dialog>,document.body);
}

export function ContextTrace({linked,chat,scope}:Access & {linked:Linked[]}){
 const [turn,set]=useState<{id:string;title:string;n:number;data?:Turn;error?:boolean}>();
 const seq=useRef(0);
 async function open(t:Linked,r:Linked["turns"][number]){
   const key=++seq.current,info={id:t.id,title:t.title,n:r.n};
   set(info);
   const result=await chat({kind:"open",id:t.id,offset:r.n-1},scope).catch(()=>null);
   const data=result&&"turns" in result?result.turns[0]:null;
   if(key===seq.current)set(data?.id===r.id?{...info,data}:{...info,error:true});
 }
 function close(){seq.current++;set(undefined)}
 return <div className="contextTrace">Earlier chats
  {linked.map(t=><span key={t.id}>{t.title} {t.turns.map(r=><button type="button" key={r.id} onClick={()=>void open(t,r)}>Turn {r.n}</button>)}</span>)}
  {turn&&createPortal(<Dialog title="Original turn" close={close} busy={false}>
    <div className="contextReview"><strong>{turn.title} · Turn {turn.n}</strong>
    {turn.data?<><b>{turn.data.question}</b><div>{turn.data.result.answer}</div>
     {turn.data.result.citations.map(c=><small key={c.label}>[{c.label}] {c.title} · {c.excerpt}</small>)}
     <Link href={detail("chat",turn.id)} onClick={close}>Open full conversation</Link></>:turn.error?"Original turn unavailable.":"Opening…"}</div>
  </Dialog>,document.body)}
 </div>;
}
