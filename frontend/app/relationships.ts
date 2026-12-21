import type { Suggestion } from "@second-brain/shared/src/relations.mjs";
import {buildGraph, type GraphChat, type Vertex} from "./graph";

export type Layer = "All" | "Citations" | "Related";
type Item = {id:string; title:string; tags:string[]; status:string};

export function describeMatch(pair:Suggestion) {
  if (pair.same) return "Same extracted text";
  return pair.score >= .95 ? "Possible duplicate" : "Similar content";
}

export function buildLayers(rows:GraphChat[], items:Item[], pairs:Suggestion[], layer:Layer,
  threshold:number, hidden:Set<string>) {
  const graph = buildGraph(layer === "Related" ? [] : rows,items);
  const byId = new Map(items.map(item=>[item.id,item]));
  for (const item of items) {
    const key="Source"+item.id;
    if (!graph.has(key)) graph.set(key,{key,id:item.id,title:item.title,kind:"Source",edges:new Map()});
  }
  const links:Suggestion[]=[];
  if (layer !== "Citations") {
    for (const pair of pairs) {
      const {a,b,score}=pair;
      if (score<threshold || hidden.has(a+b) || a===b ||
        byId.get(a)?.status!=="ready" || byId.get(b)?.status!=="ready") continue;
      const left=graph.get("Source"+a)!, right=graph.get("Source"+b)!;
      (left.related??=new Map()).set(right.key,pair);
      (right.related??=new Map()).set(left.key,pair);
      links.push(pair);
    }
  }

  // Connected components are navigational groups. A chain is not a direct match.
  const groups:{label:string; members:Vertex[]}[]=[];
  const seen=new Set<string>();
  for (const start of graph.values()) {
    if (!start.related || seen.has(start.key)) continue;
    const members=[start];
    seen.add(start.key);
    const counts=new Map<string,number>();
    for (const node of members) {
      const tags=new Set(byId.get(node.id)!.tags.map(tag=>tag.trim().toLowerCase()).filter(Boolean));
      for (const tag of tags) counts.set(tag,(counts.get(tag)??0)+1);
      for (const key of node.related!.keys()) {
        if (!seen.has(key)) { seen.add(key); members.push(graph.get(key)!); }
      }
    }
    members.sort((a,b)=>b.related!.size-a.related!.size || a.title.localeCompare(b.title));
    const shared=[...counts].filter(([,n])=>n>1).sort((a,b)=>b[1]-a[1]);
    groups.push({label:shared[0]?.[0]??members[0].title,members});
  }
  groups.sort((a,b)=>b.members.length-a.members.length);
  return {graph,groups,links};
}

export function strongest(graph:Map<string,Vertex>,layer:Layer) {
  const nodes=[...graph.values()];
  const cited=nodes.filter(v=>v.kind==="Chat").sort((a,b)=>b.edges.size-a.edges.size)[0];
  if (layer!=="Related" && cited?.edges.size) return cited;
  return nodes.sort((a,b)=>(b.related?.size??0)-(a.related?.size??0))[0];
}
