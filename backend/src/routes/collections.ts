import type {FastifyInstance} from "fastify";
import {collectionCommand,type Command,type Board} from "@second-brain/shared/src/collections.mjs";
import {createAuthPreHandler,type AuthPreHandler} from "../plugins/auth.js";

class CollectionError extends Error {}
async function execute(owner:string,cmd:Command):Promise<Board>{
  const {supabase}=await import("../db/supabase.js");
  const drop="entry" in cmd;
  const {data,error}=await supabase.rpc(drop?"collection_drop_v1":"collection_board_v1",{p_owner:owner,p_cmd:cmd})
    .abortSignal(AbortSignal.timeout(15000));
  if(error){
    if(error.code==="23505")throw new CollectionError("NAME_TAKEN");
    if(["P0001","23503","23514"].includes(error.code))throw new CollectionError("SELECTION_CHANGED");
    if(["42883","PGRST202","42P01"].includes(error.code))throw new CollectionError(drop?"DROP_SETUP":"SETUP");
    throw Error();
  }
  if(!data)throw Error();
  return data;
}
export async function collectionsRoute(app:FastifyInstance,deps:{authenticate?:AuthPreHandler;execute?:typeof execute}={}){
  app.addHook("onRequest",async(_req,reply)=>{reply.header("Cache-Control","private, no-store")});
  app.post("/collections",{onRequest:deps.authenticate??createAuthPreHandler(),bodyLimit:8192},async(req,reply)=>{
    const fail=(status:number,code:string)=>reply.code(status).send({error:{code}});
    if(!collectionCommand(req.body))return fail(400,"BAD_COMMAND");
    try{return await (deps.execute??execute)(req.user!.id,req.body)}
    catch(e){
      if(e instanceof CollectionError)return fail(e.message.endsWith("SETUP")?503:409,e.message);
      return fail(503,"UNAVAILABLE");
    }
  });
}
