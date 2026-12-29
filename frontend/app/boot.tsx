"use client";
import {useEffect} from "react";

// Remains readable even when an asset fails before React can run any effect.
export function Startup(){
  useEffect(()=>{
    document.documentElement.dataset.interactive="yes";
    performance.mark?.("sb-interactive");
  },[]);
  return <div className="startup">
    <noscript>JavaScript is disabled. Enable it for editing and search. </noscript>
    <span>Controls unavailable? Check your connection and allow scripts. </span>
    <a href="">Reload page</a>
  </div>;
}
