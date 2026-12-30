"use client";
import {Panel} from "./panel";

import { useEffect, useRef, useState } from "react";
import { ThemePicker } from "./theme-picker";
import { Icon } from "./art";

type FileEntry = { id:string; title:string; tags:string[]; type:string };

export function QuickOpen({items,open}:{items: FileEntry[]; open:(id:string)=>void}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [visible,setVisible] = useState(false);
  const [query,setQuery] = useState("");
  const [index,setIndex] = useState(0);
  const term = query.trim().toLowerCase();
  const matches = !visible ? [] : items.filter(item => [item.title,...item.tags].some(value =>
    value.toLowerCase().includes(term)));
  const active = Math.min(index,matches.length-1);

  function show() {
    if (document.querySelector("dialog[open]")) return;
    if ("showPopover" in HTMLElement.prototype) document.querySelector<HTMLElement>("[popover]:popover-open")?.hidePopover();
    setVisible(true); setQuery(""); setIndex(0);
    dialog.current?.showModal();
    search.current?.focus();
  }
  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase()==="k" && !event.isComposing) {
        event.preventDefault();
        show();
      }
    }
    window.addEventListener("keydown",shortcut);
    return () => window.removeEventListener("keydown",shortcut);
  },[]);
  useEffect(() => {
    dialog.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({block:"nearest"});
  },[active,query]);
  function choose(item: FileEntry) {
    dialog.current?.close();
    open(item.id);
  }
  return <>
    <button className="icon launch" aria-label="Quick open" title="Quick open (⌘K or Ctrl K)" onClick={show}>
      <Icon name="search"/><span>Search SecondBrain</span><kbd>⌘ K</kbd>
    </button>
    <Panel onClose={() => setVisible(false)} className="palette" ref={dialog} aria-label="Quick open">
      <div className="dialogHead">
        <Icon name="search"/>
        <input ref={search} role="combobox" aria-expanded="true" aria-controls="choices"
          aria-activedescendant={active>=0 ? "choice-"+active : undefined} aria-label="Find by title or tag"
          placeholder="Find by title or tag" autoComplete="off" value={query}
          onChange={event=>{setIndex(0);setQuery(event.target.value);}}
          onKeyDown={event=>{
            if (event.nativeEvent.isComposing || !matches.length) return;
            if (event.key==="Enter") { event.preventDefault(); choose(matches[active]); }
            if (event.key==="ArrowDown" || event.key==="ArrowUp") {
              event.preventDefault();
              setIndex((active+(event.key==="ArrowDown"?1:-1)+matches.length)%matches.length);
            }
          }}/>
        <button className="icon" aria-label="Close" onClick={()=>dialog.current?.close()}><Icon name="close"/></button>
      </div>
      <div id="choices" role="listbox" aria-label="Saved files">
        {matches.map((item,i)=><div role="option" id={"choice-"+i} key={item.id} data-type={item.type}
          aria-selected={active===i} onClick={()=>choose(item)}>
          <Icon name={item.type}/><span>{item.title}</span><Icon name="arrow"/>
        </div>)}
      </div>
      {!matches.length && <p>No matching files</p>}
      <footer>↑ ↓ &nbsp; Navigate　 ↵ &nbsp; Open　 Esc &nbsp; Close</footer>
    </Panel>
  </>;
}

type Settings = { size:string; setSize:(s:string)=>void; font:string; setFont:(s:string)=>void;
  motion:string; setMotion:(s:string)=>void };

export function Appearance({font,setFont,size,setSize,motion,setMotion}: Settings) {
  return <>
    <button className="icon" aria-label="Appearance" title="Appearance" popoverTarget="appearance"><Icon name="theme"/></button>
    <div id="appearance" popover="auto">
      <button className="icon panelX" aria-label="Close appearance" popoverTarget="appearance" popoverTargetAction="hide"><Icon name="close"/></button><h2>Appearance</h2>
      <Preferences size={size} setSize={setSize} font={font} setFont={setFont} motion={motion} setMotion={setMotion}/>
    </div>
  </>;
}

export function Preferences({font,setFont,size,setSize,motion,setMotion}: Settings) {
  return <>
      <ThemePicker/>
      <fieldset><legend>Reading font</legend>
        <button aria-pressed={font==="sans"} onClick={()=>setFont("sans")}>Sans</button>
        <button aria-pressed={font==="serif"} onClick={()=>setFont("serif")}>Serif</button>
      </fieldset>
      <fieldset><legend>Text size</legend>
        {["normal","large","larger"].map(value=>
          <button key={value} aria-pressed={size===value} onClick={()=>setSize(value)}>{value[0].toUpperCase()+value.slice(1)}</button>)}
      </fieldset>
      <fieldset><legend>Motion</legend>
        <button aria-pressed={motion==="system"} onClick={()=>setMotion("system")}>System</button>
        <button aria-pressed={motion==="still"} onClick={()=>setMotion("still")}>Still</button>
      </fieldset>
  </>;
}
