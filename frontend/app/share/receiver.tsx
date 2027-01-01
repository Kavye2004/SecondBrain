"use client";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {saveClip} from "../clip/action";
import {blank,interpret,issues,type Draft} from "./draft";
import {ShareForm,ShareShell,type Save} from "./share-form";

type Received={draft:Draft;issue?:string;incoming?:boolean};
async function receive(discard:boolean):Promise<Received>{
 const marker=location.hash.slice(1);
 if(!marker)return {draft:blank};
 if(!/^receive-[0-9a-f-]{36}$/.test(marker))
  return {draft:blank,issue:Object.hasOwn(issues,marker)?issues[marker]:issues.expired};
 const worker=(await navigator.serviceWorker?.getRegistration("/share/incoming"))?.active;
 if(!worker||window.top!==window)return {draft:blank,issue:issues.unavailable};
 const share=await new Promise<Draft|null>(resolve=>{
   const channel=new MessageChannel();
   const end=(v:Draft|null)=>{clearTimeout(timer);channel.port1.close();resolve(v)};
   const timer=setTimeout(()=>end(null),8000);
   channel.port1.onmessage=e=>end(e.data);
   channel.port1.onmessageerror=()=>end(null);
   worker.postMessage({type:"receive",key:marker.slice(8),discard},[channel.port2]);
 });
 return share?{draft:interpret(share),incoming:true}:{draft:blank,issue:issues.expired};
}
export function ShareReceiver({account}:{account:{email:string;scope:string}|null}){
 const pending=useRef<Promise<Received>|null>(null);
 const [state,show]=useState<Received>();
 const signedIn=!!account;
 useEffect(()=>{
  let live=true;
  pending.current??=receive(!signedIn).catch(()=>({draft:blank,issue:issues.unavailable}));
  pending.current.then(value=>{
   if(!live)return;
   if(location.hash)history.replaceState(history.state,"","/share");
   pending.current=null;
   show(value);
  });
  return ()=>{live=false};
 },[signedIn]);
 if(!account)return <ShareShell><h1>Sign in to share</h1>
   <p>Sign in to SecondBrain, then send the item again. No draft was saved.</p>
   <Link href="/login" prefetch={false} className="sbShareGo">Sign in</Link></ShareShell>;
 if(!state)return <ShareShell><h1>Opening your share…</h1></ShareShell>;
 const save:Save=async item=>{
   const body=new FormData();
   body.set("title",item.title);
   if(item.kind!=="file"){
     body.set("kind",item.kind);body.set("value",item.value);
     return saveClip(body,account.scope);
   }
   body.set("file",item.file);
   const response=await fetch("/upload",{method:"POST",body,redirect:"error",headers:{"X-SB-Workspace":account.scope},
     signal:AbortSignal.timeout(80000)});
   const data=await response.json();
   if(response.status!==201)return {error:data.error||"Save unconfirmed. Check your Library before retrying."};
   return {labelled:data.labelled,queued:data.queued};
 };
 return <ShareForm initial={state.draft} issue={state.issue} incoming={state.incoming} email={account.email} save={save}/>;
}
