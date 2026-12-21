"use client";

import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Icon } from "./art";
import type { Vertex } from "./graph";
import { arrange, clamp, connections, home, project, type Camera } from "./constellation";

type Drag = {pointer:number; x:number; y:number; index:number; start:Camera; moved:boolean};
type Offset = {x:number; y:number};

export function StarMap({nodes, flat, selected, choose, types, matches}: {
  nodes: Vertex[]; flat:boolean; selected:string; choose:(key:string)=>void;
  types:Map<string,string>; matches:Set<string> | null;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [size,setSize] = useState({w:700,h:510});
  const [camera,setCamera] = useState(home);
  const [offsets,setOffsets] = useState<Record<string,Offset>>({});
  const [hover,setHover] = useState("");
  const [pan,setPan] = useState(false);
  const model = useMemo(()=>arrange(nodes,flat),[nodes,flat]);
  const lines = useMemo(()=>connections(nodes),[nodes]);
  const {w,h} = size;
  const active = nodes.find(n=>n.key===selected)!;
  const points = model.map((p,i)=>{
    const q=project(p,camera,w,h);
    const offset=offsets[nodes[i].key];
    return {...q,x:q.x+(offset?.x??0),y:q.y+(offset?.y??0)};
  });

  useEffect(()=>{
    const element=panel.current!;
    const observer=new ResizeObserver(([entry])=>{
      setSize({w:entry.contentRect.width,h:entry.contentRect.height});
    });
    observer.observe(element);
    function wheel(event:WheelEvent) {
      if (event.ctrlKey || event.metaKey || !element.matches(":focus-within")) return;
      event.preventDefault();
      zoom(event.deltaY<0 ? 1.12 : 1/1.12);
    }
    element.addEventListener("wheel",wheel,{passive:false});
    return ()=>{observer.disconnect();element.removeEventListener("wheel",wheel);};
  },[]);
  function zoom(m:number) { setCamera(c=>({...c,zoom:clamp(c.zoom*m,.5,3.5)})); }
  function reset() { setCamera(home); setOffsets({}); setPan(false); }
  function start(e:PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary || e.button!==0) return;
    const index=Number((e.target as Element).closest("[data-star]")?.getAttribute("data-star")??-1);
    e.currentTarget.focus({preventScroll:true});
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current={pointer:e.pointerId,x:e.clientX,y:e.clientY,index,start:camera,moved:false};
  }
  function move(e:PointerEvent<HTMLDivElement>) {
    const d=drag.current;
    if (!d || d.pointer!==e.pointerId) return;
    const dx=e.clientX-d.x, dy=e.clientY-d.y;
    if (!d.moved && Math.hypot(dx,dy)<4) return;
    d.moved=true;
    const c=d.start;
    if (d.index>=0) {
      const key=nodes[d.index]?.key;
      if (!key) return;
      setOffsets(old=>({...old,[key]:{x:(old[key]?.x??0)+dx,y:(old[key]?.y??0)+dy}}));
      d.x=e.clientX;d.y=e.clientY;
    } else if (flat || pan || e.shiftKey) setCamera({...c,x:c.x+dx,y:c.y+dy});
    else setCamera({...c,yaw:c.yaw+dx*.009,pitch:c.pitch-dy*.009});
  }
  const labels=new Set<number>();
  const occupied:Offset[]=[];
  const rank=(i:number)=>nodes[i].key===hover ? 5 : nodes[i]===active ? 4 :
    matches?.has(nodes[i].key) ? 3 : (active.edges.has(nodes[i].key) || active.related?.has(nodes[i].key)) ? 2 : 1;
  const order=points.map((_,i)=>i).sort((a,b)=>rank(b)-rank(a)||points[b].z-points[a].z);
  const labelWidth=w<460?108:148;
  for (const i of order) {
    const {x,y}=points[i];
    if (x<0 || x>w || y<0 || y>h) continue;
    const side=y>h-56?-1:1;
    const pos={x:clamp(x,labelWidth/2,w-labelWidth/2), y:y+side*32};
    if (occupied.some(b=>Math.abs(pos.x-b.x)<labelWidth && Math.abs(pos.y-b.y)<29)) continue;
    if (rank(i)<4 && points.some(p=>Math.abs(p.x-pos.x)<labelWidth/2 && Math.abs(p.y-pos.y)<24)) continue;
    labels.add(i);occupied.push(pos);
    if (labels.size>=(w<460?6:15)) break;
  }

  return <section className="universe" aria-label="Citation network">
    <div className="space" ref={panel} tabIndex={0} role="group" aria-label={flat?"2D graph":"3D graph"}
      aria-describedby="spaceHelp" onPointerDown={start} onPointerMove={move}
      onLostPointerCapture={()=>{drag.current=null;}}
      onPointerUp={e=>{
        const d=drag.current;
        if (d?.pointer===e.pointerId && !d.moved && nodes[d.index]) choose(nodes[d.index].key);
        drag.current=null;
      }}
      onKeyDown={e=>{
        const dx=Number(e.key==="ArrowRight")-Number(e.key==="ArrowLeft");
        const dy=Number(e.key==="ArrowDown")-Number(e.key==="ArrowUp");
        if (dx||dy) setCamera(c=>flat||pan||e.shiftKey ? {...c,x:c.x+dx*25,y:c.y+dy*25} :
          {...c,yaw:c.yaw+dx*.18,pitch:c.pitch-dy*.18});
        else if (e.key==="+" || e.key==="=") zoom(1.2);
        else if (e.key==="-") zoom(1/1.2);
        else if (e.key==="Home") reset();
        else return;
        e.preventDefault();
      }}>
      <svg width="100%" height="100%" aria-hidden="true">
        <defs>
          <pattern id="stars" width="173" height="151" patternUnits="userSpaceOnUse">
            {[...Array(19)].map((_,i)=><circle key={i} cx={(i*i*37+1)%173} cy={(i*73+5)%151}
              r={i%5===0?1:.55} fill="var(--accent)" opacity={.12+(i%4)*.085}/>)}
          </pattern>
          <linearGradient id="filament" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="var(--accent)"/><stop offset="1" stopColor="var(--second)"/>
          </linearGradient>
        </defs>
        <rect width="100%" height="100%" fill="url(#stars)"/>
        {!flat && <g fill="none" stroke="var(--accent)" transform={`translate(${w/2} ${h/2})`}>
          {[.23,.39,.45].map(r=><circle key={r} r={Math.min(w,h)*r} strokeOpacity=".1" strokeDasharray={r===.39?"3 8":"none"}/>)}
          <circle r={Math.min(w,h)*.452} strokeOpacity=".22" strokeWidth="4" strokeDasharray="1 14"/>
        </g>}
        {lines.map(({a,b,weight,semantic})=>{
          const start=points[a], end=points[b];
          const lit=nodes[a]===active||nodes[b]===active;
          const path=`M${start.x} ${start.y} L${end.x} ${end.y}`;
          if (semantic) return <path key={a+"-"+b} d={path} className="similarityLine"
            strokeWidth={lit ? 2.5 : 1.55} opacity={lit ? 1 : .57}/>;
          return <g key={a+"-"+b} opacity={lit?1:.44}>
            <path d={path} stroke={lit ? (start.x===end.x||start.y===end.y?"var(--second)":"url(#filament)") : "var(--accent)"} strokeOpacity={lit ? .8 : .74}
              strokeWidth={Math.min(3.3,.85+Math.log2(weight)*.65)}/>
            {lit && !flat && <path d={path} className="signal" pathLength="100"/>}
          </g>;
        })}
      </svg>
      {points.map(({x,y,z,scale},i)=>{
        const v=nodes[i], current=v===active, type=types.get(v.key)!;
        const marked=hover===v.key || current;
        const radius=(current?21:clamp(9+Math.sqrt(v.edges.size+(v.related?.size??0))*2.2,10,15))*(flat?1:scale);
        return <div key={v.key} data-star={i} data-kind={v.kind} data-current={current}
          className="star" title={v.title} aria-hidden="true"
          onPointerEnter={()=>setHover(v.key)} onPointerLeave={()=>setHover("")}
          style={{left:x,top:y,zIndex:marked?30:12+Math.round(z*9),opacity:matches&&!matches.has(v.key)&&!marked ? .22 : clamp(.88+z*.26,.56,1)}}>
          <span style={{width:2*radius,height:2*radius}}><Icon name={type}/></span>
          {labels.has(i) && <b style={{width:labelWidth,left:22+clamp(x,labelWidth/2,w-labelWidth/2)-x,
            top:22+(y>h-56?-1:1)*(radius+16)}}>{v.title}</b>}
        </div>;
      })}
    </div>
    <div className="spaceControls">
      {!flat && <button title="Pan instead of rotate" aria-label="Pan" aria-pressed={pan} onClick={()=>setPan(!pan)}>✥</button>}
      <button aria-label="Zoom out" onClick={()=>zoom(1/1.2)}>−</button>
      <output>{Math.round(camera.zoom*100)}%</output>
      <button aria-label="Zoom in" onClick={()=>zoom(1.2)}>+</button>
      <button aria-label="Reset view" title="Reset view" onClick={reset}><Icon name="refresh"/></button>
    </div>
    <div id="spaceHelp">{flat?"Drag to pan":"Drag to orbit"} · Select a node · Arrow keys to move</div>
  </section>;
}
