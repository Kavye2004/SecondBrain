"use client";

import { useEffect, useState } from "react";

const key = "sb:workspace:v1";
type Fields = Record<string, string>;

function read(scope: string): Fields {
  try {
    const data = JSON.parse(sessionStorage.getItem(key) || "null");
    if (data?.scope === scope && data.fields && typeof data.fields === "object") return data.fields;
    sessionStorage.removeItem(key);
  } catch { /* Storage may be blocked. The current page still works. */ }
  return {};
}

export function forgetWorkspace() {
  try { sessionStorage.removeItem(key); } catch { /* Private browsing. */ }
}

// Used inside the client-only workspace after hydration. Never store tokens, results or turns.
export function useTabField(scope: string, name: string, fallback = "", limit = 1000) {
  const [value, setValue] = useState(() => {
    const saved = read(scope)[name];
    return typeof saved === "string" && saved.length <= limit ? saved : fallback;
  });
  useEffect(() => {
    try {
      const fields = read(scope);
      if (value === fallback) delete fields[name];
      else fields[name] = value;
      sessionStorage.setItem(key, JSON.stringify({ scope, fields }));
    } catch { /* A quota error must never block the UI. */ }
  }, [scope, name, value, fallback]);
  return [value, setValue] as const;
}

export function chatDraftIds(scope:string){
  const ids=new Set<string>();
  for(const [key,value] of Object.entries(read(scope))){
    if(key.startsWith("draft:")&&typeof value==="string"&&value.trim())ids.add(key.slice(6));
  }
  return ids;
}
