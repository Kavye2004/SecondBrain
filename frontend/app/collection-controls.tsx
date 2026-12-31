"use client";
import {useState,useRef,useLayoutEffect,type ReactNode} from "react";
import type {Board,Command,Collection} from "@second-brain/shared/src/collections.mjs";
import {Panel} from "./panel";
import {Icon} from "./art";
const errors:Record<string,string>={
  NAME_TAKEN:"That name is already used. Check archived collections too.",
  DROP_SETUP:"Check Supabase migration 0023 to enable drag and drop.",
  SETUP:"Apply migration 0021 in Supabase to enable Collections.",
  SELECTION_CHANGED:"This selection has changed. Refresh Collections and try again.",
  BAD_COMMAND:"Check the name and select up to 100 entries."
};
export async function request(scope:string,cmd:Command):Promise<Board>{
  const r=await fetch("/collection-data",{method:"POST",cache:"no-store",redirect:"error",
    headers:{"Content-Type":"application/json","X-Workspace":scope},body:JSON.stringify(cmd),signal:AbortSignal.timeout(25000)});
  const result=await r.json().catch(()=>null);
  if(!r.ok||!result)throw Error(r.status===401?"Session changed. Reload your workspace.":errors[result?.error?.code]??"Collections unavailable. Check your connection and refresh.");
  return result;
}
export function Dialog({title,close,busy,children}:{title:string;close:()=>void;busy:boolean;children:ReactNode}){
  const dialog=useRef<HTMLDialogElement>(null);
  useLayoutEffect(()=>{
    const el=dialog.current!;el.showModal();el.querySelector("input")?.focus();
    return ()=>el.close();
  },[]);
  return <Panel className="clDialog" aria-label={title} ref={dialog} onCancel={e=>{e.preventDefault();if(!busy)close()}}>
    <div className="dialogHead"><h2>{title}</h2><button className="icon" aria-label={title==="Combine chats"||title==="Original turn"?"Close "+title:"Close collection panel"} disabled={busy} onClick={close}><Icon name="close"/></button></div>
    {children}
  </Panel>;
}
export function NameForm({initial="",busy,submit}:{initial?:string;busy:boolean;submit:(name:string)=>void}){
  const [name,set]=useState(initial);
  return <form className="clName" onSubmit={e=>{e.preventDefault();if(name.trim())submit(name.trim())}}>
    <input aria-label="Collection name" maxLength={80} placeholder="Collection name" required value={name} onChange={e=>set(e.target.value)}/>
    <button className="primary" disabled={busy||!name.trim()}>{initial?"Save":"Create"}</button></form>;
}
export function Mark({group}:{group:Collection}){
  const seed=Array.from(group.id).reduce((a,b)=>a+b.charCodeAt(0),0);
  return <span aria-hidden="true" className={"clMark tone"+seed%4}><Icon name="collections"/></span>;
}
export const typeName=(k:string)=>({text:"Note",article:"Article",pdf:"PDF",image:"Image",audio:"Audio",video:"Video",chat:"Chat"}[k]??k);
