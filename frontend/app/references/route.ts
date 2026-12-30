import {apiSession,workspaceKey} from "../session";
import {lookupInput} from "@second-brain/shared/src/references.mjs";

export async function POST(req:Request){
  const headers={"Cache-Control":"private, no-store"};
  const fail=(status:number)=>new Response(null,{status,headers});
  const auth=await apiSession();
  if(!auth||req.headers.get("X-Workspace")!==workspaceKey(auth.token))return fail(401);
  if(Number(req.headers.get("content-length"))>1500)return fail(413);
  const raw=await req.json().catch(()=>null);
  const input=lookupInput(raw?.mode,raw?.value);
  if(!input||raw.consent!==true||input.value!==raw.value||Object.keys(raw).length!==3)return fail(400);
  try{
    const r=await fetch(auth.api+"/references",{method:"POST",cache:"no-store",redirect:"error",
      signal:AbortSignal.any([req.signal,AbortSignal.timeout(13500)]),
      headers:{Authorization:"Bearer "+auth.token,"Content-Type":"application/json"},
      body:JSON.stringify({...input,consent:true})});
    if(!r.ok)return fail(r.status);
    return Response.json(await r.json(),{headers});
  }catch{return fail(503);}
}
