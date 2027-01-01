"use client";
import {useEffect,useRef,useState} from "react";
import {saveClip} from "./action";
import {ClipFrame,Review,type Clip,type Save} from "./review";

type Runtime={sendMessage:(id:string,request:object,callback:(result:unknown)=>void)=>void;lastError?:unknown};
function receive():Promise<Clip>{
 const match=/^#([a-p]{32})\.([a-f0-9-]{36})$/.exec(location.hash);
 const runtime=(window as Window&{chrome?:{runtime?:Runtime}}).chrome?.runtime;
 if(!match||!runtime||window.top!==window||location.origin!=="http://localhost:3000")return Promise.reject();
 return new Promise((resolve,reject)=>{
   const timer=setTimeout(reject,12000);
   runtime.sendMessage(match[1],{type:"claim",nonce:match[2]},value=>{
     clearTimeout(timer);
     const item=value as Clip;
     if(runtime.lastError||!item||typeof item.title!=="string"||item.title.length>120||
       typeof item.url!=="string"||item.url.length>8192||!/^https?:\/\//i.test(item.url)||
       typeof item.body!=="string"||!(item.kind==="text"&&item.body.length<=50000||
       item.kind==="article"&&item.body===""||item.kind==="image"&&item.body.length<5600000&&
       item.body.startsWith("data:image/jpeg;base64,/9j/")))return reject();
     resolve(item);
   });
 });
}
export function Receiver({account}:{account:{email:string;scope:string}|null}){
 const pending=useRef<Promise<Clip>|null>(null);
 const [clip,set]=useState<Clip>();
 const [failed,fail]=useState(false);
 useEffect(()=>{
   if(!account?.scope)return;
   let active=true;
   pending.current??=receive();
   pending.current.then(value=>{if(active)set(value)},()=>{if(active)fail(true)})
     .finally(()=>{if(active){history.replaceState(history.state,"","/clip");pending.current=null}});
   return ()=>{active=false};
 },[account?.scope]);
 const save:Save=async clip=>{
   if(!account)throw Error();
   const form=new FormData();
   form.set("title",clip.title.trim());
   if(clip.kind==="image"){
     const data=Uint8Array.from(atob(clip.body.split(",")[1]),v=>v.charCodeAt(0));
     form.set("file",new Blob([data],{type:"image/jpeg"}),"screenshot.jpg");
     const res=await fetch("/upload",{method:"POST",body:form,redirect:"error",signal:AbortSignal.timeout(75000),
       headers:{"X-SB-Workspace":account.scope}});
     const result=await res.json();
     return res.status===201?{labelled:result.labelled,queued:result.queued}:
       {error:result.error||"Upload unconfirmed. Check your Library before retrying."};
   }
   form.set("kind",clip.kind);
   form.set("value",clip.kind==="article"?clip.url:clip.body.trim()+"\n\nSource · "+clip.url);
   return saveClip(form,account.scope);
 };
 if(account&&clip)return <Review clip={clip} email={account.email} save={save}/>;
 return <ClipFrame>
  <h1>{!account?"Sign in to save a clip":failed?"Open a fresh clip":"Opening your clip…"}</h1>
  <p>{!account?"Sign in on localhost, then reopen Clipper on the original page.":failed?
    "Use the SecondBrain extension on a webpage. A review link works once and expires after two minutes.":"Waiting for the SecondBrain extension."}</p>
  {(!account||failed)&&<a className="clipPrimary" href={account?"/library":"/login"}>{account?"Open Library":"Sign in"}</a>}
 </ClipFrame>;
}
