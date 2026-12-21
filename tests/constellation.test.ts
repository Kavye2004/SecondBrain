import test from "node:test";
import assert from "node:assert/strict";
import { buildGraph } from "../frontend/app/graph";
import { arrange, connections, home, limit, neighborhood, project } from "../frontend/app/constellation";

const items = Array.from({length:150},(_,i)=>({id:String(i), title:"Record "+i}));
const graph=buildGraph([
  {id:"0",title:"Research",links:items.map(({id},i)=>({item_id:id,turns:i+1}))},
  {id:"next",title:"Related",links:[{item_id:"149",turns:2}]},
  {id:"none",title:"No links",links:[{item_id:"missing",turns:3}]}
],items);

test("bounded views prioritize strong citations and preserve access through re-selection",()=>{
  const nodes=neighborhood(graph,"Chat0",false,false);
  assert.equal(nodes.length,limit);
  assert.equal(nodes[1].key,"Source149");
  assert.equal(neighborhood(graph,"Chat0",true,true).length,13);
  assert.equal(neighborhood(graph,"Source0",true,false)[1].key,"Chat0");
  assert.deepEqual(neighborhood(graph,"bad",false,false),[]);
});

test("only loaded citation edges are drawn, once, with distinct chat and source ids",()=>{
  const local=neighborhood(graph,"Source149",true,false);
  assert.deepEqual(connections(local),[{a:0,b:1,weight:150},{a:0,b:2,weight:2}]);
  assert.equal(connections(neighborhood(graph,"Chatnone",true,false)).length,0);
  assert.equal(graph.has("Sourcemissing"),false);
});

test("layout is repeatable, finite and anchored, including an isolated node",()=>{
  for(const id of ["Chatnone","Chat0","Source0","Source149"]) {
    const nodes=neighborhood(graph,id,true,false);
    const points=arrange(nodes);
    assert.deepEqual(points,arrange(nodes));
    assert.deepEqual(points[0],{x:0,y:0,z:0});
    assert.ok(points.every(p=>Math.hypot(p.x,p.y,p.z)<=1.00001));
    assert.ok(arrange(nodes,true).every(p=>p.z===0));
  }
});

test("orbit changes depth, zoom and panning preserve the origin",()=>{
  const p={x:1,y:0,z:0};
  const a=project(p,home,800,500);
  const b=project(p,{...home,yaw:Math.PI/2},800,500);
  assert.equal(b.z,-1);
  assert.ok(b.scale<a.scale && b.x<a.x);
  assert.equal(project({x:0,y:0,z:0},{...home,x:10,zoom:3},800,500).x,410);
});
