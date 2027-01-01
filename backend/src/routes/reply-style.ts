import type {FastifyInstance} from "fastify";
import {styleCommand,type StyleCommand,type StyleRow} from "@second-brain/shared/src/reply-style.mjs";
import {createAuthPreHandler,type AuthPreHandler} from "../plugins/auth.js";

export async function preferences(owner:string,cmd:StyleCommand):Promise<StyleRow>{
 const {supabase}=await import("../db/supabase.js");
 const {data,error}=await supabase.rpc("reply_style_v1",{p_owner:owner,p_cmd:cmd})
   .abortSignal(AbortSignal.timeout(9000));
 if(error||!data)throw Error(error?.code??"UNAVAILABLE");
 return data;
}
export async function replyStyleRoute(app:FastifyInstance,deps:{authenticate?:AuthPreHandler;run?:typeof preferences}={}){
 app.post("/chat/style",{onRequest:deps.authenticate??createAuthPreHandler(),bodyLimit:512},async(req,reply)=>{
  reply.header("Cache-Control","private, no-store");
  if(!styleCommand(req.body))return reply.code(400).send({error:"INVALID"});
  try{return await (deps.run??preferences)(req.user!.id,req.body)}
  catch(e){
   const code=e instanceof Error?e.message:"";
   if(code==="SB409")return reply.code(409).send({error:"STALE"});
   return reply.code(503).send({error:["PGRST202","42883","42P01"].includes(code)?"SETUP":"UNAVAILABLE"});
  }
 });
}
