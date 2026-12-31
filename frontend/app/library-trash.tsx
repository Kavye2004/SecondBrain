"use client";

import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import type {Restored,Ticket,TrashPage,TrashRow} from "@second-brain/shared/src/trash.mjs";
import {Icon} from "./art";
import {Panel} from "./panel";
import {typeName} from "./collection-controls";
import {trash,trashProblem} from "./delete-item";

type Props={scope:string;close:()=>void;restored:(result:Restored)=>void};
export type Moved=Ticket & {title:string};

export function UndoMove({scope,moved,close,restored,open}:Props & {moved:Moved;open:()=>void}){
 const [busy,wait]=useState(false);
 const [error,warn]=useState("");
 const dismiss=useRef<HTMLButtonElement>(null);
 useEffect(()=>{
   if(busy||error)return;
   const timer=setTimeout(()=>dismiss.current?.click(),12000);
   return ()=>clearTimeout(timer);
 },[busy,error]);
 async function undo(){
   wait(true);
   try{restored(await trash(scope,{op:"restore",id:moved.id,ticket:moved.ticket}))}
   catch(e){warn(trashProblem(e));wait(false)}
 }
 return createPortal(<div className="trashToast" role={error?"alert":"status"}>
   <Icon name="trash"/><div>{error||<>Moved to Trash<strong dir="auto">{moved.title}</strong></>}</div>
   <button type="button" disabled={busy} onClick={error?open:undo}>{error?"View Trash":busy?"Restoring…":"Undo"}</button>
   <button ref={dismiss} className="icon" type="button" disabled={busy} aria-label="Dismiss Trash message" onClick={close}><Icon name="close"/></button>
 </div>,document.body);
}

export function LibraryTrash({scope,close,restored}:Props){
 const panel=useRef<HTMLDialogElement>(null);
 const [q,search]=useState("");
 const [offset,go]=useState(0);
 const [version,reload]=useState(0);
 const [page,show]=useState<TrashPage>();
 const [selected,choose]=useState<TrashRow>();
 const [busy,wait]=useState(false);
 const [issue,warn]=useState("");
 const [notice,tell]=useState("");
 const lock=useRef(false);
 useLayoutEffect(()=>{
   const el=panel.current!;
   el.showModal();
   el.querySelector<HTMLButtonElement>("[aria-label='Close Trash']")?.focus();
   return ()=>el.close();
 },[]);
 useEffect(()=>{
   let live=true;
   const timer=setTimeout(async()=>{
     try{
       const data=await trash(scope,{op:"list",offset,q});
       if(!live)return;
       if(offset>0&&!data.rows.length)go(0);else show(data);
     }catch(e){if(live)warn(trashProblem(e))}
   },q?175:0);
   return ()=>{live=false;clearTimeout(timer)};
 },[scope,q,offset,version]);
 function refresh(){
   choose(undefined);show(undefined);warn("");reload(v=>v+1);
 }
 function back(){
   if(lock.current)return;
   if(selected)choose(undefined);else close();
 }
 async function change(row:TrashRow,permanent:boolean){
   if(lock.current)return;
   lock.current=true;wait(true);warn("");tell("");
   const key={id:row.id,ticket:row.ticket};
   try{
     if(permanent){
       await trash(scope,{op:"purge",...key});
       tell("Permanently deleted “"+row.title+"”.");
     }else{
       const result=await trash(scope,{op:"restore",...key});
       restored(result);
       tell(restoreMessage(result));
     }
     refresh();
   }catch(e){
     choose(undefined);show(undefined);warn(trashProblem(e));
   }finally{lock.current=false;wait(false)}
 }
 return createPortal(<Panel className="libraryTrash" ref={panel} aria-label="Library Trash"
   onCancel={e=>{e.preventDefault();if(!lock.current)close()}}
   onKeyDown={e=>{if(e.key==="Escape"&&selected){e.stopPropagation();e.preventDefault();back()}}}>
   <header><span className="binMark"><Icon name="trash"/></span>
    <div><h2>{selected?"Delete forever?":"Trash"}</h2>
     {!selected&&<p>Library items stay here until you delete them forever.</p>}</div>
    <button className="icon" aria-label="Close Trash" disabled={busy} onClick={close}><Icon name="close"/></button></header>
   {selected?<section className="eraseReview">
     <strong dir="auto">{selected.title}</strong>
     <small>{typeName(selected.source_type)} · {selected.id.slice(-8)}</small>
     <p>This permanently removes the item, its search data and any original upload. Saved chats can still contain excerpts. You cannot undo this.</p>
     <div><button className="outline" disabled={busy} onClick={back}>Cancel</button>
       <button className="eraseFinal" disabled={busy} onClick={()=>void change(selected,true)}>{busy?"Deleting…":"Delete forever"}</button></div>
   </section>:<>
     <div className="binSearch"><Icon name="search"/>
      <input type="search" placeholder="Search by title or type" aria-label="Search Trash" maxLength={120} value={q}
        disabled={busy} onChange={e=>{search(e.target.value);show(undefined);go(0);warn("");tell("")}}/>
      <button className="icon" disabled={busy} title="Refresh Trash" aria-label="Refresh Trash" onClick={()=>{tell("");refresh()}}><Icon name="refresh"/></button></div>
     {issue?<p role="alert">{issue} <button onClick={refresh}>Refresh</button></p>:notice&&<p className="binNotice" role="status">{notice}</p>}
     {!issue&&!page&&<p role="status">Checking Trash…</p>}
     {page&&(!page.total?<div className="binEmpty"><Icon name={q?"search":"trash"}/><h3>{q?"No matching items":"Trash is empty"}</h3>
       <p>{q?"Try a shorter title or a file type.":"Items you move here can be restored to your Library."}</p></div>:
       <><div className="binBody" key={offset}>
         {page.rows.map(row=><article key={row.ticket} className="binRow">
           <span className="binType" data-kind={row.source_type}><Icon name={row.source_type}/></span>
           <div className="binInfo"><strong dir="auto">{row.title}</strong>
             <small>{typeName(row.source_type)} · {new Date(row.moved_at).toLocaleString(undefined,{dateStyle:"medium",timeStyle:"short"})}
               {row.bytes?" · "+(row.bytes/1048576<.1?Math.ceil(row.bytes/1024)+" KB":(row.bytes/1048576).toFixed(1)+" MB"):""}</small>
             {(row.project||row.links>0)&&<small>{[row.project,row.links?row.links+" collection"+(row.links===1?"":"s"):""].filter(Boolean).join(" · ")}</small>}
             {row.purging&&<small className="binPending">Deletion started. Retry to finish.</small>}</div>
           <div className="binActions">
             {!row.purging&&<button disabled={busy} onClick={()=>void change(row,false)}><Icon name="history"/>Restore</button>}
             <button className="binErase" disabled={busy} aria-label={"Delete forever "+row.title} title="Delete forever"
               onClick={()=>{tell("");choose(row)}}><Icon name="trash"/>{row.purging?"Retry":null}</button>
           </div>
         </article>)}
       </div>
       <footer><span>{offset+1}–{offset+page.rows.length} of {page.total}</span>
       {page.total>40&&<><button disabled={busy||!offset} onClick={()=>{show(undefined);go(offset-40)}}>Previous</button>
         <button disabled={busy||offset+40>=page.total} onClick={()=>{show(undefined);go(offset+40)}}>Next</button></>}</footer></>)}
   </>}
 </Panel>,document.body);
}
export function restoreMessage(r:Restored){
 return "Restored to Library."+(r.unfiled?" The previous project is unavailable. Restored outside projects.":"")+
   (r.lost?" Unavailable collection links skipped · "+r.lost:"");
}
