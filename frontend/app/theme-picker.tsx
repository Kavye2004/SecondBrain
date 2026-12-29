"use client";

import { Icon } from "./art";
import { useEffect, useSyncExternalStore } from "react";
import { themeKey, themeName, themes, type Theme } from "./theme";

const changed = "secondbrain:theme-changed";
function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  window.dispatchEvent(new Event(changed));
}

function subscribe(notify: () => void) {
  window.addEventListener(changed, notify);
  return () => window.removeEventListener(changed, notify);
}

function current() {
  return themeName(document.documentElement.dataset.theme);
}

function select(theme: Theme) {
  apply(theme);
  try { localStorage.setItem(themeKey, theme); } catch { /* Keep this page usable. */ }
}

export function ThemeSync() {
  useEffect(() => {
    function receive(event: StorageEvent) {
      if (event.key === themeKey || event.key === null) apply(themeName(event.newValue));
    }
    window.addEventListener("storage", receive);
    return () => window.removeEventListener("storage", receive);
  }, []);
  return null;
}

export function ThemePicker() {
  const theme = useSyncExternalStore(subscribe, current, () => "light");
  return <fieldset className="themes">
    <legend>Theme</legend>
    {themes.map(name => <button type="button" key={name} data-sky={name} aria-pressed={theme === name}
      onClick={() => select(name)}>{name[0].toUpperCase() + name.slice(1)}</button>)}
  </fieldset>;
}

export function ThemeToggle(){
  const theme=useSyncExternalStore(subscribe,current,()=>"light");
  const next=theme==="light"?"dark":"light";
  return <button className="icon" aria-label={"Switch to "+next+" mode"} title={"Switch to "+next+" mode"}
    onClick={()=>select(next)}><Icon name={next==="light"?"sun":"theme"}/></button>;
}
