"use client";
import {useRef,type ComponentProps} from "react";

// Backdrop events target the dialog itself. Padding, scrollbars and gestures
// that started inside (for example moving a pane slider) must keep it open.
export function Panel({onClick,onPointerDown,...props}:ComponentProps<"dialog">){
  const startedOutside=useRef(false);
  function outside(node:HTMLDialogElement,x:number,y:number){
    const r=node.getBoundingClientRect();
    return x<r.left||x>=r.right||y<r.top||y>=r.bottom;
  }
  return <dialog {...props} onPointerDown={e=>{
    startedOutside.current=e.target===e.currentTarget&&outside(e.currentTarget,e.clientX,e.clientY);
    onPointerDown?.(e);
  }} onClick={e=>{
    onClick?.(e);
    const node=e.currentTarget;
    const dismiss=startedOutside.current&&e.target===node&&outside(node,e.clientX,e.clientY);
    startedOutside.current=false;
    if(!dismiss||e.defaultPrevented||!node.open)return;
    const cancel=new Event("cancel",{cancelable:true});
    if(node.dispatchEvent(cancel)&&node.open)node.close();
  }}/>;
}
