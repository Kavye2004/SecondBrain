import { apiSession,workspaceKey } from "../session";
import { validId } from "../routes";

export async function POST(request:Request){
  const auth=await apiSession();
  const headers={"Cache-Control":"private, no-store"};
  const fail=(status:number)=>new Response(null,{status,headers});
  if(!auth||request.headers.get("X-Workspace")!==workspaceKey(auth.token))return fail(401);
  if(Number(request.headers.get("content-length"))>2300)return fail(413);
  const input=await request.json().catch(()=>null);
  if(typeof input?.id!=="string"||!validId(input.id))return fail(400);
  const {id,...action}=input;
  if(!["guide","explain","chapter","teach"].includes(action.action)||JSON.stringify(action).length>2048)return fail(400);
  try{
    const response=await fetch(auth.api+"/items/"+id+"/study",{
      method:"POST",redirect:"error",cache:"no-store",
      signal:AbortSignal.any([request.signal,AbortSignal.timeout(["guide","chapter"].includes(action.action)?13000:69000)]),
      headers:{Authorization:"Bearer "+auth.token,"Content-Type":"application/json"},
      body:JSON.stringify(action),
    });
    if(!response.ok)return fail(response.status);
    return Response.json(await response.json(),{headers});
  }catch{return fail(503);}
}
