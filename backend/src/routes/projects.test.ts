import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import {projectCommand} from "@second-brain/shared/src/project-tree.mjs";
import {projectAnswer,ProjectError} from "../services/projects.js";
import {projectsRoute} from "./projects.js";
import {chatRoute} from "./chat.js";
import {buildServer} from "../index.js";

const id="11111111-1111-4111-8111-111111111111";
const other="22222222-2222-4222-8222-222222222222";
const project={id,nested:true};
const hit={id:other,source_type:"pdf",title:null,passage:"Buses leave at ten.",similarity:0.95};
const rank={hits:[hit],count:11,name:"Trips",version:"abc"};

test("project API requires authentication",async t=>{
 const app=buildServer();t.after(()=>app.close());
 const r=await app.inject({method:"POST",url:"/projects",payload:{op:"list"}});
 assert.equal(r.statusCode,401);
});
test("rejects mixed or unbounded project commands before touching the database",()=>{
 for(const c of [null,{},[],{op:"constructor"},{op:"create",name:"  ",parent:null},{op:"list",owner:"x"},
   {op:"files",ids:[id,id],parent:null},{op:"move",id,parent:1},{op:"trash",id,force:true},
   {op:"search",id,nested:"yes",query:"q"},{op:"rename",id,name:"x\ny"}])assert.equal(projectCommand(c),false);
 assert.ok(projectCommand({op:"restore",id,parent:null,name:"Graphs"}));
});
test("project search and assignments get their owner from the authenticated session",async t=>{
 const app=Fastify();t.after(()=>app.close());
 await projectsRoute(app,{authenticate:async r=>{r.user={id:"A",email:null}},enabled:()=>true,
  execute:async(owner,cmd)=>{assert.equal(owner,"A");assert.equal(cmd.op,"files");return {nodes:[],files:{},chats:[],changed:null}},
  lookup:async(owner,scope,q)=>{assert.equal(owner,"A");assert.equal(scope.id,id);assert.equal(q,"bus");return rank}});
 const post=(payload:object)=>app.inject({method:"POST",url:"/projects",payload});
 assert.equal((await post({op:"files",ids:[other],parent:id})).statusCode,200);
 assert.equal((await post({op:"files",ids:[other],parent:id,owner:"B"})).statusCode,400);
 const r=await post({op:"search",...project,query:"bus"});
 assert.deepEqual(r.json(),{hits:[hit],count:11});
 assert.match(String(r.headers["cache-control"]),/no-store/);
});
test("re-rank each turn, restrict citations, and fail closed if a project changes",async()=>{
 let called=0;
 const ask=async(foreign=false,empty=false)=>projectAnswer("A",null,project,"Time?","Time?",{},{
   lookup:async()=>{called++;return empty?{...rank,hits:[]}:rank},
   ask:async(_owner,_q,_settings,selection)=>{
     assert.deepEqual(selection.ids,[other]);
     return {selection,status:"answered",answer:"Ten.",citations:[{label:1,item_id:foreign?id:other,source_type:"pdf",title:null,excerpt:hit.passage}]};
   },
   save:async(owner,session,p,version)=>{
     assert.equal(owner,"A");assert.equal(session,null);assert.equal(p.nested,true);assert.equal(version,"abc");return id;
   }
 });
 const res=await ask();assert.equal(res.sessionId,id);assert.equal(res.project.count,11);
 await assert.rejects(ask(true),/PROJECT_CHANGED/);
 await assert.rejects(ask(false,true),/PROJECT_INDEX/);
 assert.equal(called,3);
});
test("project chats reject mixed selection and never retry the whole Library",async t=>{
 const app=Fastify({ajv:{customOptions:{removeAdditional:false}}});t.after(()=>app.close());
 let full=0;
 await chatRoute(app,{authenticate:async r=>{r.user={id:"A",email:null}},enabled:()=>true,
   ask:async()=>{full++;throw Error()},project:async()=>{throw new ProjectError("PROJECT_CHANGED")}});
 const post=(payload:object)=>app.inject({method:"POST",url:"/chat",payload:{question:"When?",...payload}});
 assert.equal((await post({project,selection:{mode:"ask",ids:[id]}})).statusCode,400);
 assert.equal((await post({project})).statusCode,409);
 assert.equal(full,0);
});
