import {apiSession,workspaceKey} from "../session";
import {exportCommand} from "@second-brain/shared/src/export.mjs";

export async function POST(req:Request){
  const headers={"Cache-Control":"private, no-store"};
  const fail=(status:number)=>new Response(null,{status,headers});
  const auth=await apiSession();
  if(!auth||req.headers.get("X-Workspace")!==workspaceKey(auth.token))return fail(401);
  if(Number(req.headers.get("content-length"))>1024)return fail(413);
  const cmd=await req.json().catch(()=>null);
  if(!exportCommand(cmd))return fail(400);
  try{
    const r=await fetch(auth.api+"/workspace/export",{method:"POST",cache:"no-store",redirect:"error",
      signal:AbortSignal.any([req.signal,AbortSignal.timeout(60000)]),
      headers:{Authorization:"Bearer "+auth.token,"Content-Type":"application/json"},body:JSON.stringify(cmd)});
    if(cmd.op==="file"&&r.ok){
      const ext=r.headers.get("X-Original-Ext");
      if(!ext||! /^(pdf|png|jpg|wav|m4a|mov|mp4)$/.test(ext))return fail(502);
      return new Response(r.body,{headers:{...headers,"Content-Type":"application/octet-stream","X-Content-Type-Options":"nosniff","X-Original-Ext":ext}});
    }
    return Response.json(await r.json(),{headers,status:r.status});
  }catch{return fail(503);}
}
