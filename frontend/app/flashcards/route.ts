import {apiSession,workspaceKey} from "../session";
import {validId} from "../routes";
import {validCommand} from "@second-brain/shared/src/flashcards.mjs";

export async function POST(request:Request){
  const auth=await apiSession();
  const headers={"Cache-Control":"private, no-store"};
  const fail=(status:number)=>new Response(null,{status,headers});
  if(!auth||request.headers.get("X-Workspace")!==workspaceKey(auth.token))return fail(401);
  if(Number(request.headers.get("content-length"))>17000)return fail(413);
  const input=await request.json().catch(()=>null);
  if(typeof input?.item!=="string"||!validId(input.item)||!validCommand(input.cmd))return fail(400);
  try{
    const response=await fetch(auth.api+"/items/"+input.item+"/flashcards",{
      method:"POST",redirect:"error",cache:"no-store",
      signal:AbortSignal.any([request.signal,AbortSignal.timeout(20500)]),
      headers:{Authorization:"Bearer "+auth.token,"Content-Type":"application/json"},
      body:JSON.stringify(input.cmd)
    });
    return Response.json(await response.json(),{status:response.status,headers});
  }catch{return fail(503);}
}
