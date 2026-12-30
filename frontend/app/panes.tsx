"use client";
import {Panel} from "./panel";
import {createContext,useContext,useEffect,useLayoutEffect,useRef,useState,type CSSProperties,type ReactNode} from "react";
import {clamp,columns,parseSizes,type Pane,type Sizes} from "./pane-math";
import {Icon} from "./art";

const key="sb:panes:v1";
function read(){
  try{return parseSizes(localStorage.getItem(key)??"")}catch{return {}}
}
function useWidth(element?:React.RefObject<HTMLElement|null>){
  const [width,set]=useState(()=>document.documentElement.clientWidth);
  useLayoutEffect(()=>{
    const node=element?.current??document.documentElement;
    const measure=()=>set(node.clientWidth);
    measure();
    const observer=typeof ResizeObserver==="function"?new ResizeObserver(measure):null;
    observer?.observe(node);
    window.addEventListener("resize",measure);
    return ()=>{observer?.disconnect();window.removeEventListener("resize",measure)};
  },[element]);
  return width;
}
type Layout={
  links:boolean;toggleLinks:()=>void;
  sizes:ReturnType<typeof columns>;prefs:Sizes;
  update:(pane?:Pane,value?:number)=>void;
};
const LayoutContext=createContext<Layout|null>(null);
const labels={rail:"Navigation",links:"Connections",map:"Brain map inspector"};

export function PaneFrame({children,collapsed,links,toggleLinks}:{children:ReactNode;collapsed:boolean;links:boolean;toggleLinks:()=>void}){
  const width=useWidth();
  const [prefs,set]=useState<Sizes>(read);
  const sizes=columns(width,collapsed,prefs,window.innerWidth,links);
  useEffect(()=>{
    const timer=setTimeout(()=>{try{localStorage.setItem(key,JSON.stringify(prefs))}catch{}},100);
    return ()=>clearTimeout(timer);
  },[prefs]);
  function update(pane?:Pane,value?:number){
    if(!pane){set({});return}
    set(before=>({...before,[pane]:value}));
  }
  return <LayoutContext.Provider value={{sizes,prefs,update,links,toggleLinks}}>
    <div className="paneFrame" style={{"--expandedRail":columns(width,false,prefs,window.innerWidth,links).rail+"px","--navSize":sizes.rail+"px","--linkSize":sizes.links+"px"} as CSSProperties}>{children}</div>
  </LayoutContext.Provider>;
}

function Grip({pane,min,max,value}:{pane:Pane;min:number;max:number;value:number}){
  const {update}=useContext(LayoutContext)!;
  const drag=useRef<{start:number;initial:number;id:number}|null>(null);
  const direction=pane==="links"||pane==="map"?-1:1;
  function move(x:number){
    const data=drag.current;
    if(data)update(pane,clamp(data.initial+(x-data.start)*direction,min,max));
  }
  const label=labels[pane];
  return <div className={"grip grip-"+pane} role="separator" tabIndex={0} aria-orientation="vertical"
    aria-label={label+" width"} aria-controls={pane==="rail"?"navigation":"pane-"+pane}
    aria-valuemin={min} aria-valuemax={max} aria-valuenow={value} aria-valuetext={value+" pixels"}
    title={"Drag to resize "+label+" · Double-click to reset · Arrow keys to adjust"}
    onPointerDown={e=>{
      if(!e.isPrimary||e.button!==0)return;
      e.currentTarget.setPointerCapture(e.pointerId);
      drag.current={start:e.clientX,initial:value,id:e.pointerId};
      e.currentTarget.dataset.moving="yes";
    }}
    onPointerMove={e=>{if(e.pointerId===drag.current?.id)move(e.clientX)}}
    onPointerUp={e=>{if(e.pointerId===drag.current?.id){move(e.clientX);drag.current=null;delete e.currentTarget.dataset.moving}}}
    onLostPointerCapture={e=>{if(drag.current?.id===e.pointerId){drag.current=null;delete e.currentTarget.dataset.moving}}}
    onPointerCancel={e=>{drag.current=null;delete e.currentTarget.dataset.moving}}
    onDoubleClick={()=>update(pane)}
    onKeyDown={e=>{
      const step=(e.shiftKey?40:10)*direction;
      if(e.key==="Enter"){update(pane);e.preventDefault();return}
      const next=({ArrowLeft:value-step,ArrowRight:value+step,Home:min,End:max} as Record<string,number>)[e.key];
      if(next===undefined)return;
      e.preventDefault();e.stopPropagation();update(pane,clamp(next,min,max));
    }}><span/></div>;
}
export function Divider({pane}:{pane:Exclude<Pane,"map">}){
  const {sizes}=useContext(LayoutContext)!;
  return sizes[pane]>68?<Grip pane={pane} value={sizes[pane]} min={sizes.min[pane]} max={sizes.max[pane]}/>:null;
}
export function MapPanes({children}:{children:ReactNode}){
  const {prefs}=useContext(LayoutContext)!;
  const box=useRef<HTMLDivElement>(null);
  const width=useWidth(box);
  const max=Math.max(295,Math.min(width-340,590));
  const current=clamp(prefs.map??Math.min(400,width*.34),295,max);
  return <div className="atlasLayout" ref={box} style={{"--inspectSize":current+"px"} as CSSProperties}>
    {children}<Grip pane="map" value={current} min={295} max={max}/>
  </div>;
}
export function useConnections(){
  const {links,toggleLinks}=useContext(LayoutContext)!;
  return {links,toggleLinks};
}
export function LayoutControls(){
  const {links,toggleLinks}=useConnections();
  const title=links?"Hide connections":"Show connections";
  const {update,sizes}=useContext(LayoutContext)!;
  const dialog=useRef<HTMLDialogElement>(null);
  return <>
    <button className="icon layoutControl" title="Resize panes" aria-label="Resize panes" onClick={()=>dialog.current?.showModal()}><Icon name="panes"/></button>
    <button type="button" className="icon layoutControl linksToggle" aria-expanded={links} aria-label={title} title={title}
      onClick={toggleLinks}><Icon name="rightPane"/></button>
    <Panel ref={dialog} className="paneDialog" aria-label="Pane widths">
      <div className="dialogHead"><h2>Pane widths</h2><button className="icon" aria-label="Close" onClick={()=>dialog.current?.close()}><Icon name="close"/></button></div>
      <p>Drag a divider or use these sliders. The reader fills the space left over.</p>
      {(["rail","links"] as const).filter(n=>sizes[n]>68).map(n=>
        <label key={n}>{labels[n]}<output>{sizes[n]} px</output>
          <input aria-label={labels[n]+" size"} type="range" min={sizes.min[n]} max={sizes.max[n]} value={sizes[n]} onChange={e=>update(n,Number(e.target.value))}/>
        </label>)}
      <p>Reader <output>{sizes.reader} px</output></p>
      <div className="savebar"><button className="outline" onClick={()=>update()}>Reset all widths</button>
        <button className="primary" onClick={()=>dialog.current?.close()}>Done</button></div>
    </Panel>
  </>;
}
