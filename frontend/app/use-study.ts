"use client";
import {useEffect,useState,useContext} from "react";
import {Scope} from "./source-content";
type Outcome<T>={data?:T;error?:string;busy:boolean};
export function useStudy<T>(body:string):Outcome<T>&{retry:()=>void}{
  const workspace=useContext(Scope);
  const [attempt,retry]=useState(0);
  const [result,set]=useState<Outcome<T>&{key:string}>();
  const key=workspace+"|"+attempt+"|"+body;
  useEffect(()=>{
    if(!body)return;
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),72000);
    let live=true;
    async function load(){
      try{
        const response=await fetch("/study",{method:"POST",cache:"no-store",signal:controller.signal,
          headers:{"Content-Type":"application/json","X-Workspace":workspace},body});
        if(!response.ok){
          const messages:Record<number,string>={
            401:"Your session changed. Reload the library.",403:"Local AI is disabled.",
            404:"This item is no longer available.",409:"The source changed. Refresh your library.",
            422:"No text was extracted from this source.",429:"Local AI is busy. Try again shortly.",
          };
          if(live)set({key,busy:false,error:messages[response.status]??"Could not load this result. Try again."});
          return;
        }
        const data=await response.json();
        if(live)set({key,data,busy:false});
      }catch{if(live)set({key,busy:false,error:"Connection interrupted. Try again."});}
      finally{clearTimeout(timer);}
    }
    void load();
    return ()=>{live=false;clearTimeout(timer);controller.abort();};
  },[body,workspace,key]);
  return {...(result?.key===key?result:{busy:!!body}),retry:()=>retry(i=>i+1)};
}
