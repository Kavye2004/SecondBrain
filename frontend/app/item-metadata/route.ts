import {apiSession,workspaceKey} from "../session";
import {metadataCommand} from "@second-brain/shared/src/metadata.mjs";

export async function POST(req:Request){
  const headers={"Cache-Control":"private, no-store"};
  const fail=(status:number)=>new Response(null,{status,headers});
  const auth=await apiSession();
  if(!auth||req.headers.get("X-Workspace")!==workspaceKey(auth.token))return fail(401);
  if(Number(req.headers.get("content-length"))>32768)return fail(413);
  const cmd=await req.json().catch(()=>null);
  if(!metadataCommand(cmd))return fail(400);
  try{
    const r=await fetch(auth.api+"/items/metadata",{method:"POST",cache:"no-store",redirect:"error",
      signal:AbortSignal.any([req.signal,AbortSignal.timeout(42000)]),
      headers:{Authorization:"Bearer "+auth.token,"Content-Type":"application/json"},body:JSON.stringify(cmd)});
    return Response.json(await r.json(),{headers,status:r.status});
  }catch{return fail(503);}
}
