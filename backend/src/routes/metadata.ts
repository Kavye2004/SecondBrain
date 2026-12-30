import type {FastifyInstance} from "fastify";
import {metadataCommand,type Command,type Metadata} from "@second-brain/shared/src/metadata.mjs";
import {createAuthPreHandler,type AuthPreHandler} from "../plugins/auth.js";

async function execute(owner:string,cmd:Command){
  const {supabase}=await import("../db/supabase.js");
  const {data,error}=await supabase.rpc("item_metadata_v1",{p_owner:owner,p_cmd:cmd})
    .abortSignal(AbortSignal.timeout(12000));
  return {data:data as Metadata|null,code:error?(error.code||"UNAVAILABLE"):undefined};
}
export async function metadataRoute(app:FastifyInstance,deps:{authenticate?:AuthPreHandler;execute?:typeof execute}={}){
  app.addHook("onRequest",async(_req,reply)=>{reply.header("Cache-Control","private, no-store")});
  app.post("/items/metadata",{onRequest:deps.authenticate??createAuthPreHandler(),bodyLimit:32768},async(req,reply)=>{
    const fail=(status:number,code:string)=>reply.code(status).send({error:{code}});
    if(!metadataCommand(req.body))return fail(400,"BAD_COMMAND");
    try{
      const {data,code}=await (deps.execute??execute)(req.user!.id,req.body);
      if(code==="SB409")return fail(409,"CHANGED");
      if(code==="P0001")return fail(400,"BAD_COMMAND");
      if(code&&["42883","42703","PGRST202"].includes(code))return fail(503,"SETUP");
      if(code)return fail(503,"UNAVAILABLE");
      if(!data)return fail(404,"NOT_FOUND");
      if(data.id.toLowerCase()!==req.body.id.toLowerCase())return fail(503,"UNAVAILABLE");
      return data;
    }catch{return fail(503,"UNAVAILABLE")}
  });
}
