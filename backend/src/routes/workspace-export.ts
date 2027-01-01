import {preferences} from "./reply-style.js";
import type {FastifyInstance} from "fastify";
import {exportCommand,type Command} from "@second-brain/shared/src/export.mjs";
import {createAuthPreHandler,type AuthPreHandler} from "../plugins/auth.js";

const formats:Record<string,string[]>={
 pdf:["pdf"],image:["png","jpg"],audio:["wav","m4a"],video:["mp4","mov"]
};
async function read(owner:string,cmd:Command){
 const {supabase}=await import("../db/supabase.js");
 const {data,error}=await supabase.rpc("workspace_export_v1",{p_owner:owner,p_cmd:cmd})
  .abortSignal(AbortSignal.timeout(30000));
 if(error||!data)throw Error(error?.code??"UNAVAILABLE");
 if(cmd.op==="index"){
   try{return {...data,reply_style:(await preferences(owner,{op:"get"})).style}}
   catch{return {...data,reply_style:null}}
 }
 return data;
}
async function download(bucket:string,path:string){
 const {supabase}=await import("../db/supabase.js");
 const {data,error}=await supabase.storage.from(bucket).download(path);
 if(error||!data)throw Error("UNAVAILABLE");
 return Buffer.from(await data.arrayBuffer());
}
export async function workspaceExportRoute(app:FastifyInstance,deps:{
 authenticate?:AuthPreHandler;read?:typeof read;download?:typeof download
}={}){
 app.post("/workspace/export",{onRequest:deps.authenticate??createAuthPreHandler(),bodyLimit:1024},async(req,reply)=>{
  reply.header("Cache-Control","private, no-store").header("X-Content-Type-Options","nosniff");
  const cmd=req.body;
  if(!exportCommand(cmd))return reply.code(400).send({error:"INVALID"});
  const owner=req.user!.id;
  try{
   const row=await (deps.read??read)(owner,cmd);
   if(cmd.op!=="file")return row;
   const type:string=row.type;
   const ext=Object.hasOwn(formats,type)&&formats[type].find(x=>row.path===owner+"/"+cmd.id+"."+x);
   if(!ext)return reply.code(404).send({error:"MISSING"});
   const data=await (deps.download??download)(type==="audio"?"secondbrain-audio":"secondbrain-"+type+"s",row.path);
   if(!data.length||(row.bytes!=null&&row.bytes!==data.length))throw Error("SIZE");
   return reply.type("application/octet-stream").header("X-Original-Ext",ext).send(data);
  }catch(e){
   const code=e instanceof Error?e.message:"";
   if(code==="SB404")return reply.code(404).send({error:"MISSING"});
   return reply.code(503).send({error:["PGRST202","42883","42P01"].includes(code)?"SETUP":"UNAVAILABLE"});
  }
 });
}
