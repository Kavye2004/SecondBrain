import type {FastifyInstance} from "fastify";
import {projectCommand} from "@second-brain/shared/src/project-tree.mjs";
import {searchEnabled} from "@second-brain/shared/src/embeddings.mjs";
import {createAuthPreHandler,type AuthPreHandler} from "../plugins/auth.js";
import {board,projectRank,ProjectError} from "../services/projects.js";

export async function projectsRoute(app:FastifyInstance,deps:{
  authenticate?:AuthPreHandler;execute?:typeof board;lookup?:typeof projectRank;enabled?:typeof searchEnabled
}={}){
  app.addHook("onRequest",async(_req,reply)=>{reply.header("Cache-Control","private, no-store")});
  app.post("/projects",{onRequest:deps.authenticate??createAuthPreHandler(),bodyLimit:8192},async(req,reply)=>{
    const cmd=req.body;
    const fail=(status:number,code:string)=>reply.code(status).send({error:{code}});
    if(!projectCommand(cmd))return fail(400,"BAD_COMMAND");
    const owner=req.user!.id;
    try{
      if(cmd.op==="search"){
        if(!(deps.enabled??searchEnabled)())return fail(503,"SEARCH_DISABLED");
        const {hits,count}=await (deps.lookup??projectRank)(owner,cmd,cmd.query);
        return {hits,count};
      }
      return await (deps.execute??board)(owner,cmd);
    }catch(err){
      if(err instanceof ProjectError)return fail(409,err.message);
      return fail(503,"PROJECT_UNAVAILABLE");
    }
  });
}
