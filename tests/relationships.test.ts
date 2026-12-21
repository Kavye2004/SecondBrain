import { test } from "node:test";
import assert from "node:assert/strict";
import {parseRelations} from "@second-brain/shared/src/relations.mjs";
import {buildLayers,describeMatch,strongest} from "../frontend/app/relationships";
import {connections,neighborhood} from "../frontend/app/constellation";
import {chatRequest} from "../frontend/app/chat-api";

const id=(i:number)=>i+"0000000-1111-2222-3333-444444444444";
const items=["Coral","Reef","Tides"].map((title,i)=>({id:id(i),title,tags:["Ocean"],status:"ready"}));
const rows=[{id:id(0),title:"Marine life",links:[{item_id:id(0),turns:3}]}];
const links=[{a:id(0),b:id(1),score:.87,same:false},{a:id(1),b:id(2),score:.75,same:false}];
const payload={links,indexed:3,limited:false};
test("suggestions and citations coexist without sharing counts or namespaces",()=>{
  const {graph,groups}=buildLayers(rows,items,links,"All",.75,new Set());
  assert.equal(strongest(graph,"All").kind,"Chat");
  const reef=graph.get("Source"+id(1))!;
  assert.equal(reef.edges.size,0);
  assert.equal(reef.related?.size,2);
  assert.equal(graph.get("Source"+id(0))!.edges.get("Chat"+id(0)),3);
  assert.equal(graph.get("Source"+id(0))!.related?.has("Source"+id(2)),false);
  assert.equal(groups.length,1);
  assert.equal(groups[0].label,"ocean");
  assert.equal(groups[0].members.length,3);
  const lines=connections(neighborhood(graph,reef.key,false,false));
  assert.equal(lines.filter(l=>l.semantic).length,2);
  assert.equal(lines.find(l=>!l.semantic)!.weight,3);
});
test("threshold and hidden pairs change only suggestions, including without chat history",()=>{
  const result=buildLayers([],items,links,"Related",.85,new Set());
  assert.equal(result.links.length,1);
  assert.equal(result.graph.size,3);
  assert.equal(result.groups[0].members.length,2);
  const hidden=buildLayers(rows,items,links,"All",.85,new Set([id(0)+id(1)]));
  assert.equal(hidden.links.length,0);
  assert.equal(hidden.graph.get("Chat"+id(0))!.edges.size,1);
  assert.equal(buildLayers(rows,items,links,"Citations",.65,new Set()).groups.length,0);
  assert.equal(buildLayers(rows,items,links,"Related",.65,new Set()).graph.has("Chat"+id(0)),false);
});
test("missing and unready items cannot become suggested neighbours",()=>{
  const subset=[items[0],{...items[1],status:"failed"}];
  assert.equal(buildLayers([],subset,links,"All",.65,new Set()).links.length,0);
  assert.equal(buildLayers([],[],links,"All",.65,new Set()).graph.size,0);
});
test("high scores alone never imply matching extracted text",()=>{
  assert.equal(describeMatch({...links[0],score:1}),"Possible duplicate");
  assert.equal(describeMatch({...links[0],same:true}),"Same extracted text");
  assert.equal(describeMatch(links[0]),"Similar content");
});
test("reject self links, reversed pairs, repeated links, invalid scores and oversized neighbourhoods",()=>{
  for (const patch of [{a:id(1)},{a:id(2)},{a:"invalid"},{score:1.1},{score:NaN},{score:.64},{same:"yes"}])
    assert.throws(()=>parseRelations({...payload,links:[{...links[0],...patch}]}));
  assert.throws(()=>parseRelations({...payload,links:[links[0],links[0]]}));
  assert.throws(()=>parseRelations({...payload,indexed:6,links:[1,2,3,4,5].map(i=>({...links[0],b:id(i)}))}));
});
test("authenticated graph client isolates suggestions from missing migration or account failure",async()=>{
  const auth={api:"https://example.invalid",token:"token"};
  const request={kind:"related"} as const;
  const response=await chatRequest(request,auth,async(url,init)=>{
    assert.equal(url,auth.api+"/chat/sessions/graph/related");
    assert.equal(init?.cache,"no-store");
    assert.equal(new Headers(init?.headers).get("Authorization"),"Bearer token");
    return Response.json(payload);
  });
  assert.deepEqual(response,{related:payload});
  assert.ok("error" in await chatRequest(request,null));
  assert.ok("error" in await chatRequest(request,auth,async()=>new Response("",{status:503})));
});
