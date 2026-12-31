import type {FastifyInstance} from "fastify";
import {duplicateCommand,type Command} from "@second-brain/shared/src/duplicates.mjs";
import {createAuthPreHandler,type AuthPreHandler} from "../plugins/auth.js";

async function execute(owner:string,cmd:Command){
 const {supabase}=await import("../db/supabase.js");
 const {data,error}=await supabase.rpc("duplicate_review_v1",{p_owner:owner,p_cmd:cmd})
   .abortSignal(AbortSignal.timeout(24000));
 if(error||!data)throw Error(error?.code??"UNAVAILABLE");
 return data;
}
export async function duplicateRoute(app:FastifyInstance,deps:{authenticate?:AuthPreHandler;run?:typeof execute}={}){
 app.post("/items/duplicates",{onRequest:deps.authenticate??createAuthPreHandler(),bodyLimit:1024},async(req,reply)=>{
   reply.header("Cache-Control","private, no-store");
   if(!duplicateCommand(req.body))return reply.code(400).send({error:"INVALID"});
   try{return await (deps.run??execute)(req.user!.id,req.body)}
   catch(e){
     const code=e instanceof Error?e.message:"";
     if(["SB410","SB409","SB404"].includes(code))return reply.code(409).send({error:"STALE"});
     return reply.code(503).send({error:["PGRST202","42883","42P01"].includes(code)?"SETUP":"UNAVAILABLE"});
   }
 });
}
