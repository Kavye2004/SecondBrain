"use client";

import {createContext,useContext,useEffect,useState, type ReactNode} from "react";
import type {library} from "./session";
type Entry = Extract<Awaited<ReturnType<typeof library>>, {state:"ready"}>["items"][number];
type Content = Pick<Entry,"text"|"summary"|"summaryManual"|"cues">;
export const MetadataRevision=createContext(0);
export const Scope=createContext("");

function useContent<T>(key:string,delay=0) {
  const scope=useContext(Scope),revision=useContext(MetadataRevision);
  const [attempt,retry]=useState(0);
  const [result,set]=useState<{key:string;attempt:number;data?:T;error?:string}>();
  useEffect(()=>{
    if(!key) return;
    const controller=new AbortController();
    let live=true;
    const timer=setTimeout(()=>controller.abort(),15000);
    const start=setTimeout(async()=>{
      try {
        const res=await fetch("/content",{method:"POST",cache:"no-store",signal:controller.signal,
          headers:{"Content-Type":"application/json","X-Workspace":scope},body:key});
        if(!res.ok) {
          if(live) set({key,attempt,error:res.status===401?"Session changed. Reload to sign in.":res.status===404?
            "Item unavailable. Refresh the library.":"Could not load this content."});
          return;
        }
        const data=await res.json();
        if(live) set({key,attempt,data});
      } catch {if(live)set({key,attempt,error:"Connection interrupted."});}
      finally {clearTimeout(timer);}
    },delay);
    return ()=>{live=false;clearTimeout(start);clearTimeout(timer);controller.abort();};
  },[scope,key,attempt,delay,revision]);
  const active=result?.key===key && result.attempt===attempt ? result : undefined;
  return {data:active?.data,error:active?.error,retry:()=>retry(n=>n+1)};
}

export function useBodyFilter(term:string) {
  const result=useContent<string[]>(term?JSON.stringify({query:term}):"",280);
  return {...result,ids:new Set(result.data)};
}

export function ReadSource({item,children}:{item:Entry;children?:(value:Entry)=>ReactNode}) {
  const {data,error,retry}=useContent<Content>(JSON.stringify({id:item.id}));
  if(error) return <p role="alert">{error} <button className="outline" onClick={retry}>Retry</button></p>;
  if(!data) return <p role="status">Opening source…</p>;
  return children ? children({...item,...data}) : <div className="sourceText" dir="auto">{data.text||"No extracted text available."}</div>;
}

export function SourceDisclosure({item,label,children}:{item:Entry;label:string;children?:ReactNode}) {
  const [expanded,set]=useState(false);
  return <details className="original" onToggle={e=>set(e.currentTarget.open)}>
    <summary>{label}</summary>{children}{expanded && <ReadSource item={item}/>}
  </details>;
}
