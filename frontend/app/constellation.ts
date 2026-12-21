import type { Vertex } from "./graph";

export type Point = { x: number; y: number; z: number };
export type Camera = { yaw: number; pitch: number; zoom: number; x: number; y: number };
export const home: Camera = { yaw: 0, pitch: 0, zoom: 1, x: 0, y: 0 };
export const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max));
export const limit = 80;

// Bound the physics cost independently of the size of the searchable directory.
export function neighborhood(graph: Map<string,Vertex>, root: string, local: boolean, flat: boolean) {
  const first = graph.get(root);
  if (!first) return [];
  const max = flat ? 13 : limit;
  const chosen = new Set([first]);
  function include(node: Vertex) {
    const related=[...(node.related ?? [])].sort((a,b)=>b[1].score-a[1].score);
    const citations=[...node.edges].sort((a,b)=>b[1]-a[1]);
    for (const [key] of [...related,...citations]) {
      if (chosen.size >= max) break;
      const target = graph.get(key);
      if (target) chosen.add(target);
    }
  }
  include(first);
  if (!local && !flat) {
    for (const node of chosen) {
      if (chosen.size >= max) break;
      if (node !== first) include(node);
    }
    for (const node of graph.values()) {
      if (chosen.size >= max) break;
      if (node.edges.size || node.related?.size) { chosen.add(node); include(node); }
    }
  }
  // A library with no citations can still be explored, without inventing links.
  if (!local && !flat && chosen.size===1) {
    for (const node of graph.values()) {
      if (chosen.size >= max) break;
      chosen.add(node);
    }
  }
  return [...chosen];
}

export function connections(nodes: Vertex[]) {
  const indices = new Map(nodes.map((v,i) => [v.key,i]));
  const lines: {a:number; b:number; weight:number; semantic?:boolean}[] = [];
  nodes.forEach((node,a) => {
    for (const key of node.related?.keys() ?? []) {
      const b=indices.get(key);
      if (b !== undefined && b > a) lines.push({a,b,weight:1,semantic:true});
    }
    for (const [key,weight] of node.edges) {
      const b = indices.get(key);
      if (b !== undefined && b > a) lines.push({a,b,weight});
    }
  });
  return lines;
}

// A seeded spherical spiral, then spring attraction and pairwise repulsion.
// Only the selected origin is pinned. Coordinates never leave this component.
export function arrange(nodes: Vertex[], flat = false): Point[] {
  const n = nodes.length;
  const points = nodes.map((_,i) => {
    if (!i) return {x:0,y:0,z:0};
    const angle = flat ? (i-1)*2*Math.PI/(n-1)-Math.PI/2 : i*2.399963 - 2.85;
    return {x:Math.cos(angle),y:Math.sin(angle),z:flat ? 0 : .72*Math.sin(i*4.3)};
  });
  if (flat || n <= 1) return points;
  const lines = connections(nodes);
  const force = points.map(() => ({x:0,y:0,z:0}));
  for (let step=0;step<72;step++) {
    for (const f of force) f.x=f.y=f.z=0;
    function pair(a:number,b:number,spring:boolean) {
      const x=points[a].x-points[b].x, y=points[a].y-points[b].y, z=points[a].z-points[b].z;
      const d=Math.sqrt(x*x+y*y+z*z+.002);
      const k=spring ? .17*(.95-d)/d : .04/(d*d*d)+.025/(x*x+y*y+.008);
      force[a].x+=k*x; force[b].x-=k*x;
      force[a].y+=k*y; force[b].y-=k*y;
      const axial=spring ? k : .04/(d*d*d);
      force[a].z+=axial*z; force[b].z-=axial*z;
    }
    for (let i=0;i<n;i++) for (let j=0;j<i;j++) pair(i,j,false);
    for (const {a,b} of lines) pair(a,b,true);
    for (let i=1;i<n;i++) {
      const p=points[i], f=force[i], dt=.6*(1-step/80);
      p.x+=dt*clamp(f.x-.032*p.x,-.24,.24);
      p.y+=dt*clamp(f.y-.032*p.y,-.24,.24);
      p.z+=dt*clamp(f.z-.053*p.z,-.24,.24);
    }
  }
  // Fit the initial camera while retaining depth when orbiting.
  const extent=(axis:keyof Point)=>Math.max(.01,...points.map(p=>Math.abs(p[axis])));
  const wide=extent("x"), tall=extent("y"), depth=extent("z");
  return points.map(({x,y,z})=>{
    const q={x:x/wide,y:y/tall,z:.58*z/depth};
    const size=Math.max(1,Math.hypot(q.x,q.y,q.z));
    return {x:q.x/size,y:q.y/size,z:q.z/size};
  });
}

export function project(p: Point, c: Camera, w: number, h: number) {
  const x=p.x*Math.cos(c.yaw)+p.z*Math.sin(c.yaw);
  const depth=p.z*Math.cos(c.yaw)-p.x*Math.sin(c.yaw);
  const y=p.y*Math.cos(c.pitch)-depth*Math.sin(c.pitch);
  const z=p.y*Math.sin(c.pitch)+depth*Math.cos(c.pitch);
  const scale=3.6/(3.6-z);
  return {x:w/2+c.x+x*scale*c.zoom*w*.395, y:h/2+c.y+y*scale*c.zoom*h*.38, z, scale};
}
