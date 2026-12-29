import test from "node:test";
import assert from "node:assert/strict";
import {projectTree} from "../shared/src/project-tree.mjs";

const seed=[{owner:"A",id:"course",name:"CSE",parent:null},
  {owner:"A",id:"unit",name:"Data structures",parent:"course"},
  {owner:"A",id:"lesson",name:"Trees",parent:"unit"},
  {owner:"A",id:"other",name:"Revision",parent:null},
  {owner:"B",id:"private",name:"Private project",parent:null}];

test("nested projects expose a complete path and explicit inclusive scope",()=>{
  const rows=projectTree(seed,"A").create("topic","Traversal","lesson");
  const tree=projectTree(rows,"A");
  assert.deepEqual(tree.path("topic").map(x=>x.name),["CSE","Data structures","Trees","Traversal"]);
  assert.deepEqual(tree.scope("unit"),["unit"]);
  assert.deepEqual(tree.scope("unit",true),["unit","lesson","topic"]);
  assert.deepEqual(tree.order.map(x=>x.depth),[0,1,2,3,0]);
});
test("moves preserve identity and descendants, reject cycles, and keep owners separate",()=>{
  const tree=projectTree(seed,"A");
  assert.throws(()=>tree.move("unit","unit"));
  assert.throws(()=>tree.move("course","lesson"));
  assert.throws(()=>tree.move("private","course"));
  assert.throws(()=>tree.create("x","test","private"));
  assert.throws(()=>tree.move("unit","private"));
  assert.throws(()=>tree.scope("private",true));
  const moved=tree.move("unit","other");
  assert.deepEqual(projectTree(moved,"A").path("lesson").map(r=>r.id),["other","unit","lesson"]);
  assert.deepEqual(projectTree(moved,"B").order,projectTree(seed,"B").order);
  assert.equal(projectTree(moved,"A").move("unit",null)[1].parent,null);
  assert.deepEqual(tree.path("lesson").map(r=>r.id),["course","unit","lesson"]);
});
test("broken trees never get silently promoted into roots",()=>{
  assert.throws(()=>projectTree(seed.slice(1),"A"));
  assert.throws(()=>projectTree([...seed,seed[0]],"A"));
  assert.throws(()=>projectTree([{owner:"A",id:"a",parent:"b"},{owner:"A",id:"b",parent:"a"}],"A"));
});
