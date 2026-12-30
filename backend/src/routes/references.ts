import type {FastifyInstance} from "fastify";
import {lookupInput} from "@second-brain/shared/src/references.mjs";
import {createAuthPreHandler,type AuthPreHandler} from "../plugins/auth.js";
import {publications,RegistryBusy} from "../services/publications.js";

export async function referenceRoute(app:FastifyInstance,deps:{
  authenticate?:AuthPreHandler;lookup?:typeof publications;clock?:()=>number;
}={}){
  let next=0,busy=false;
  const now=deps.clock??Date.now;
  app.addHook("onRequest",async(_req,reply)=>{reply.header("Cache-Control","private, no-store")});
  app.post<{Body:{mode:unknown;value:unknown;consent:unknown}}>("/references",{
    onRequest:deps.authenticate??createAuthPreHandler(),bodyLimit:1500,
  },async(req,reply)=>{
    const fail=(status:number,code:string)=>reply.code(status).send({error:{code,message:"Reference check unavailable."}});
    const body=req.body;
    if(body?.consent!==true||Object.keys(body).length!==3)return fail(400,"CONSENT_REQUIRED");
    const input=lookupInput(body.mode,body.value);
    if(!input||input.value!==body.value)return fail(400,"INVALID_REFERENCE");
    if(busy||now()<next)return fail(429,"PLEASE_WAIT");
    busy=true;next=now()+1100;
    try{
      const rows=await (deps.lookup??publications)(input);
      return {rows};
    }catch(err){
      if(err instanceof RegistryBusy){next=now()+60000;return fail(429,"PLEASE_WAIT");}
      return fail(503,"REGISTRY_UNAVAILABLE");
    }finally{busy=false;}
  });
}
